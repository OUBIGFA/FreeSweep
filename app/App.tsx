import { cleanup, computed, keymap, List, mount, signal, Text, View, windowSize } from "nsh";
import type { InputRef } from "nsh";
import { AlertDialog, Button, Checkbox, Input, TitleBar } from "nsh/base";
import { Window, titleBar } from "nsh/desktop";
import { Cleaner } from "freesweep-native";
import { Footer } from "./Footer";
import { Inspector } from "./Inspector";
import { Sidebar, type SidebarCounts } from "./Sidebar";
import { Commands, type AppCommand } from "./Commands";
import { FailureDetails } from "./FailureDetails";
import { selectVisibleDuplicates } from "./selection";
import type { Failure, Group, Row, Scan, SortKey, Status, ViewFilter } from "./types";
import {
  ActionButton,
  Banner,
  categoryIcon,
  displayPath,
  fileCategory,
  Icon,
  IconButton,
  metrics,
  palette,
  relativeDir,
  shortDate,
  size,
} from "./ui";

async function request<T>(route: string, payload: unknown = null): Promise<T> {
  return JSON.parse(await Cleaner.request(route, JSON.stringify(payload)));
}

const viewMeta: Record<ViewFilter, { title: string; subtitle: string }> = {
  all: { title: "全部重复", subtitle: "按内容完整校验的重复文件分组" },
  selected: { title: "待清理", subtitle: "已标记待移除的重复副本" },
  unselected: { title: "未选择", subtitle: "尚未决定保留哪一份的重复组" },
  image: { title: "图片", subtitle: "重复的图片与截图文件" },
  document: { title: "文档", subtitle: "重复的文档与压缩文件" },
  media: { title: "音视频", subtitle: "重复的音频与视频文件" },
  other: { title: "其他", subtitle: "其他类型的重复文件" },
};

const sortLabels: Record<SortKey, string> = {
  reclaimable: "按可释放空间",
  count: "按副本数量",
  name: "按文件名称",
};

const sortOrder: SortKey[] = ["reclaimable", "count", "name"];

