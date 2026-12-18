<div align="center">

<img src="assets/branding/FreeSweep_logo.png" width="128" alt="FreeSweep logo">

# FreeSweep

**Find duplicate files in any local folder and clean them up safely after review.**

[简体中文](README.md) · English

<a href="https://github.com/OUBIGFA/FreeSweep/releases"><img src="https://img.shields.io/badge/version-0.1.0-526B60" alt="Version 0.1.0"></a>
<a href="https://github.com/OUBIGFA/FreeSweep/releases"><img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-526B60?logo=windows&amp;logoColor=white" alt="Windows 10 and 11"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-526B60" alt="MIT license"></a>

</div>

---

## Preview

[![FreeSweep listing duplicate files after a scan](assets/screenshots/FreeSweep-main.png)](assets/screenshots/FreeSweep-main.png)

<p align="center">
  <a href="assets/screenshots/FreeSweep-complete.png"><img src="assets/screenshots/FreeSweep-complete.png" width="80%" alt="FreeSweep after a completed cleanup"></a>
</p>

[Scan results](assets/screenshots/FreeSweep-main.png) · [Cleanup complete](assets/screenshots/FreeSweep-complete.png)

## About FreeSweep

FreeSweep is a general-purpose Windows app for cleaning up duplicate files. You can scan any local folder—such as downloads, photo libraries, backups, or WeChat folders—and find exact copies by full file contents. When a default WeChat folder is detected on your computer, FreeSweep also offers a one-click shortcut to select it. You check each group, choose the copy to keep, and then clean up the duplicates. Files are processed only on your computer and are never uploaded.

The screenshots and instructions below describe the current development build, which is not yet on the stable download page.

The app interface is in Simplified Chinese. This guide gives each button's Chinese label with an English description.

## What you can do

- **Scan any folder.** Choose or paste any local folder path and compare files by their complete contents. When a default WeChat folder is detected, click 微信目录 (WeChat folder) to fill it in one click. Files that have the same size but different contents are not treated as duplicates.
- **Check each group.** Each group lists the file names, locations, and sizes. Click a file name to see its details. Images can be previewed directly.
- **Choose the copy to keep.** Click 每组保留一份 (Keep one per group) to select copies in the current view while preserving your existing choices. Click 保留这份 (Keep this copy) to choose a different keeper. At least one file stays in each group.
- **Clean up safely.** Files go to the Recycle Bin by default, after a five-second undo window. You can then restore them from the system Recycle Bin. Permanent deletion must be chosen and confirmed separately.
- **Stop at any time.** Scanning and cleanup run in the background, and the window stays responsive. When you stop a task, FreeSweep reports how many files were processed, failed, and left untouched.
- **Filter the results.** Filter duplicates by name or path, or open a file's location.
- **Check for a new version.** Click 检查更新 (Check for updates) at the bottom to look for a new stable release.

## Download and get started

### Install FreeSweep

1. Open the [FreeSweep releases page](https://github.com/OUBIGFA/FreeSweep/releases).
2. Check the available releases and download the Windows installer.
3. Open the downloaded file and follow the instructions on screen.

The current version is 0.1.0. It supports 64-bit Windows 10 (version 1809 or later) and Windows 11.

The installer installs FreeSweep for the current user. You do not need administrator rights. The installer uses your Windows display language. If no translation is available, it uses English. After installation, open FreeSweep from the Start menu.

To uninstall FreeSweep, open Settings, select Apps, select Installed apps, and then select FreeSweep.

### Clean up duplicate files

1. Open FreeSweep. Click 选择文件夹 (Choose folder) to pick any folder to check, or paste a folder path. If a default WeChat folder is detected, you can click 微信目录 (WeChat folder) to fill it quickly.
2. Click 开始扫描 (Start scan).
3. Check the results and click 每组保留一份 (Keep one per group). In a filtered view, click 选择当前范围的副本 (Select copies in this view).
4. Check the selected count and size, then click 移到回收站 (Move to Recycle Bin). Click 撤销回收 (Undo) within five seconds to cancel.
5. For permanent deletion, open 清理方式 (Cleanup method), choose 彻底删除… (Delete permanently), then execute and confirm.

## Optional tasks

- **Keep a different file.** Click 保留这份 (Keep this copy) on the file you want to keep. The other files in that group are selected for cleanup.
- **Undo selection.** Click 撤销选择 (Undo selection), or clear individual check boxes. Press `Ctrl+K` to run 清空全部选择 (Clear all selections).
- **Use the keyboard.** `Ctrl+K` opens searchable commands, `Ctrl+F` searches files, `Ctrl+O` chooses a folder, `F5` scans, and `Ctrl+Shift+A` selects visible copies. Outside text inputs, `Ctrl+Z` undoes selection or cancels a pending recycle operation.
- **See file details.** Click a file name to see its size, modified time, and location on the right. Click 打开文件位置 (Open file location) to show it in File Explorer.
- **Stop a task.** While scanning or cleaning up, click 停止任务 (Stop task) at the bottom. Completed actions are not undone.
- **See failed items.** After cleanup, click 查看失败原因 (View failure reasons) and scroll through the complete list. Failed and unprocessed files stay selected.
- **Check for updates.** Click 检查更新 (Check for updates) at the bottom. If a new version is available, click 查看新版本 (View new version) to open its download page. FreeSweep does not download or install updates by itself.

## Notes

- The installer for this version is not digitally signed. The first time you run it, Windows may show "Windows protected your PC". Click More info, and then click Run anyway.
- Permanently deleted files skip the Recycle Bin and cannot be restored from it. Back up important files first.
- Files in the Recycle Bin still use disk space until you empty the Recycle Bin.
- Files that are changed, moved, or unavailable after the scan are kept and reported in the results. If moving a file to the Recycle Bin fails, FreeSweep does not delete it permanently instead.
- Image previews are limited to 16 MB. For other files, open their location to view them.

## Sources and license

FreeSweep is open-source software under the [MIT](LICENSE) license. The source code is in the [GitHub repository](https://github.com/OUBIGFA/FreeSweep). FreeSweep is based on [WxCleaner](https://github.com/yqxie1991/WxCleaner) and keeps the original author's copyright. The interface is built with [nsh](https://github.com/longbridge/nsh). Icons are [Solar Linear](https://github.com/saoudi-h/solar-icons), designed by [480 Design](https://www.figma.com/community/file/1166831539721848736) and used with attribution under CC BY 4.0.

[MIT license](LICENSE) · [Third-party components](third_party/README.md)
