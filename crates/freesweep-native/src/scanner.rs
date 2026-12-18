//! Multi-stage duplicate scanner: size, prefix BLAKE3 + hardlink FileId dedup,
//! suffix BLAKE3 for large files, then full BLAKE3 across a bounded worker pool.
use serde::Serialize;
use std::{
    collections::{BTreeMap, HashSet},
    fs::{self, File, Metadata},
    io::{self, Read, Seek, SeekFrom},
    path::{Path, PathBuf},
    sync::{
        Condvar, Mutex,
        atomic::{AtomicBool, AtomicUsize, Ordering},
    },
    thread,
    time::{Duration, Instant, UNIX_EPOCH},
};
use walkdir::WalkDir;

const SAMPLE_BYTES: u64 = 16 * 1024;
const SUFFIX_THRESHOLD: u64 = SAMPLE_BYTES * 2;
const READ_BUFFER_BYTES: usize = 128 * 1024;
const MAX_HASH_WORKERS: usize = 4;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
struct FileIdentity {
    volume: u64,
    id: u128,
}

#[derive(Clone, Debug, Serialize)]
pub struct Entry {
    pub id: u64,
    pub path: PathBuf,
    pub name: String,
    pub size: u64,
    pub modified_ms: u64,
    #[serde(skip)]
    pub(crate) modified_ns: u128,
}

#[derive(Clone, Debug, Serialize)]
pub struct Group {
    pub hash: String,
    pub size: u64,
    pub files: Vec<Entry>,
}

#[derive(Clone, Debug, Serialize)]
pub struct Failure {
    pub path: PathBuf,
    pub reason: String,
}

#[derive(Clone, Debug, Default, Serialize)]
pub struct Progress {
    pub phase: String,
    pub done: usize,
    pub total: usize,
}

#[derive(Clone, Debug, Serialize)]
pub struct Scan {
    pub root: PathBuf,
    pub scanned: usize,
    pub groups: Vec<Group>,
    pub skipped: Vec<Failure>,
    pub cancelled: bool,
}

fn timestamp(meta: &Metadata) -> Result<u128, String> {
    meta.modified()
        .map_err(|e| e.to_string())?
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .map_err(|e| e.to_string())
}

fn linked(meta: &Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        meta.file_attributes() & 0x400 != 0
    }
    #[cfg(not(windows))]
    {
        meta.file_type().is_symlink()
    }
}

/// Refuse replaced links, directories and files changed since the scan.
pub(crate) fn validate(file: &Entry, root: &Path) -> Result<(), String> {
    let meta = fs::symlink_metadata(&file.path).map_err(|e| e.to_string())?;
    if linked(&meta)
        || !meta.is_file()
        || meta.len() != file.size
        || timestamp(&meta)? != file.modified_ns
    {
        return Err("文件已变更，请重新扫描".into());
    }
    let real = file.path.canonicalize().map_err(|e| e.to_string())?;
    if !real.starts_with(root) || real != file.path {
        return Err("文件位置已变更，请重新扫描".into());
    }
    Ok(())
}

#[cfg(windows)]
fn file_identity(file: &File) -> Option<FileIdentity> {
    use std::{ffi::c_void, mem, os::windows::io::AsRawHandle};
    use windows::Win32::{
        Foundation::HANDLE,
        Storage::FileSystem::{
            BY_HANDLE_FILE_INFORMATION, FILE_ID_INFO, FileIdInfo, GetFileInformationByHandle,
            GetFileInformationByHandleEx,
        },
    };
    let handle = HANDLE(file.as_raw_handle());
    unsafe {
        let mut info: FILE_ID_INFO = mem::zeroed();
        if GetFileInformationByHandleEx(
            handle,
            FileIdInfo,
            (&mut info as *mut FILE_ID_INFO).cast::<c_void>(),
            mem::size_of::<FILE_ID_INFO>() as u32,
        )
        .is_ok()
        {
            let id = u128::from_be_bytes(info.FileId.Identifier);
            if info.VolumeSerialNumber != 0 || id != 0 {
                return Some(FileIdentity {
                    volume: info.VolumeSerialNumber,
                    id,
                });
            }
        }
        let mut fallback: BY_HANDLE_FILE_INFORMATION = mem::zeroed();
        if GetFileInformationByHandle(handle, &mut fallback).is_ok() {
            let id = ((fallback.nFileIndexHigh as u128) << 32) | (fallback.nFileIndexLow as u128);
            if fallback.dwVolumeSerialNumber != 0 || id != 0 {
                return Some(FileIdentity {
                    volume: fallback.dwVolumeSerialNumber as u64,
                    id,
                });
            }
        }
    }
    None
}

