<div align="center">

<img src="assets/branding/FreeSweep_logo.png" width="112" alt="FreeSweep 标志">

# FreeSweep

**扫描任意本地文件夹，找出重复文件并安全清理**

简体中文 · [English](README.en.md)

<a href="https://github.com/OUBIGFA/FreeSweep/releases"><img src="https://img.shields.io/github/v/release/OUBIGFA/FreeSweep?display_name=tag&amp;sort=semver&amp;color=526B60" alt="最新版本"></a>
<a href="https://github.com/OUBIGFA/FreeSweep/releases"><img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-526B60?logo=windows&amp;logoColor=white" alt="Windows 10 和 Windows 11"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-526B60" alt="MIT 许可证"></a>

</div>

---

## 界面预览

<table>
  <tr>
    <td width="50%" align="center">
      <a href="assets/screenshots/FreeSweep-main.png"><img src="assets/screenshots/FreeSweep-main.png" width="100%" alt="FreeSweep 扫描后列出重复文件"></a>
      <p>扫描结果</p>
    </td>
    <td width="50%" align="center">
      <a href="assets/screenshots/FreeSweep-complete.png"><img src="assets/screenshots/FreeSweep-complete.png" width="100%" alt="FreeSweep 完成清理后的结果"></a>
      <p>清理完成</p>
    </td>
  </tr>
</table>

## FreeSweep 是什么

FreeSweep 是 Windows 重复文件清理工具。它扫描你选择的本地文件夹，按文件内容识别重复文件。你可以逐组核对结果，选择要保留的文件，再清理重复副本。文件只在本机处理，不会上传。

## 可以用来做什么

### 扫描与核对

- 扫描任意本地文件夹，例如下载目录、照片资料库、备份目录或微信文件夹。
- 检测到默认微信目录时，点击“微信目录”即可快速填入路径。
- 按文件内容确认重复关系。同样大小但内容不同的文件会分开处理。
- 查看每组文件的名称、位置和大小。点击图片文件可以打开预览。

### 选择与清理

- 点击“每组保留一份”，为当前范围选择重复副本。每组始终保留至少一个文件。
- 点击“保留这份”，可以更换同组中要保留的文件。
- 默认将文件移到系统回收站。执行前有 5 秒撤销窗口。
- 选择“彻底删除”后，执行前需要再次确认。此方式无法从回收站恢复。
- 扫描或清理时可以停止任务。停止扫描会标明结果不完整，清理结束会分别显示成功、失败和未处理数量。

### 筛选与快捷键

- 按名称或路径筛选结果，也可以按图片、文档、音视频和其他类型查看。
- 按可释放空间、副本数量或文件名称排序。
- 清理失败后，点击“查看失败原因”查看完整列表。失败和未处理的文件保持选中。

## 下载与上手

### 下载 FreeSweep

1. 打开 [FreeSweep 下载页](https://github.com/OUBIGFA/FreeSweep/releases)。
2. 选择可用的 Windows 安装程序并下载。
3. 打开安装程序，按屏幕提示完成安装。

FreeSweep 支持 64 位 Windows 10 1809 或更高版本，以及 Windows 11。安装向导按 Windows 显示语言选择界面语言。安装完成后，从开始菜单打开 FreeSweep。

### 清理重复文件

1. 点击“选择文件夹”，选择要检查的目录，或粘贴文件夹路径。检测到微信目录时，也可以点击“微信目录”。
2. 点击“开始扫描”。
3. 核对重复组，点击“每组保留一份”。使用筛选时，点击“选择当前范围的副本”。
4. 检查已选文件数量和可释放空间，点击“移到回收站”。5 秒内可以点击“撤销回收”。
5. 需要彻底删除时，打开“清理方式”，选择“彻底删除…”，再执行并确认。

## 按需使用

| 操作 | 用法 |
| --- | --- |
| 更换保留文件 | 在要保留的文件上点击“保留这份”。同组其他文件会被选为待清理文件。 |
| 撤销选择 | 点击“撤销选择”，或使用 <code>Ctrl+Z</code>。点击“清空全部选择”可以取消全部选择。 |
| 查看文件详情 | 点击文件名称，在右侧查看大小、修改时间和位置。点击“打开文件位置”可以在文件资源管理器中查看。 |
| 查看隐藏选择 | 筛选后如果仍有筛选范围外的选择，点击底部提示查看全部所选文件。 |
| 停止任务 | 扫描或清理时点击底部的“停止任务”。已经完成的操作不会撤销。 |
| 检查更新 | 点击底部的“检查更新”。发现新版本时，点击“查看新版本”打开下载页。FreeSweep 不会自动下载或安装更新。 |

### 快捷键

| 快捷键 | 操作 |
| --- | --- |
| <code>Ctrl+K</code> | 打开可搜索的操作面板 |
| <code>Ctrl+F</code> | 筛选文件名称或路径 |
| <code>Ctrl+O</code> | 选择文件夹 |
| <code>F5</code> | 开始扫描 |
| <code>Ctrl+Shift+A</code> | 选择当前范围的重复副本 |
| <code>Ctrl+Z</code> | 撤销选择或等待中的回收操作 |

## 注意

- 安装程序没有数字签名。第一次运行时，Windows 可能显示“Windows 已保护你的电脑”。点击“更多信息”，再点击“仍要运行”。
- 文件处理只在本机进行。点击“检查更新”时，FreeSweep 会访问 GitHub 查询正式版本。
- 回收站中的文件仍占用磁盘空间。清空回收站后才会释放空间。
- 扫描后被修改、移动或无法访问的文件会保留，并在结果中说明。移到回收站失败时，不会改为彻底删除。
- 图片预览支持 PNG、JPEG、WebP、GIF 和 BMP。单个图片超过 16 MB 时，请打开文件位置查看。

## 来源与许可

FreeSweep 是开源软件，使用 [MIT](LICENSE) 许可证。源代码在 [GitHub 仓库](https://github.com/OUBIGFA/FreeSweep)。FreeSweep 基于 [WxCleaner](https://github.com/yqxie1991/WxCleaner) 二次开发，并保留原作者版权。界面基于 [nsh](https://github.com/longbridge/nsh)。图标采用 [Solar Linear](https://github.com/saoudi-h/solar-icons)，由 [480 Design](https://www.figma.com/community/file/1166831539721848736) 设计，按 CC BY 4.0 署名使用。

[MIT 许可证](LICENSE) · [第三方组件](third_party/README.md)
