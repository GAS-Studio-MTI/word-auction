# 把《单词拍卖行》装到电脑上

适用 Windows、macOS 和 Linux。游戏是一个可以直接打开的 HTML 文件。下载需要网络，游玩和听读可以离线。无需账号、管理员权限、服务器、扩展或编程环境。

## 给能操作本机的 AI 助手

1. 通过 HTTPS 读取 [最新正式版](https://github.com/GAS-Studio-MTI/word-auction/releases/latest) 的附件列表，或者查询 [GitHub Releases API](https://api.github.com/repos/GAS-Studio-MTI/word-auction/releases/latest)。确认来源是 `GAS-Studio-MTI/word-auction`，记录实际版本号。使用该版本下的 `word-auction.html` 和 `SHA256SUMS.txt` 两个附件。无需下载源码、APK 或网站包。
2. 先把文件下载到独立的临时目录，允许 GitHub 的 HTTPS 下载跳转。要求返回成功，核对附件大小，再计算 HTML 的 SHA-256，与清单里该文件的完整 64 位十六进制值比对。当前 2.1.0 校验值也见下方。校验不一致或下载到错误页面时，不要打开文件。可重新下载同一版本一次。
3. 使用当前系统的实际桌面目录，注意 OneDrive 重定向和本地化目录名。如果本机没有桌面，用当前用户的下载目录。保存为 `单词拍卖行.html`，确保扩展名只有一个 `.html`。如果同名文件的哈希相同，直接复用。如果内容不同，保留旧文件，将新版另存为带版本号的文件，必要时继续加序号。不要修改浏览器配置、删除旧档或上传个人数据。
4. 用系统默认浏览器打开已校验的本地文件。报告版本、绝对路径和校验结果。若可操作图形界面，确认出现「开始竞拍」和「猫猫衣橱」。没有桌面访问权限时说明限制，给出本地文件位置。聊天工具只能回复文字时，直接给用户下方下载链接。
5. 若已有旧版，提醒用户在旧版「游戏设置 → 存档与换机」导出 JSON，再在新版中选择导入。导入会替换当前进度，请让用户自行确认。不要尝试直接搬移浏览器数据库。

## 自己下载

点击 [下载电脑离线版](https://github.com/GAS-Studio-MTI/word-auction/releases/latest/download/word-auction.html)，下载完成后用浏览器打开。不要在聊天软件、网盘或 GitHub 源码预览里运行。想核对完整性时，下载同一版的 [SHA256SUMS.txt](https://github.com/GAS-Studio-MTI/word-auction/releases/latest/download/SHA256SUMS.txt)。

以下命令可在下载目录中检查原文件。确认文件名没有被浏览器改成其他名字。

Windows PowerShell

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\word-auction.html
```

macOS

```sh
shasum -a 256 word-auction.html
```

Linux

```sh
sha256sum word-auction.html
```

## 固定版本与备用方式

[v2.1.0 电脑离线版](https://github.com/GAS-Studio-MTI/word-auction/releases/download/v2.1.0/word-auction.html) 为 106,315,901 字节。此值只适用于这个发行版本。

```text
bf43942e2f9a306e56b98a93a49d9860f680f78f405f7f02df91533375ac94f7  word-auction.html
```

如果发行附件无法访问，本机已有 Node.js 22 或更新版本时，可下载 [v2.1.0 对应源码](https://github.com/GAS-Studio-MTI/word-auction/archive/refs/tags/v2.1.0.zip)，解压至新目录后按 [README](README.md) 从源码构建。无需安装第三方依赖。不同环境生成的文件可能与发行附件的压缩字节不同，请明确说明使用了本地构建。没有可用运行环境时，请给出直接下载入口，勿擅自安装系统软件。

浏览器本地数据通常与浏览器、用户配置和文件路径有关。请一直用同一个浏览器打开同一份文件。隐私浏览、清除网站数据、改名或移动文件都可能导致看不到原存档。
