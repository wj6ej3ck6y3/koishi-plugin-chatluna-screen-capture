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
| `jpegQuality` | JPEG 壓縮品質（1–100） | 85 |
| `privacyNotice` | 附在每次截圖結果後、給模型看的隱私提示 | 見設定頁 |

## 隱私風險

本插件**不限制使用者**：任何能與機器人對話的人，都可能讓模型截取你的屏幕並套問畫面內容。`privacyNotice` 只是給模型的提示，無法擋住刻意誘導。請勿在公開群組中啟用，或自行用 ChatLuna 的工具權限加以限制。

## 平台支援

需要 Node.js 20 以上。

| 系統 | 狀態 |
|---|---|
| Windows | 支援 |
| Linux | 未實測；需要系統圖形函式庫，Wayland 環境有限制 |
| macOS | 未實測；需在系統設定中授予屏幕錄製權限 |

Linux / macOS 歡迎提交 issues 反饋 bug。
