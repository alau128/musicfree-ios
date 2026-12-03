# AL Records 离线许可证（管理端）

这是方案 A 的实现说明。许可证由管理员离线签发，App 本地验签，不需要服务器。

## GUI 激活码生成器

双击桌面 **AL 激活码生成器**（或 `license-admin\启动激活码工具.cmd`）：

- 启动本地签名服务 `127.0.0.1:41300`，并打开小窗（优先 Electron；本机 Tauri/WebView2 创建失败时自动回退）。
- 填用户发来的设备码、有效天数、计划、备注 → 生成。
- 可复制许可证 JSON 或下载文件；也可粘贴许可证校验签名。
- 私钥只在本地 Node 服务里读取，不会进入页面/窗口。
- 工具窗口关闭后本地服务可能仍在；下次打开会复用。不需要时可在任务管理器结束 `node.exe`（仅用于 41300 的那个）。

工具源码：`tool.html`、`tool-server.js`、`license-core.js`；窗口：`electron-app/`（默认，`start-tool.ps1` 用 Electron + `electron-profile` 启动），Tauri 版 `tauri/` + `AL License Desk.exe` 保留但本机 WebView2 初始化报 `0x8000FFFF`，暂不可用。
重新构建 Tauri 窗口：`powershell -File build-license-tool.ps1`（构建可过，运行仍受 WebView2 问题影响）。

## 密钥

- 私钥：`D:\ALRecords-Dev\license\private-key.pem`
- 公钥：`D:\ALRecords-Dev\license\public-key.pem`
- 公钥已嵌入 `server/server.js` 的 `LICENSE_PUBLIC_KEY`。
- **私钥不要放进安装包、仓库或聊天记录。** 请单独备份；私钥丢失后无法再签发新许可证。
- 如果重新生成密钥对，所有旧许可证会失效，并需要更新 server.js 里的公钥。

## 签发许可证

用户在 App 激活页看到设备码后，把设备码发给你，然后运行：

```powershell
node C:\MusicFree\desktop\license-admin\license-admin.js issue `
  --device "XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" `
  --days 30 `
  --plan personal `
  --note "用户备注" `
  --out "D:\ALRecords-Dev\license\license-用户.json"
```

- `--days`：有效期天数，默认 30，最大 3650。
- `--plan`：套餐名，仅展示/记录用。
- 输出是一个 `{ payload, sig }` 的 JSON 文件。
- 把该 JSON 全文发给用户，让用户在激活页粘贴，点「激活」。

## 查看许可证

```powershell
node C:\MusicFree\desktop\license-admin\license-admin.js inspect `
  "D:\ALRecords-Dev\license\license-用户.json"
```

## 规则

- 许可证绑定设备码（Windows MachineGuid + 本机 install-id 的哈希）。
- 一证一设备；换机需要重新签发。
- 离线有效，不依赖许可证服务器；到期后 App 会重新回到激活页，真实音源接口返回 403。
- 删除 App 数据目录里的 `install-id` 会改变设备码，需要重新签发。
- 本地 `server.js` 仍可被替换；离线方案只能防普通分享和复制许可证，不能防高级逆向。需要更强防护时改用在线许可证 + 远程音源。