function App() {
  const path = signal("");
  const wechatPath = signal<string | null>(null);
  const query = signal("");
  const activeView = signal<ViewFilter>("all");
  const sortKey = signal<SortKey>("reclaimable");
  const sidebarOpen = signal(true);
  const result = signal<Scan | null>(null);
  const selected = signal<Set<number>>(new Set());
  const focused = signal<Row | null>(null);
  const preview = signal<string | null>(null);
  const previewNote = signal("");
  const mode = signal<"recycle" | "permanent">("recycle");
  const message = signal("");
  const status = signal<Status>({
    busy: false,
    phase: "准备就绪",
    done: 0,
    total: 0,
    revision: 0,
    error: null,
    summary: null,
  });
  const waiting = signal(false);
  const pendingRecycle = signal<{ ids: number[]; deadline: number } | null>(null);
  const remainingSeconds = signal(5);
  const stopping = signal(false);
  const commandsOpen = signal(false);
  const cleanupOptions = signal(false);
  const history = signal<Set<number>[]>([]);
  const selectionNote = signal("");
  const failures = signal<Failure[] | null>(null);
  const lastCleanMode = signal<"recycle" | "permanent" | null>(null);
  let searchRef: InputRef | undefined;
  const busy = computed(() => status().busy || waiting() || pendingRecycle() !== null);
  const groups = computed(() => result()?.groups ?? []);

  const groupSelectedCounts = computed(() => {
    const counts = new Map<string, number>();
    const sel = selected();
    for (const g of groups()) {
      let n = 0;
      for (const f of g.files) {
        if (sel.has(f.id)) n++;
      }
      if (n > 0) counts.set(g.hash, n);
    }
    return counts;
  });

  const sortedGroups = computed<Group[]>(() => {
    const list = [...groups()];
    const key = sortKey();
    if (key === "count") {
      list.sort(
        (a, b) =>
          b.files.length - a.files.length ||
          b.size * (b.files.length - 1) - a.size * (a.files.length - 1),
      );
    } else if (key === "name") {
      list.sort((a, b) => (a.files[0]?.name ?? "").localeCompare(b.files[0]?.name ?? ""));
    }
    return list;
  });

  const sidebarCounts = computed<SidebarCounts>(() => {
    const list = groups();
    const selCounts = groupSelectedCounts();
    let unselectedGroups = 0;
    let image = 0;
    let document = 0;
    let media = 0;
    let other = 0;
    for (const g of list) {
      if ((selCounts.get(g.hash) ?? 0) === 0) unselectedGroups++;
      const cat = fileCategory(g.files[0]?.name ?? "");
      if (cat === "image") image++;
      else if (cat === "document") document++;
      else if (cat === "media") media++;
      else other++;
    }
    return {
      all: list.length,
      selectedFiles: selected().size,
      unselectedGroups,
      image,
      document,
      media,
      other,
    };
  });

  const rows = computed<Row[]>(() => {
    const search = query().trim().toLowerCase();
    const view = activeView();
    const sel = selected();
    const selCounts = groupSelectedCounts();
    const list = sortedGroups();

    const flattened: Row[] = [];
    let visibleGroupCount = 0;

    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      if (view === "unselected" && (selCounts.get(g.hash) ?? 0) > 0) continue;
      if (view === "selected" && (selCounts.get(g.hash) ?? 0) === 0) continue;
      if (view === "image" || view === "document" || view === "media" || view === "other") {
        const cat = fileCategory(g.files[0]?.name ?? "");
        if (cat !== view) continue;
      }

      const matchedFiles = g.files.filter((f) => {
        if (view === "selected" && !sel.has(f.id)) return false;
        if (search && !f.path.toLowerCase().includes(search) && !f.name.toLowerCase().includes(search)) return false;
        return true;
      });
      if (!matchedFiles.length) continue;

      const isFirstGroup = visibleGroupCount === 0;
      visibleGroupCount++;

      for (let idx = 0; idx < matchedFiles.length; idx++) {
        const f = matchedFiles[idx];
        flattened.push({
          ...f,
          group: g.hash,
          groupIndex: i + 1,
          groupCount: g.files.length,
          first: idx === 0,
          last: idx === matchedFiles.length - 1,
          isFirstGroup,
          isVeryLast: false,
          category: fileCategory(f.name),
        });
      }
    }

    if (flattened.length > 0) {
      flattened[flattened.length - 1].isVeryLast = true;
    }
    return flattened;
  });

  const selectedBytes = computed(() => {
    const sel = selected();
    let sum = 0;
    for (const g of groups()) {
      for (const f of g.files) {
        if (sel.has(f.id)) sum += f.size;
      }
    }
    return sum;
  });

  const reclaimable = computed(() => groups().reduce((sum, g) => sum + g.size * (g.files.length - 1), 0));

  const visibleSummary = computed(() => {
    const seen = new Set<string>();
    let bytes = 0;
    const groupMap = new Map(groups().map((g) => [g.hash, g]));
    for (const row of rows()) {
      if (seen.has(row.group)) continue;
      seen.add(row.group);
      const g = groupMap.get(row.group);
      if (g) bytes += g.size * (g.files.length - 1);
    }
    return { groups: seen.size, bytes };
  });

  let revision = -1;
  let polling = false;
  let disposed = false;
  let pathTouched = false;

  async function poll() {
    if (polling || disposed) return;
    polling = true;
    try {
      const next = await request<Status>("status");
      if (disposed) return;
      status.set(next);
      if (next.revision !== revision && !next.busy) {
        const scan = await request<Scan | null>("results");
        if (disposed) return;
        result.set(scan);
        revision = next.revision;
        // Successful cleanup removes only confirmed successes. Keep failures and the current view.
        const remaining = new Set(scan?.groups.flatMap(g => g.files.map(f => f.id)) ?? []);
        selected.set(next.summary ? new Set([...selected()].filter(id => remaining.has(id))) : new Set());
        if (!next.summary || !remaining.has(focused()?.id ?? -1)) focused.set(null);
        if (!next.summary || selected().size === 0) {
          mode.set("recycle");
          cleanupOptions.set(false);
        }
        history.set([]);
        selectionNote.set("");
      }
      if (!next.busy) stopping.set(false);
    } catch (e) {
      if (!disposed) message.set(String(e));
    } finally {
      polling = false;
    }
  }

  // A fixed polling rate bounds UI updates independently of the number of files.
  const timer = setInterval(poll, 150);
  cleanup(() => {
    disposed = true;
    clearInterval(timer);
    clearInterval(recycleTimer);
  });
  request<string | null>("default")
    .then((value) => {
      if (value && !disposed) wechatPath.set(value);
    })
    .catch((e) => message.set(String(e)));
  poll();
  // Initial window creation does not emit a bounds-change event in nsh.
  // This native action runs on the UI thread after the mount commit.
  Cleaner.syncWindowIcons();

  async function run(action: () => Promise<void>) {
    if (busy()) return;
    waiting.set(true);
    message.set("");
    try {
      await action();
      await poll();
    } catch (e) {
      message.set(String(e));
    } finally {
      waiting.set(false);
    }
  }

  const chooseFolder = () =>
    run(async () => {
      const chosen = await request<string | null>("folder");
      if (chosen) {
        pathTouched = true;
        path.set(chosen);
      }
    });

  const useWeChatFolder = () => {
    const target = wechatPath();
    if (!target || busy()) return;
    pathTouched = true;
    path.set(target);
    message.set("");
  };

  const startScan = () =>
    run(async () => {
      if (!path().trim()) {
        message.set("请选择或输入需要扫描的文件夹");
        return;
      }
      await request("scan", path().trim());
      status.set({ ...status(), busy: true, phase: "正在读取文件夹", done: 0, total: 0, summary: null, error: null });
    });

  function changeSelection(next: Set<number>, note: string) {
    if (busy()) return;
    if (next.size === selected().size && [...next].every(id => selected().has(id))) return;
    history.set([...history().slice(-19), new Set(selected())]);
    selected.set(next);
    selectionNote.set(note);
    message.set("");
  }

  function undoSelection() {
    if (pendingRecycle()) {
      pendingRecycle.set(null);
      selectionNote.set("已撤销回收操作，文件未移动");
      return;
    }
    if (busy() || !history().length) return;
    selected.set(history()[history().length - 1]);
    history.set(history().slice(0, -1));
    selectionNote.set("已撤销选择变更");
  }

  function toggle(row: Row) {
    if (busy()) return;
    const next = new Set(selected());
    if (next.has(row.id)) next.delete(row.id);
    else {
      const group = groups().find((g) => g.hash === row.group)!;
      if (group.files.filter((f) => !next.has(f.id)).length <= 1) {
        message.set("每组至少保留一个文件，可点击其他文件的“保留这份”更换");
        return;
      }
      next.add(row.id);
    }
    changeSelection(next, "已更新选择");
  }

  function keep(row: Row) {
    if (busy()) return;
    const group = groups().find((g) => g.hash === row.group)!;
    const next = new Set(selected());
    group.files.forEach((f) => (f.id === row.id ? next.delete(f.id) : next.add(f.id)));
    changeSelection(next, "已更换保留文件");
  }

  function selectDuplicates() {
    changeSelection(selectVisibleDuplicates(groups(), new Set(rows().map(row => row.id)), selected()), "已选择当前范围内的重复副本");
  }

  function cycleSort() {
    const idx = sortOrder.indexOf(sortKey());
    sortKey.set(sortOrder[(idx + 1) % sortOrder.length]);
  }

  async function focusFile(row: Row) {
    focused.set(row);
    preview.set(null);
    previewNote.set("");
    if (!/\.(png|jpe?g|webp|gif|bmp)$/i.test(row.name)) return;
    previewNote.set("正在读取预览");
    try {
      const data = await request<string>("preview", row.id);
      if (focused()?.id === row.id) {
        preview.set(data);
        previewNote.set("");
      }
    } catch (e) {
      if (focused()?.id === row.id) previewNote.set(String(e));
    }
  }

  const clean = () => {
    if (busy() || !selected().size) return;
    if (mode() === "recycle") {
      remainingSeconds.set(5);
      pendingRecycle.set({ ids: [...selected()], deadline: Date.now() + 5000 });
      selectionNote.set("");
      return;
    }
    run(async () => {
      const ids = [...selected()];
      if (!ids.length) return;
      const chosen = mode();
      const label = chosen === "recycle" ? "移到回收站" : "彻底删除";
      const answer = await AlertDialog.show({
        title: `${label} ${ids.length} 个文件？`,
        description: `共 ${size(selectedBytes())}${hiddenSelected() ? ` · 含筛选外 ${hiddenSelected()} 个文件` : ""}\n${
          chosen === "recycle" ? "可以从系统回收站恢复，每组仍保留至少一份" : "此操作不经过回收站，删除后无法从回收站恢复"
        }`,
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "clean", label, role: "destructive" },
        ],
      });
      if (answer.action !== "clean") return;
      await request("clean", { ids, mode: chosen });
      lastCleanMode.set(chosen);
      status.set({ ...status(), busy: true, phase: "准备清理", summary: null, error: null });
    });
  };

  // The undo window precedes the filesystem operation; never claim that queued files were removed.
  const recycleTimer = setInterval(() => {
    const pending = pendingRecycle();
    if (!pending || disposed) return;
    remainingSeconds.set(Math.max(0, Math.ceil((pending.deadline - Date.now()) / 1000)));
    if (Date.now() < pending.deadline) return;
    pendingRecycle.set(null);
    run(async () => {
      await request("clean", { ids: pending.ids, mode: "recycle" });
      lastCleanMode.set("recycle");
      status.set({ ...status(), busy: true, phase: "正在移到回收站", done: 0, total: pending.ids.length, summary: null, error: null });
    });
  }, 100);

  async function cancelTask() {
    if (stopping() || !status().busy) return;
    stopping.set(true);
    try { await request("cancel"); }
    catch (e) { stopping.set(false); message.set(String(e)); }
  }

  async function showDetails() {
    try {
      const report = await request<{ failed: { path: string; reason: string }[] } | null>("report");
      failures.set([...(report?.failed ?? []), ...(result()?.skipped ?? [])]);
    } catch (e) {
      message.set(String(e));
    }
  }

  const hasFilters = () => Boolean(query().trim()) || activeView() !== "all";
  const currentMeta = () => viewMeta[activeView()];
  const hiddenSelected = computed(() => {
    const visible = new Set(rows().map(row => row.id));
    return [...selected()].filter(id => !visible.has(id)).length;
  });
  const clearFilters = () => { query.set(""); activeView.set("all"); };
  const focusSearch = () => {
    sidebarOpen.set(true);
    focused.set(null);
    setTimeout(() => searchRef?.focus(), 0);
  };
  const commands = (): AppCommand[] => [
    { id: "folder", label: "选择文件夹", shortcut: "mod+o", disabled: busy(), run: chooseFolder },
    ...(wechatPath() ? [{ id: "wechat", label: "选择微信文件夹", disabled: busy(), run: useWeChatFolder }] : []),
    { id: "scan", label: "开始扫描", shortcut: "f5", disabled: busy() || !path().trim(), run: startScan },
    { id: "search", label: "筛选名称或路径", shortcut: "mod+f", run: focusSearch },
    { id: "select", label: "选择当前范围的重复副本", shortcut: "mod+shift+a", disabled: busy() || !rows().length, run: selectDuplicates },
    { id: "undo", label: pendingRecycle() ? "撤销回收操作" : "撤销选择", shortcut: "mod+z", disabled: !pendingRecycle() && (busy() || !history().length), run: undoSelection },
    { id: "clear", label: "清空全部选择", disabled: busy() || !selected().size, run: () => changeSelection(new Set(), "已清空全部选择") },
    { id: "filters", label: "清除筛选", disabled: !hasFilters(), run: clearFilters },
    { id: "clean", label: mode() === "recycle" ? "将所选文件移到回收站" : "彻底删除所选文件", disabled: busy() || !selected().size, run: clean },
    { id: "stop", label: "停止当前任务", disabled: !status().busy || stopping(), run: cancelTask },
    { id: "details", label: "收起文件详情", disabled: !focused(), run: () => focused.set(null) },
  ];
  keymap.bind("mod+k", () => commandsOpen.set(!commandsOpen()));
  // Bind static keys without reading signals during component setup. Reading commands here
  // would subscribe the component itself to polling state and recreate all local state.
  for (const [id, shortcut] of [["folder", "mod+o"], ["scan", "f5"], ["search", "mod+f"], ["select", "mod+shift+a"], ["undo", "mod+z"]]) {
    keymap.bind(shortcut, () => {
      if (commandsOpen() || failures()) return;
      const current = commands().find(item => item.id === id)!;
      if (!current.disabled) current.run();
    });
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.canvas }}>
      {/* Integrated custom window title bar keeping clear of native caption controls */}
      <TitleBar
        style={{
          height: 38,
          backgroundColor: palette.chrome,
          borderBottomWidth: 1,
          borderBottomColor: palette.border,
          // This bar spans the full window. Use the native reserved width directly;
          // nsh's asynchronous measurement can lag one layout after a resize.
          paddingRight: titleBar().right,
        }}
      >
        <View class="flex-1 flex-row items-center px-3 gap-2" style={{ minWidth: 0 }}>
          <IconButton
            id="toggle-sidebar"
            icon="panelLeftClose"
            accessibilityLabel="切换侧边栏"
            onPress={() => sidebarOpen.update((v) => !v)}
          />
          <View class="flex-row items-center gap-1.5" style={{ flexShrink: 0 }}>
            <Text style={{ fontSize: 12.5, color: palette.inkMuted }}>扫描工作区</Text>
            <Text style={{ fontSize: 12.5, color: palette.borderControl }}>/</Text>
            <Text style={{ fontSize: 12.5, fontWeight: "500", color: palette.ink }}>{currentMeta().title}</Text>
          </View>
          <View style={{ width: 1, height: 14, backgroundColor: palette.border, marginHorizontal: 4 }} />
          <ActionButton id="open-commands" label="操作 · Ctrl+K" size="sm" variant="ghost" onPress={() => commandsOpen.set(true)} />
          <View class="flex-1" />
          {status().busy ? (
            <Text
              testID="titlebar-status"
              style={{
                fontSize: 12,
                color: palette.inkMuted,
                fontVariant: ["tabular-nums"],
                numberOfLines: 1,
                flexShrink: 1,
                marginRight: 4,
              }}
            >
              {`${status().phase || "正在处理"}${status().total ? ` · ${status().done} / ${status().total}` : ""}`}
            </Text>
          ) : null}
        </View>
      </TitleBar>

      {/* Main split workspace: Sidebar + Content + Optional Inspector */}
      <View class="flex-row flex-1" style={{ minHeight: 0 }}>
        {sidebarOpen() && (!focused() || windowSize().width >= 1280) ? (
          <Sidebar
            query={query()}
            onQueryChange={(v) => query.set(v)}
            activeView={activeView()}
            onSelectView={(v) => activeView.set(v)}
            counts={sidebarCounts()}
            scannedCount={result() ? result()!.scanned : null}
            groupCount={groups().length}
            reclaimableBytes={reclaimable()}
            onSearchRef={(ref) => { searchRef = ref; }}
          />
        ) : null}

        <View class="flex-1" style={{ minWidth: 0, backgroundColor: palette.canvas }}>
          {/* Workspace Header & Folder Bar */}
          <View
            class="px-6 pt-4 pb-3.5 gap-3"
            style={{ borderBottomWidth: 1, borderBottomColor: palette.borderSubtle }}
          >
            <View class="flex-row items-center justify-between gap-3">
              <View class="gap-0.5 flex-1" style={{ minWidth: 0 }}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: palette.ink, numberOfLines: 1 }}>{currentMeta().title}</Text>
                <Text style={{ fontSize: 12.5, color: palette.inkMuted, fontVariant: ["tabular-nums"], numberOfLines: 1 }}>
                  {groups().length > 0
                    ? hasFilters()
                      ? `当前范围 ${visibleSummary().groups} 组 · 可释放 ${size(visibleSummary().bytes)}`
                      : `共 ${groups().length} 组重复 · 可释放 ${size(reclaimable())}`
                    : currentMeta().subtitle}
                </Text>
              </View>

              {groups().length > 0 ? (
                <View class="flex-row items-center gap-2" style={{ flexShrink: 0 }}>
                  <ActionButton id="sort-groups" label={sortLabels[sortKey()]} icon="sort" size="sm" onPress={cycleSort} disabled={busy()} />
                  <ActionButton id="select-duplicates" label={hasFilters() ? "选择当前范围的副本" : "每组保留一份"} size="sm" onPress={selectDuplicates} disabled={busy() || !rows().length} />
                  <ActionButton
                    id="undo-selection"
                    label="撤销选择"
                    size="sm"
                    onPress={undoSelection}
                    disabled={busy() || !history().length}
                  />
                </View>
              ) : null}
            </View>

            {/* Folder Input + Scan Controls */}
            <View class="flex-row items-center gap-2">
              <View
                class="flex-1 flex-row items-center gap-2 px-2.5"
                style={{
                  height: 32,
                  minWidth: 0,
                  borderRadius: metrics.radiusControl,
                  borderCurve: "continuous",
                  backgroundColor: palette.canvas,
                  borderWidth: 1,
                  borderColor: palette.borderControl,
                }}
              >
                <Icon name="folder" size={15} color={palette.inkMuted} />
                <Input
                  testID="folder-path"
                  value={path()}
                  onChange={({ value }) => {
                    pathTouched = true;
                    path.set(value);
                  }}
                  onSubmit={startScan}
                  autoCorrect={false}
                  disabled={busy()}
                  placeholder="选择任意文件夹，或粘贴文件夹路径"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: 13,
                    color: palette.ink,
                    placeholderColor: palette.inkMuted,
                  }}
                />
              </View>
              <ActionButton label="选择文件夹" icon="folder" onPress={chooseFolder} disabled={busy()} />
              {wechatPath() ? <ActionButton id="quick-wechat" label="微信目录" onPress={useWeChatFolder} disabled={busy()} /> : null}
              <ActionButton id="scan" label={result() ? "重新扫描" : "开始扫描"} icon="search" variant={result() ? "secondary" : "primary"} onPress={startScan} disabled={busy()} />
            </View>

            {result() && (status().busy && !status().phase.includes("清理") && !status().phase.includes("回收站") && !status().phase.includes("删除") || path().trim() && displayPath(path().trim()).replace(/[\\/]+$/, "").toLowerCase() !== displayPath(result()!.root).replace(/[\\/]+$/, "").toLowerCase()) ? (
              <Text style={{ fontSize: 12, color: palette.inkSecondary, numberOfLines: 1, textOverflow: "ellipsis-middle" }}>{`当前结果：${displayPath(result()!.root)}`}</Text>
            ) : null}
            {hasFilters() && result() ? <View class="flex-row items-center justify-between gap-2">
              <Text style={{ fontSize: 12, color: palette.inkSecondary, flex: 1, numberOfLines: 1 }}>{`${currentMeta().title}${query().trim() ? ` · ${query().trim()}` : ""} · 显示 ${rows().length} 个文件`}</Text>
              <ActionButton id="clear-filters" label="清除筛选" size="sm" variant="ghost" onPress={clearFilters} />
            </View> : null}

            {status().busy && status().total > 0 ? (
              <View
                class="overflow-hidden"
                style={{ height: 4, borderRadius: 2, backgroundColor: palette.progressTrack }}
              >
                <View
                  style={{
                    height: 4,
                    width: `${Math.min(100, (status().done / status().total) * 100)}%`,
                    backgroundColor: palette.accent,
                    borderRadius: 2,
                  }}
                />
              </View>
            ) : null}

            {message() || status().error ? <Banner tone="danger" message={message() || status().error!} /> : null}

            {status().summary ? (
              <Banner
                tone={
                  status().summary!.failed || status().summary!.pending
                    ? "danger"
                    : status().summary!.cancelled
                      ? "info"
                      : "success"
                }
                message={`${status().summary!.cancelled ? "清理已停止 · " : ""}成功 ${status().summary!.succeeded} 个 · 失败 ${status().summary!.failed} 个 · 未处理 ${status().summary!.pending} 个`}
                actionLabel={status().summary!.failed ? "查看失败原因" : undefined}
                onAction={status().summary!.failed ? showDetails : undefined}
              />
            ) : null}
            {result()?.cancelled ? <Banner tone="info" message="扫描已停止，当前仅显示已检查的部分结果" actionLabel="重新扫描" onAction={startScan} /> : null}
          </View>

          {/* Virtualized Grouped-Card List or Empty State */}
          {rows().length ? (
            <List
              testID="files"
              each={rows()}
              keyExtractor={(item) => String(item.id)}
              estimatedItemSize={70}
              style={{ flex: 1 }}
            >
              {(row) => {
                const isSelected = () => selected().has(row().id);
                const isFocused = () => focused()?.id === row().id;
                const groupSel = () => groupSelectedCounts().get(row().group) ?? 0;
                const rowBg = () =>
                  isFocused()
                    ? palette.rowFocused
                    : isSelected()
                      ? mode() === "permanent"
                        ? palette.rowDanger
                        : palette.rowSelected
                      : palette.canvas;

                return (
                  <View style={{ paddingHorizontal: 24 }}>
                    {row().first ? (
                      <View
                        class="flex-row items-center justify-between px-4"
                        style={{
                          marginTop: row().isFirstGroup ? 16 : 12,
                          height: 36,
                          backgroundColor: palette.subtle,
                          borderTopLeftRadius: metrics.radiusCard,
                          borderTopRightRadius: metrics.radiusCard,
                          borderWidth: 1,
                          borderBottomWidth: 0,
                          borderColor: palette.border,
                        }}
                      >
                        <View class="flex-row items-center gap-2">
                          <Text style={{ fontSize: 12.5, fontWeight: "600", color: palette.ink }}>
                            {`第 ${row().groupIndex} 组`}
                          </Text>
                          <Text style={{ fontSize: 12, color: palette.inkMuted, fontVariant: ["tabular-nums"] }}>
                            {`${row().groupCount} 份相同 · 单份 ${size(row().size)}`}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: groupSel() > 0 ? "500" : "400",
                            color: groupSel() > 0 ? palette.accentText : palette.inkMuted,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {groupSel() > 0
                            ? `待清理 ${groupSel()} 份 · 保留 ${row().groupCount - groupSel()} 份`
                            : "未选择"}
                        </Text>
                      </View>
                    ) : null}

                    <View
                      class="flex-row items-center px-4 py-2.5"
                      style={{
                        minHeight: 56,
                        gap: 12,
                        backgroundColor: rowBg(),
                        borderLeftWidth: 1,
                        borderRightWidth: 1,
                        borderTopWidth: 1,
                        borderBottomWidth: row().last ? 1 : 0,
                        borderColor: palette.border,
                        borderTopColor: row().first ? palette.border : palette.borderSubtle,
                        borderBottomLeftRadius: row().last ? metrics.radiusCard : 0,
                        borderBottomRightRadius: row().last ? metrics.radiusCard : 0,
                        marginBottom: row().isVeryLast ? 16 : 0,
                      }}
                    >
                      <Checkbox
                        testID={`select-${row().id}`}
                        accessibilityLabel={`清理 ${row().name}`}
                        checked={isSelected()}
                        disabled={busy()}
                        onChange={() => toggle(row())}
                        indicatorClass="items-center justify-center"
                        indicatorStyle={{
                          width: 16,
                          height: 16,
                          borderRadius: metrics.radiusCheckbox,
                          borderWidth: 1,
                          borderColor: isSelected()
                            ? mode() === "permanent"
                              ? palette.danger
                              : palette.accent
                            : palette.borderControl,
                          backgroundColor: isSelected()
                            ? mode() === "permanent"
                              ? palette.danger
                              : palette.accent
                            : palette.canvas,
                        }}
                        indicator={isSelected() ? <Icon name="check" color="#ffffff" size={12} /> : null}
                      />

                      <View
                        class="items-center justify-center"
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 8,
                          borderCurve: "continuous",
                          backgroundColor: palette.inset,
                        }}
                      >
                        <Icon name={categoryIcon(row().category)} size={16} color={palette.inkSecondary} />
                      </View>

                      <Button
                        testID={`file-${row().id}`}
                        onPress={() => focusFile(row())}
                        class="flex-1 gap-0.5"
                        style={{ minWidth: 0, alignItems: "flex-start" }}
                        hoverStyle={{ opacity: 0.85 }}
                        focusVisibleStyle={{ backgroundColor: palette.navActive, borderRadius: 8 }}
                      >
                        <Text
                          style={{
                            fontSize: 13.5,
                            color: palette.ink,
                            fontWeight: isFocused() ? "600" : "500",
                            numberOfLines: 1,
                            width: "100%",
                          }}
                        >
                          {row().name}
                        </Text>
                        <Text
                          style={{
                            fontSize: 12,
                            color: palette.inkMuted,
                            numberOfLines: 1,
                            textOverflow: "ellipsis-middle",
                            width: "100%",
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {`${relativeDir(row().path, result()?.root ?? "")} · ${shortDate(row().modified_ms)}`}
                        </Text>
                      </Button>

                      <View style={{ width: 88, alignItems: "flex-end" }}>
                        {isSelected() ? (
                          <Button
                            onPress={() => keep(row())}
                            disabled={busy()}
                            class="px-2.5 py-1"
                            style={{ borderRadius: metrics.radiusSmall }}
                            hoverStyle={{ backgroundColor: palette.navHover }}
                            activeStyle={{ opacity: 0.7 }}
                          >
                            <Text style={{ fontSize: 12.5, color: palette.inkSecondary, fontWeight: "500" }}>保留这份</Text>
                          </Button>
                        ) : groupSel() > 0 ? (
                          <View
                            class="px-2.5 py-1"
                            style={{
                              borderRadius: metrics.radiusSmall,
                              borderCurve: "continuous",
                              backgroundColor: palette.accentSoft,
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: "500", color: palette.accentText }}>已保留</Text>
                          </View>
                        ) : (
                          <Button
                            onPress={() => keep(row())}
                            disabled={busy()}
                            class="px-2.5 py-1"
                            style={{ borderRadius: metrics.radiusSmall }}
                            hoverStyle={{ backgroundColor: palette.navHover }}
                            activeStyle={{ opacity: 0.7 }}
                          >
                            <Text style={{ fontSize: 12.5, color: palette.inkSecondary, fontWeight: "500" }}>保留这份</Text>
                          </Button>
                        )}
                      </View>
                    </View>
                  </View>
                );
              }}
            </List>
          ) : (
            <View class="flex-1 items-center justify-center gap-3.5 px-6">
              <View
                class="items-center justify-center"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  borderCurve: "continuous",
                  backgroundColor: palette.inset,
                }}
              >
                <Icon name={result() && !hasFilters() ? "shield" : "copy"} size={24} color={palette.inkMuted} />
              </View>
              <View class="items-center gap-1">
                <Text style={{ fontSize: 16, fontWeight: "600", color: palette.ink }}>
                  {busy()
                    ? "正在检查文件，请稍候"
                    : result()
                      ? hasFilters()
                        ? "没有符合筛选条件的文件"
                        : "没有需要清理的重复文件"
                      : "选择文件夹，开始查找重复文件"}
                </Text>
                <Text style={{ fontSize: 13, color: palette.inkMuted, fontVariant: ["tabular-nums"] }}>
                  {busy()
                    ? `${status().phase || "准备中"}${status().total ? ` · ${status().done} / ${status().total}` : ""}`
                    : result()
                      ? hasFilters()
                        ? "尝试更换视图分类或清空筛选关键词"
                        : `已检查 ${result()!.scanned} 个文件`
                      : "扫描不会删除文件，勾选的副本才会进入清理范围"}
                </Text>
              </View>
              {result() && hasFilters() ? (
                <ActionButton
                  label="清除筛选"
                  size="sm"
                  onPress={clearFilters}
                />
              ) : null}
            </View>
          )}

          {/* Bottom Cleanup Action Dock */}
          <View
            class="gap-2 px-6 py-2.5 justify-center"
            style={{
              minHeight: 53,
              borderTopWidth: 1,
              borderTopColor: palette.border,
              backgroundColor: palette.canvas,
            }}
          >
            {pendingRecycle() ? <Banner tone="info"
              message={`${pendingRecycle()!.ids.length} 个文件将在 ${remainingSeconds()} 秒后移到回收站`}
              actionLabel="撤销回收" onAction={undoSelection} /> : null}
            <View class="flex-row items-center justify-between gap-3">
            <View class="gap-0.5 flex-1" style={{ minWidth: 0 }}>
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: selected().size ? "600" : "400",
                  color: selected().size ? palette.ink : palette.inkSecondary,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {selected().size ? `已选 ${selected().size} 个文件 · ${size(selectedBytes())}` : "未选择待清理文件"}
              </Text>
              {selectionNote() ? <Text style={{ fontSize: 11.5, color: palette.inkMuted }}>{selectionNote()}</Text> : null}
              {hiddenSelected() > 0 ? <Button testID="review-selection" onPress={() => { query.set(""); activeView.set("selected"); }}>
                <Text style={{ fontSize: 12, color: palette.accent }}>{`含筛选外 ${hiddenSelected()} 个 · 查看全部所选`}</Text>
              </Button> : null}
              {mode() === "permanent" ? (
                <Text style={{ fontSize: 12, color: palette.danger }}>彻底删除后无法从回收站恢复</Text>
              ) : null}
            </View>

            <View class="flex-row items-center gap-2.5">
              {selected().size > 0 ? <ActionButton id="cleanup-options" label="清理方式" size="sm" variant="ghost"
                disabled={busy()} onPress={() => cleanupOptions.set(!cleanupOptions())} /> : null}

              <ActionButton
                id="clean"
                label={mode() === "permanent" ? "彻底删除所选" : "移到回收站"}
                icon="trash"
                variant={mode() === "permanent" ? "danger" : "primary"}
                disabled={busy() || !selected().size}
                onPress={clean}
              />
            </View>
            </View>
            {cleanupOptions() && selected().size > 0 ? <View class="flex-row items-center gap-2">
              <ActionButton id="recycle" label="移到回收站" size="sm" disabled={busy()}
                variant={mode() === "recycle" ? "primary" : "secondary"} onPress={() => { mode.set("recycle"); cleanupOptions.set(false); }} />
              <ActionButton id="permanent" label="彻底删除…" size="sm" disabled={busy()}
                variant="secondary" onPress={() => { mode.set("permanent"); cleanupOptions.set(false); }} />
            </View> : null}
            {status().summary?.succeeded && lastCleanMode() === "recycle" ? <Text style={{ fontSize: 12, color: palette.inkSecondary }}>已移入的文件可从系统回收站恢复</Text> : null}
          </View>
        </View>

        {focused() ? (
          <Inspector
            file={focused()!}
            preview={preview()}
            previewNote={previewNote()}
            onRetryPreview={() => { if (focused()) focusFile(focused()!); }}
            onClose={() => focused.set(null)}
            onReveal={(id) => request("reveal", id).catch((e) => message.set(String(e)))}
          />
        ) : null}
      </View>

      <Footer
        status={status()}
        busy={status().busy}
        skippedCount={result()?.skipped.length ?? 0}
        onCancel={cancelTask}
        stopping={stopping()}
        onShowDetails={showDetails}
      />
      {commandsOpen() ? <Commands items={commands()} onClose={() => commandsOpen.set(false)} /> : null}
      {failures() ? <FailureDetails failures={failures()!} onClose={() => failures.set(null)} /> : null}
    </View>
  );
}

mount(() => (
  <Window
    id="main"
    title="FreeSweep"
    defaultSize={{ width: 1160, height: 780 }}
    minSize={{ width: 920, height: 640 }}
    restoreBounds
    titleBar={{ style: "hidden", height: 38 }}
    onBoundsChange={() => Cleaner.syncWindowIcons()}
    onDisplayChange={() => Cleaner.syncWindowIcons()}
  >
    {App}
  </Window>
));