#[cfg(unix)]
fn file_identity(file: &File) -> Option<FileIdentity> {
    use std::os::unix::fs::MetadataExt;
    let meta = file.metadata().ok()?;
    Some(FileIdentity {
        volume: meta.dev(),
        id: meta.ino() as u128,
    })
}

#[cfg(not(any(windows, unix)))]
fn file_identity(_file: &File) -> Option<FileIdentity> {
    None
}

#[derive(Clone, Copy)]
enum HashRange {
    Prefix,
    Suffix,
    Full,
}

fn hash_file(
    file: &Entry,
    range: HashRange,
    cancel: &AtomicBool,
    buffer: &mut [u8],
) -> Result<(String, Option<FileIdentity>), String> {
    let mut reader = File::open(&file.path).map_err(|e| e.to_string())?;
    let identity = match range {
        HashRange::Prefix => file_identity(&reader),
        _ => None,
    };
    if let HashRange::Suffix = range {
        reader
            .seek(SeekFrom::End(-(SAMPLE_BYTES as i64)))
            .map_err(|e| e.to_string())?;
    }
    let mut remaining = match range {
        HashRange::Prefix => Some(file.size.min(SAMPLE_BYTES)),
        HashRange::Suffix => Some(SAMPLE_BYTES),
        HashRange::Full => None,
    };
    let mut hasher = blake3::Hasher::new();
    loop {
        if cancel.load(Ordering::Relaxed) {
            return Err("已停止扫描".into());
        }
        let want = match remaining {
            Some(0) => break,
            Some(left) => (left as usize).min(buffer.len()),
            None => buffer.len(),
        };
        let count = match reader.read(&mut buffer[..want]) {
            Ok(0) => break,
            Ok(count) => count,
            Err(err) if err.kind() == io::ErrorKind::Interrupted => continue,
            Err(err) => return Err(err.to_string()),
        };
        hasher.update(&buffer[..count]);
        if let Some(left) = remaining.as_mut() {
            *left = left.saturating_sub(count as u64);
        }
    }
    if timestamp(&reader.metadata().map_err(|e| e.to_string())?)? != file.modified_ns {
        return Err("读取期间文件发生变化".into());
    }
    Ok((hasher.finalize().to_hex().to_string(), identity))
}

fn sort_entries(files: &mut [Entry]) {
    files.sort_by(|a, b| {
        a.path
            .as_os_str()
            .len()
            .cmp(&b.path.as_os_str().len())
            .then(a.path.cmp(&b.path))
    });
}

fn hash_stage(
    files: &[Entry],
    range: HashRange,
    phase: &str,
    cancel: &AtomicBool,
    progress: &mut impl FnMut(Progress),
) -> Vec<Result<(String, Option<FileIdentity>), String>> {
    let total = files.len();
    if total == 0 {
        return vec![];
    }
    let worker_count = thread::available_parallelism()
        .map(usize::from)
        .unwrap_or(1)
        .clamp(1, MAX_HASH_WORKERS)
        .min(total);
    let next_index = AtomicUsize::new(0);
    let completed = AtomicUsize::new(0);
    let results: Mutex<Vec<Option<Result<(String, Option<FileIdentity>), String>>>> =
        Mutex::new((0..total).map(|_| None).collect());
    let active_workers = Mutex::new(worker_count);
    let finished = Condvar::new();
    thread::scope(|scope| {
        for _ in 0..worker_count {
            scope.spawn(|| {
                let mut buffer = vec![0_u8; READ_BUFFER_BYTES];
                loop {
                    if cancel.load(Ordering::Relaxed) {
                        break;
                    }
                    let idx = next_index.fetch_add(1, Ordering::Relaxed);
                    if idx >= total {
                        break;
                    }
                    let outcome = hash_file(&files[idx], range, cancel, &mut buffer);
                    {
                        let mut slots = results.lock().unwrap();
                        slots[idx] = Some(outcome);
                    }
                    completed.fetch_add(1, Ordering::Relaxed);
                }
                let mut left = active_workers.lock().unwrap();
                *left -= 1;
                if *left == 0 {
                    finished.notify_one();
                }
            });
        }
        let mut last_reported = 0;
        let mut guard = active_workers.lock().unwrap();
        while *guard > 0 {
            let (next_guard, _) = finished
                .wait_timeout(guard, Duration::from_millis(100))
                .unwrap();
            guard = next_guard;
            let done = completed.load(Ordering::Relaxed);
            if done != last_reported {
                progress(Progress {
                    phase: phase.into(),
                    done,
                    total,
                });
                last_reported = done;
            }
        }
    });
    let done = completed.load(Ordering::Relaxed);
    if done > 0 {
        progress(Progress {
            phase: phase.into(),
            done,
            total,
        });
    }
    results
        .into_inner()
        .unwrap()
        .into_iter()
        .map(|slot| slot.unwrap_or_else(|| Err("已停止扫描".into())))
        .collect()
}

