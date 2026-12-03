const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

const LOG_FILE = path.join(process.env.TEMP || __dirname, "alrecords-launch.log");
function log(message) {
  try { fs.appendFileSync(LOG_FILE, new Date().toISOString() + " " + message + "\n"); } catch (e) {}
}
log("module loaded " + JSON.stringify(process.argv));
process.on("uncaughtException", e => log("uncaught " + (e && e.stack)));
process.on("unhandledRejection", e => log("unhandled " + e));
app.on("child-process-gone", (e, d) => log("child-process-gone " + JSON.stringify(d)));

// NOTE: Electron on this machine aborts (0x80000003) unless --no-sandbox is
// passed on the command line. Appending it here is too late for startup.
// The Desktop shortcut runs AL Records Launcher.ps1, which passes both
// --no-sandbox and a dedicated --user-data-dir.
app.commandLine.appendSwitch("no-sandbox");

let serverProc = null;
const SYSTEM_NODE = path.join(process.env.ProgramFiles || "C:\\Program Files", "nodejs", "node.exe");
function startSourceServer() {
  try {
    const serverPath = path.join(__dirname, "server", "server.js");
    log("spawn server node=" + SYSTEM_NODE + " exists=" + fs.existsSync(SYSTEM_NODE) + " server=" + serverPath);
    if (fs.existsSync(SYSTEM_NODE)) {
      serverProc = spawn(SYSTEM_NODE, [serverPath], { stdio: "ignore", windowsHide: true });
    } else {
      serverProc = spawn(process.execPath, [serverPath], {
        env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: "1" }),
        stdio: "ignore",
        windowsHide: true,
      });
    }
    log("server pid=" + (serverProc && serverProc.pid));
    if (serverProc) {
      serverProc.on("exit", c => log("server exit " + c));
      serverProc.on("error", e => log("server error " + e));
    }
  } catch (e) { log("spawn failed " + e); }
}
app.on("before-quit", () => {
  if (serverProc && !serverProc.killed) serverProc.kill();
});

const PREVIEW_DIR = path.join(__dirname, "previews");
const PREVIEW_ENTRY = path.join(PREVIEW_DIR, "record-store.html");

function createWindow() {
  log("createWindow start");
  const win = new BrowserWindow({
    width: 1280,
    height: 880,
    minWidth: 1280,
    minHeight: 840,
    useContentSize: true,
    backgroundColor: "#17130d",
    title: "AL Records",
    icon: path.join(__dirname, "assets", "app.ico"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  Menu.setApplicationMenu(null);
  win.loadFile(PREVIEW_ENTRY);
  log("loadFile called");
  win.webContents.on("did-finish-load", () => log("did-finish-load"));
  win.webContents.on("render-process-gone", (e, d) => log("render-process-gone " + JSON.stringify(d)));

  // Dev convenience: reload when the prototype files change.
  ["record-store.html", "record-store.css", "record-store-extras.css", "record-store-shell.css", "record-store.js"].forEach(name => {
    try {
      fs.watchFile(path.join(PREVIEW_DIR, name), { interval: 500 }, () => {
        if (!win.isDestroyed()) win.webContents.reload();
      });
    } catch (e) {}
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(() => {
  log("app ready");
  createWindow();
  log("createWindow returned");
  // The source server is started by the external launcher. Spawning Electron
  // children from the main process is unstable on this machine.
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});