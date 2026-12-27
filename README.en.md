<div align="center">

<img src="assets/branding/FreeSweep_logo.png" width="112" alt="FreeSweep logo">

# FreeSweep

**Scan any local folder, review duplicate files, and clean them up safely.**

[简体中文](README.md) · English

<a href="https://github.com/OUBIGFA/FreeSweep/releases"><img src="https://img.shields.io/github/v/release/OUBIGFA/FreeSweep?display_name=tag&amp;sort=semver&amp;color=526B60" alt="Latest release"></a>
<a href="https://github.com/OUBIGFA/FreeSweep/releases"><img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-526B60?logo=windows&amp;logoColor=white" alt="Windows 10 and Windows 11"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-526B60" alt="MIT license"></a>

</div>

---

## Preview

<table>
  <tr>
    <td width="50%" align="center">
      <a href="assets/screenshots/FreeSweep-main.png"><img src="assets/screenshots/FreeSweep-main.png" width="100%" alt="FreeSweep listing duplicate files after a scan"></a>
      <p>Scan results</p>
    </td>
    <td width="50%" align="center">
      <a href="assets/screenshots/FreeSweep-complete.png"><img src="assets/screenshots/FreeSweep-complete.png" width="100%" alt="FreeSweep after cleanup completes"></a>
      <p>Cleanup complete</p>
    </td>
  </tr>
</table>

## About FreeSweep

FreeSweep is a Windows tool for cleaning duplicate files. It scans a local folder and identifies duplicates by file content. Review each group, choose the file to keep, and clean the copies. Files are processed only on your computer and are never uploaded.

The app interface uses Simplified Chinese. This guide shows each Chinese label with an English meaning.

## What you can do

### Scan and review

- Scan any local folder, including downloads, photo libraries, backups, and WeChat folders.
- When FreeSweep detects the default WeChat folder, click 微信目录 to fill the path.
- Confirm duplicates by file content. Files with the same size and different content stay separate.
- Review each group with its file names, locations, and sizes. Click an image file to preview it.

### Choose and clean

- Click 每组保留一份 to select duplicate copies in the current view. Each group keeps at least one file.
- Click 保留这份 to choose a different file to keep in the group.
- FreeSweep moves files to the Recycle Bin by default. You have five seconds to undo before the move starts.
- Choose 彻底删除 to delete permanently. FreeSweep asks for confirmation before this action.
- Stop a scan or cleanup at any time. A stopped scan is marked incomplete. Cleanup results show successful, failed, and unprocessed files separately.

### Filter and use shortcuts

- Filter by file name or path. You can also view images, documents, audio and video, or other files.
- Sort groups by reclaimable space, duplicate count, or file name.
- After cleanup, click 查看失败原因 to review the complete failure list. Failed and unprocessed files stay selected.

## Download and get started

### Download FreeSweep

1. Open the [FreeSweep releases page](https://github.com/OUBIGFA/FreeSweep/releases).
2. Choose an available Windows installer and download it.
3. Open the installer and follow the instructions on screen.

FreeSweep supports 64-bit Windows 10 version 1809 or later and Windows 11. The installer follows your Windows display language. After installation, open FreeSweep from the Start menu.

### Clean duplicate files

1. Click 选择文件夹 (Choose folder). Select a folder or paste its path. Click 微信目录 (WeChat folder) when the shortcut is available.
2. Click 开始扫描 (Start scan).
3. Review the groups and click 每组保留一份 (Keep one per group). In a filtered view, click 选择当前范围的副本 (Select copies in this view).
4. Check the selected file count and reclaimable space. Click 移到回收站 (Move to Recycle Bin). Click 撤销回收 (Undo recycle) within five seconds.
5. For permanent deletion, open 清理方式 (Cleanup method), choose 彻底删除… (Delete permanently), then execute and confirm.

## Optional tasks

| Task | How to use it |
| --- | --- |
| Keep a different file | Click 保留这份 on the file you want to keep. Other files in the group become selected for cleanup. |
| Undo a selection | Click 撤销选择 or press <code>Ctrl+Z</code>. Click 清空全部选择 to clear every selection. |
| View file details | Click a file name to see its size, modified time, and location. Click 打开文件位置 to open File Explorer. |
| Review hidden selections | After filtering, click the bottom notice to view selections outside the current view. |
| Stop a task | Click 停止任务 at the bottom during a scan or cleanup. Completed actions stay complete. |
| Check for updates | Click 检查更新. If a new version exists, click 查看新版本 to open the download page. FreeSweep does not download or install updates automatically. |

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| <code>Ctrl+K</code> | Open the searchable command panel |
| <code>Ctrl+F</code> | Filter file names or paths |
| <code>Ctrl+O</code> | Choose a folder |
| <code>F5</code> | Start a scan |
| <code>Ctrl+Shift+A</code> | Select duplicate copies in the current view |
| <code>Ctrl+Z</code> | Undo a selection or a pending recycle operation |

## Notes

- The installer is not digitally signed. Windows may show “Windows protected your PC” the first time. Click More info, then click Run anyway.
- File processing stays on your computer. FreeSweep contacts GitHub only when you click 检查更新 (Check for updates).
- Files in the Recycle Bin still use disk space until you empty it.
- Files changed, moved, or unavailable after the scan stay in place and appear in the result. A failed Recycle Bin move never becomes permanent deletion.
- Image previews support PNG, JPEG, WebP, GIF, and BMP. Open the file location when an image is larger than 16 MB.

## Sources and license

FreeSweep is open-source software under the [MIT](LICENSE) license. The source code is in the [GitHub repository](https://github.com/OUBIGFA/FreeSweep). FreeSweep is based on [WxCleaner](https://github.com/yqxie1991/WxCleaner) and keeps the original author's copyright. The interface is built with [nsh](https://github.com/longbridge/nsh). Icons are [Solar Linear](https://github.com/saoudi-h/solar-icons), designed by [480 Design](https://www.figma.com/community/file/1166831539721848736) and used with attribution under CC BY 4.0.

[MIT license](LICENSE) · [Third-party components](third_party/README.md)
