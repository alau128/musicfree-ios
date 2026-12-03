const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("path");

// Electron on this machine must receive --no-sandbox on the command line too;
// the launcher passes it. This is only the license admin tool, not the main app.
app.commandLine.appendSwitch("no-sandbox");

function createWindow() {
  const win = new BrowserWindow({
    width: 920,
    height: 860,
    minWidth: 720,
    minHeight: 640,
    useContentSize: true,
    backgroundColor: "#17130d",
    title: "AL 激活码生成器",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "..", "..", "assets", "app.ico"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  Menu.setApplicationMenu(null);
  win.loadURL("http://127.0.0.1:41300");
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});