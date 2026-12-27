# koishi-plugin-chatluna-screen-capture

[![npm](https://img.shields.io/npm/v/koishi-plugin-chatluna-screen-capture?style=flat-square)](https://www.npmjs.com/package/koishi-plugin-chatluna-screen-capture)

更新紀錄見 [更新日志](./更新日志.md)。

ChatLuna 擴充插件，註冊 `screen_capture` 工具，讓模型截取**運行 Koishi 的那台電腦**的屏幕。

## 功能

- 按編號截取單一屏幕：主屏為 `1`，其餘依位置由左到右、由上到下
- `all`：跨屏全屏截圖，按桌面排列拼成一張
- 圖片只回傳給模型，不寫入磁碟、不發送到聊天室
- 需要支援圖片輸入與工具調用的模型

## 設定

| 參數 | 說明 | 預設 |
|---|---|---|
| `maxLongSide` | 回傳圖片長邊上限（像素），超過就等比縮小；0 為不縮 | 1920 |
| `imageFormat` | 圖片格式：`jpeg` / `png` / `webp` | `jpeg` |
| `jpegQuality` | jpeg / webp 壓縮品質（1–100）；png 不使用 | 85 |
| `privacyNotice` | 附在每次截圖結果後、給模型看的隱私提示 | 見設定頁 |

`png` 為無損格式，檔案明顯較大。`webp` 需要 FFmpeg 內含 `libwebp`，且部分模型後端（例如 llama.cpp）可能無法解讀（未實測）。

## 隱私風險

本插件**不限制使用者**：任何能與機器人對話的人，都可能讓模型截取你的屏幕並套問畫面內容。`privacyNotice` 只是給模型的提示，無法擋住刻意誘導。請勿在公開群組中啟用，或自行用 ChatLuna 的工具權限加以限制。

## 安裝需求

需要安裝並啟用 `koishi-plugin-ffmpeg-path`（提供 `ffmpeg` 服務）。截圖由 FFmpeg 完成，本插件不含原生依賴。需要 Node.js 18 以上。

## 平台支援

| 系統 | 使用的工具 | 需另外準備 | 狀態 |
|---|---|---|---|
| Windows | PowerShell（列舉屏幕）、FFmpeg `gdigrab` | 無 | 支援 |
| macOS | osascript（列舉屏幕）、FFmpeg `avfoundation` | 授予屏幕錄製權限 | 未實測 |
| Linux（X11） | xrandr（列舉屏幕）、FFmpeg `x11grab` | 安裝 xrandr；FFmpeg 需支援 x11grab | 未實測 |
| Linux（Wayland） | — | — | 不支援 |

### Linux 安裝 xrandr

```bash
# Debian / Ubuntu
sudo apt install x11-xserver-utils
# Fedora
sudo dnf install xrandr
# Arch
sudo pacman -S xorg-xrandr
```

自動下載的 FFmpeg 不一定支援 `x11grab`，若截圖失敗，請安裝發行版提供的 FFmpeg（`sudo apt install ffmpeg` 等），並在 FFmpeg 服務插件中指定其路徑。

Koishi 必須運行在圖形桌面的使用者工作階段中（需有 `DISPLAY` 環境變數）；以系統服務或無桌面的伺服器運行時無法截圖。

### macOS 權限

到「系統設定 → 隱私權與安全性 → 螢幕錄製」，允許運行 Koishi 的程式（例如終端機），然後重新啟動它。

Linux / macOS 歡迎提交issues反饋bug。