/// Scan only ordinary files below the chosen root; never follow directory links.
pub fn scan(
    root: &Path,
    cancel: &AtomicBool,
    mut progress: impl FnMut(Progress),
) -> Result<Scan, String> {
    let root = root
        .canonicalize()
        .map_err(|e| format!("无法打开文件夹：{e}"))?;
    if !root.is_dir() {
        return Err("请选择文件夹".into());
    }
    let mut result = Scan {
        root: root.clone(),
        scanned: 0,
        groups: vec![],
        skipped: vec![],
        cancelled: false,
    };
    let mut sizes: BTreeMap<u64, Vec<Entry>> = BTreeMap::new();
    let mut tick = Instant::now();
    progress(Progress {
        phase: "正在读取文件夹".into(),
        ..Default::default()
    });
    for item in WalkDir::new(&root)
        .follow_links(false)
        .into_iter()
        .filter_entry(|e| e.depth() == 0 || e.path().symlink_metadata().is_ok_and(|m| !linked(&m)))
    {
        if cancel.load(Ordering::Relaxed) {
            result.cancelled = true;
            break;
        }
        let item = match item {
            Ok(item) => item,
            Err(e) => {
                result.skipped.push(Failure {
                    path: e.path().unwrap_or(&root).to_owned(),
                    reason: e.to_string(),
                });
                continue;
            }
        };
        if !item.file_type().is_file() {
            continue;
        }
        result.scanned += 1;
        let meta = match item.metadata() {
            Ok(m) => m,
            Err(e) => {
                result.skipped.push(Failure {
                    path: item.path().into(),
                    reason: e.to_string(),
                });
                continue;
            }
        };
        if meta.len() > 0 {
            match timestamp(&meta) {
                Ok(ns) => sizes.entry(meta.len()).or_default().push(Entry {
                    id: result.scanned as u64,
                    path: item.path().into(),
                    name: item.file_name().to_string_lossy().into_owned(),
                    size: meta.len(),
                    modified_ms: (ns / 1_000_000) as u64,
                    modified_ns: ns,
                }),
                Err(reason) => result.skipped.push(Failure {
                    path: item.path().into(),
                    reason,
                }),
            }
        }
        if tick.elapsed().as_millis() >= 100 {
            progress(Progress {
                phase: "正在按大小筛选".into(),
                done: result.scanned,
                total: 0,
            });
            tick = Instant::now();
        }
    }
    let prefix_candidates: Vec<Entry> = sizes
        .into_values()
        .filter(|v| v.len() > 1)
        .flatten()
        .collect();
    if !result.cancelled && !prefix_candidates.is_empty() {
        let outcomes = hash_stage(
            &prefix_candidates,
            HashRange::Prefix,
            "正在检查文件头",
            cancel,
            &mut progress,
        );
        result.cancelled |= cancel.load(Ordering::Relaxed);
        if !result.cancelled {
            let mut by_prefix: BTreeMap<(u64, String), Vec<(Entry, Option<FileIdentity>)>> =
                BTreeMap::new();
            for (file, outcome) in prefix_candidates.into_iter().zip(outcomes) {
                match outcome {
                    Ok((hash, identity)) => {
                        by_prefix
                            .entry((file.size, hash))
                            .or_default()
                            .push((file, identity));
                    }
                    Err(reason) => result.skipped.push(Failure {
                        path: file.path,
                        reason,
                    }),
                }
            }
            let mut suffix_candidates: Vec<(String, Entry)> = vec![];
            let mut full_candidates: Vec<Entry> = vec![];
            for ((size, hash), mut items) in by_prefix {
                // Sort deterministically before deduplicating hardlinks so the shortest path wins.
                items.sort_by(|(a, _), (b, _)| {
                    a.path
                        .as_os_str()
                        .len()
                        .cmp(&b.path.as_os_str().len())
                        .then(a.path.cmp(&b.path))
                });
                let mut seen_identities = HashSet::new();
                let mut unique_files = Vec::with_capacity(items.len());
                for (file, identity) in items {
                    if let Some(id) = identity {
                        if !seen_identities.insert(id) {
                            continue;
                        }
                    }
                    unique_files.push(file);
                }
                if unique_files.len() < 2 {
                    continue;
                }
                if size <= SAMPLE_BYTES {
                    // Small files were hashed completely in the prefix pass; skip redundant reads.
                    result.groups.push(Group {
                        hash,
                        size,
                        files: unique_files,
                    });
                } else if size > SUFFIX_THRESHOLD {
                    for file in unique_files {
                        suffix_candidates.push((hash.clone(), file));
                    }
                } else {
                    full_candidates.extend(unique_files);
                }
            }

            if !suffix_candidates.is_empty() && !result.cancelled {
                let suffix_entries: Vec<Entry> =
                    suffix_candidates.iter().map(|(_, f)| f.clone()).collect();
                let outcomes = hash_stage(
                    &suffix_entries,
                    HashRange::Suffix,
                    "正在检查文件尾",
                    cancel,
                    &mut progress,
                );
                result.cancelled |= cancel.load(Ordering::Relaxed);
                if !result.cancelled {
                    let mut by_suffix: BTreeMap<(u64, String, String), Vec<Entry>> = BTreeMap::new();
                    for ((prefix_hash, file), outcome) in suffix_candidates.into_iter().zip(outcomes) {
                        match outcome {
                            Ok((suffix_hash, _)) => {
                                by_suffix
                                    .entry((file.size, prefix_hash, suffix_hash))
                                    .or_default()
                                    .push(file);
                            }
                            Err(reason) => result.skipped.push(Failure {
                                path: file.path,
                                reason,
                            }),
                        }
                    }
                    for group in by_suffix.into_values() {
                        if group.len() > 1 {
                            full_candidates.extend(group);
                        }
                    }
                }
            }

            if !full_candidates.is_empty() && !result.cancelled {
                let outcomes = hash_stage(
                    &full_candidates,
                    HashRange::Full,
                    "正在校验完整内容",
                    cancel,
                    &mut progress,
                );
                result.cancelled |= cancel.load(Ordering::Relaxed);
                if !result.cancelled {
                    let mut by_full: BTreeMap<(u64, String), Vec<Entry>> = BTreeMap::new();
                    for (file, outcome) in full_candidates.into_iter().zip(outcomes) {
                        match outcome {
                            Ok((hash, _)) => {
                                by_full.entry((file.size, hash)).or_default().push(file);
                            }
                            Err(reason) => result.skipped.push(Failure {
                                path: file.path,
                                reason,
                            }),
                        }
                    }
                    for ((size, hash), mut files) in by_full {
                        if files.len() < 2 {
                            continue;
                        }
                        sort_entries(&mut files);
                        result.groups.push(Group { hash, size, files });
                    }
                }
            }
        }
    }
    if !result.cancelled {
        result.groups.sort_by(|a, b| {
            (b.size * (b.files.len() as u64 - 1))
                .cmp(&(a.size * (a.files.len() as u64 - 1)))
                .then(a.hash.cmp(&b.hash))
        });
    }
    if result.cancelled {
        result.groups.clear();
    }
    Ok(result)
}
