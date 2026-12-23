const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");
const { execFileSync, spawn } = require("child_process");
const axios = require("axios");
const QRCode = require("qrcode");

const PORT = 41234;
const HOST = "127.0.0.1";
const OFFICIAL = "https://music.163.com";
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const HEADERS = { "User-Agent": USER_AGENT, Referer: OFFICIAL + "/" };
const LICENSE_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEArn8SupoydSeu4oTnv8clihoqFmcHtUljHs4RyDU3/l0=
-----END PUBLIC KEY-----`;
const DATA_DIR = process.env.ALRECORDS_DATA_DIR || path.join(__dirname, ".data");
const SESSION_FILE = path.join(DATA_DIR, "netease.json");
const LICENSE_FILE = path.join(DATA_DIR, "license.json");
const INSTALL_ID_FILE = path.join(DATA_DIR, "install-id");
const PLUGIN_FILE = path.join(__dirname, "plugins", "netease-clean.js");
const APP_VERSION = process.env.ALRECORDS_APP_VERSION || require("./package.json").version || "0.0.0";
const UPDATE_MANIFEST_URLS = [
  process.env.ALRECORDS_UPDATE_MANIFEST,
  "https://modelscope.cn/models/again121212/almusic-desktop-builds/resolve/master/version.json"
].filter(Boolean);
const UPDATE_HEADERS = { "User-Agent": USER_AGENT };
const UPDATE_DIR = path.join(os.tmpdir(), "ALMusic-update");
const PLUGIN_UPDATE_URLS = [
  process.env.ALRECORDS_PLUGIN_MANIFEST,
  "https://modelscope.cn/models/again121212/almusic-desktop-builds/resolve/master/netease-clean.json"
].filter(Boolean);
const coverCache = new Map();
const COVER_CACHE_MAX = 240;
const COVER_CACHE_MAX_BYTES = 16 * 1024 * 1024;
const COVER_MAX_ITEM_BYTES = 512 * 1024;
let coverCacheBytes = 0;
// Only the Tauri app shell and local dev preview may call the loopback API.
const ALLOWED_ORIGIN_RE = /^https?:\/\/(tauri\.localhost|127\.0\.0\.1(:\d+)?|localhost(:\d+)?)$/i;

fs.mkdirSync(DATA_DIR, { recursive: true });

function loadPlugin() {
  const code = fs.readFileSync(PLUGIN_FILE, "utf8");
  const moduleObj = { exports: {} };
  new Function("require", "module", "exports", "console", code)(require, moduleObj, moduleObj.exports, console);
  return moduleObj.exports;
}
let plugin = loadPlugin();
let pluginMtime = 0;
try { pluginMtime = fs.statSync(PLUGIN_FILE).mtimeMs; } catch (e) {}
// 插件热更新：发现 plugins/netease-clean.js 变化（本地替换或远程下载）时自动重新加载
function maybeReloadPlugin() {
  try {
    const st = fs.statSync(PLUGIN_FILE);
    if (st.mtimeMs !== pluginMtime) {
      const next = loadPlugin();
      if (!next || typeof next.getMediaSource !== "function") throw new Error("invalid plugin");
      plugin = next;
      pluginMtime = st.mtimeMs;
      console.log("plugin reloaded:", plugin.platform, plugin.version);
    }
  } catch (e) {
    console.error("plugin reload failed:", e && e.message);
  }
}
function parseVersion(v) {
  return String(v || "0").split(/[.\-+]/).map(x => parseInt(x, 10) || 0);
}
function isNewerVersion(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d !== 0) return d > 0;
  }
  return false;
}
let pluginUpdating = false;
// 远程插件清单（ModelScope）：{version,url,sha256,sizeBytes}；有新版则下载校验后原子替换并热加载
async function checkPluginUpdate() {
  if (pluginUpdating) return;
  pluginUpdating = true;
  try {
    let manifest = null;
    for (const u of PLUGIN_UPDATE_URLS) {
      try {
        const r = await axios.get(u, { headers: UPDATE_HEADERS, timeout: 12000 });
        if (r.data && r.data.url && r.data.version) { manifest = r.data; break; }
      } catch (e) {}
    }
    if (!manifest || !isNewerVersion(manifest.version, plugin.version)) return;
    const r = await axios.get(manifest.url, { responseType: "arraybuffer", headers: UPDATE_HEADERS, timeout: 30000, maxContentLength: 2 * 1024 * 1024 });
    const buf = Buffer.from(r.data);
    if (manifest.sizeBytes && buf.length !== Number(manifest.sizeBytes)) throw new Error("size mismatch");
    if (manifest.sha256) {
      const h = crypto.createHash("sha256").update(buf).digest("hex");
      if (h.toLowerCase() !== String(manifest.sha256).toLowerCase()) throw new Error("sha256 mismatch");
    }
    const tmp = PLUGIN_FILE + ".download";
    fs.writeFileSync(tmp, buf);
    try {
      const moduleObj = { exports: {} };
      new Function("require", "module", "exports", "console", buf.toString("utf8"))(require, moduleObj, moduleObj.exports, console);
      if (!moduleObj.exports || moduleObj.exports.platform !== "网易云音乐自建" || typeof moduleObj.exports.getMediaSource !== "function") {
        throw new Error("invalid plugin");
      }
    } catch (e) {
      try { fs.unlinkSync(tmp); } catch (e2) {}
      throw e;
    }
    fs.renameSync(tmp, PLUGIN_FILE);
    maybeReloadPlugin();
    console.log("plugin updated:", plugin.platform, plugin.version);
  } catch (e) {
    console.error("plugin update check failed:", e && e.message);
  } finally {
    pluginUpdating = false;
  }
}

let session = { cookie: {}, account: null };
try {
  if (fs.existsSync(SESSION_FILE)) session = JSON.parse(fs.readFileSync(SESSION_FILE, "utf8"));
} catch (e) {}
function saveSession() {
  try { fs.writeFileSync(SESSION_FILE, JSON.stringify(session, null, 2)); } catch (e) {}
}
let cachedDeviceCode = null;
function machineGuid() {
  try {
    const out = execFileSync("reg", ["query", "HKLM\\SOFTWARE\\Microsoft\\Cryptography", "/v", "MachineGuid"], {
      encoding: "utf8",
      windowsHide: true,
      timeout: 3000,
      stdio: ["ignore", "pipe", "ignore"]
    });
    const m = out.match(/MachineGuid\s+REG_SZ\s+([0-9a-fA-F-]+)/);
    return m ? m[1] : "";
  } catch (e) {
    return "";
  }
}
function installId() {
  try {
    const id = fs.readFileSync(INSTALL_ID_FILE, "utf8").trim();
    if (id) return id;
  } catch (e) {}
  const id = crypto.randomUUID();
  try { fs.writeFileSync(INSTALL_ID_FILE, id); } catch (e) {}
  return id;
}
function deviceCode() {
  if (cachedDeviceCode) return cachedDeviceCode;
  const raw = [machineGuid() || os.hostname(), installId()].join("|");
  const hex = crypto.createHash("sha256").update(raw).digest("hex").slice(0, 24).toUpperCase();
  cachedDeviceCode = hex.match(/.{4}/g).join("-");
  return cachedDeviceCode;
}
function canonicalJson(obj) {
  const sorted = {};
  Object.keys(obj).sort().forEach(k => { sorted[k] = obj[k]; });
  return JSON.stringify(sorted);
}
function verifyLicenseObject(raw) {
  const device = deviceCode();
  const fail = reason => ({ valid: false, device, reason, license: null });
  if (!raw || typeof raw !== "object" || !raw.payload || typeof raw.sig !== "string") return fail("许可证格式错误");
  const payload = raw.payload;
  let ok = false;
  try {
    ok = crypto.verify(
      null,
      Buffer.from(canonicalJson(payload), "utf8"),
      LICENSE_PUBLIC_KEY,
      Buffer.from(raw.sig, "base64")
    );
  } catch (e) {}
  if (!ok) return fail("许可证签名无效");
  if (payload.v !== 1) return fail("许可证版本不支持");
  if (payload.device !== device) return fail("许可证绑定的设备不匹配");
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(payload.expires_at) || payload.expires_at <= now) {
    return { valid: false, device, reason: "许可证已过期", license: payload };
  }
  return { valid: true, device, reason: "ok", license: payload, expires_at: payload.expires_at };
}
function licenseStatus() {
  try {
    const raw = JSON.parse(fs.readFileSync(LICENSE_FILE, "utf8"));
    return verifyLicenseObject(raw);
  } catch (e) {
    return { valid: false, device: deviceCode(), reason: "未激活", license: null };
  }
}
function requiresLicense(p) {
  return p.startsWith("/api/netease/") ||
    p.startsWith("/api/cache/") ||
    p === "/api/search" ||
    p === "/api/search/all" ||
    p === "/api/album" ||
    p === "/api/artist" ||
    p === "/api/resolve" ||
    p === "/api/lyric" ||
    p.startsWith("/api/audio/");
}

/* ---------- online update (ModelScope) ---------- */
const UPDATE_VERSION_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
const UPDATE_SHA256_RE = /^[a-f0-9]{64}$/i;

function parseUpdateManifest(raw) {
  let value = raw;
  if (typeof value === "string") {
    try { value = JSON.parse(value); }
    catch (e) { return { ok: false, error: "更新清单不是有效 JSON" }; }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "更新清单格式错误" };
  }
  const version = String(value.version || "").trim();
  if (!UPDATE_VERSION_RE.test(version)) {
    return { ok: false, error: "更新清单版本号无效" };
  }
  const changeLog = Array.isArray(value.changeLog)
    ? value.changeLog.filter(it => typeof it === "string")
    : [];
  const download = Array.isArray(value.download)
    ? value.download.filter(it => typeof it === "string" && /^https?:\/\//i.test(it))
    : [];
  if (!download.length) {
    return { ok: false, error: "更新清单下载地址无效" };
  }
  const sha256 = String(value.sha256 || "").trim().toLowerCase();
  if (!UPDATE_SHA256_RE.test(sha256)) {
    return { ok: false, error: "更新清单 SHA-256 无效" };
  }
  const sizeBytes = Number(value.sizeBytes);
  if (!Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > 1024 * 1024 * 1024) {
    return { ok: false, error: "更新清单文件大小无效" };
  }
  return {
    ok: true,
    manifest: {
      version,
      changeLog,
      download,
      sha256,
      sizeBytes,
      publishedAt: typeof value.publishedAt === "string" ? value.publishedAt : ""
    }
  };
}

function versionParts(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:[-+](.+))?$/.exec(String(v || ""));
  return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] || ""] : null;
}
function isNewerVersion(remote, current) {
  const a = versionParts(remote);
  const b = versionParts(current);
  if (!a || !b) return String(remote) !== String(current);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  if (a[3] === b[3]) return false;
  if (!a[3]) return true;
  if (!b[3]) return false;
  return a[3] > b[3];
}

let updateState = {
  state: "idle",
  manifest: null,
  checkedAt: 0,
  bytesWritten: 0,
  totalBytes: 0,
  error: "",
  file: ""
};
let updateDownloading = false;
let updateCanceled = false;

function updateStatusPayload() {
  const m = updateState.manifest;
  return {
    currentVersion: APP_VERSION,
    state: updateState.state,
    checkedAt: updateState.checkedAt,
    bytesWritten: updateState.bytesWritten,
    totalBytes: updateState.totalBytes,
    error: updateState.error || "",
    downloaded: !!(updateState.file && fs.existsSync(updateState.file)),
    manifest: m ? {
      version: m.version,
      changeLog: m.changeLog,
      sizeBytes: m.sizeBytes,
      publishedAt: m.publishedAt
    } : null
  };
}

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(file);
    stream.on("data", chunk => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

async function checkForUpdate() {
  if (updateDownloading) return updateStatusPayload();
  updateState.state = "checking";
  updateState.error = "";
  let lastError = "检查更新失败，请稍后重试";
  for (const url of UPDATE_MANIFEST_URLS) {
    try {
      const res = await axios.get(url, {
        params: { t: Date.now() },
        headers: UPDATE_HEADERS,
        timeout: 12000,
        validateStatus: () => true
      });
      if (res.status !== 200) {
        lastError = "更新源不可用（HTTP " + res.status + "）";
        continue;
      }
      const parsed = parseUpdateManifest(res.data);
      if (!parsed.ok) {
        lastError = parsed.error;
        continue;
      }
      updateState.checkedAt = Date.now();
      if (isNewerVersion(parsed.manifest.version, APP_VERSION)) {
        updateState.state = "available";
        updateState.manifest = parsed.manifest;
        updateState.bytesWritten = 0;
        updateState.totalBytes = parsed.manifest.sizeBytes;
        updateState.file = "";
      } else {
        updateState.state = "latest";
        updateState.manifest = null;
        updateState.bytesWritten = 0;
        updateState.totalBytes = 0;
      }
      return updateStatusPayload();
    } catch (e) {
      lastError = "检查更新失败：" + (e && e.message ? e.message : "网络错误");
    }
  }
  updateState.state = "error";
  updateState.error = lastError;
  return updateStatusPayload();
}

function downloadUpdateFile(url, dest, manifest) {
  return new Promise((resolve, reject) => {
    let stream = null;
    let ws = null;
    let settled = false;
    const fail = err => {
      if (settled) return;
      settled = true;
      try { if (stream) stream.destroy(); } catch (e) {}
      try { if (ws) ws.destroy(); } catch (e) {}
      reject(err);
    };
    axios.get(url, {
      responseType: "stream",
      headers: Object.assign({}, UPDATE_HEADERS, { "Accept-Encoding": "identity" }),
      timeout: 30000,
      maxRedirects: 10,
      validateStatus: s => s >= 200 && s < 300
    }).then(res => {
      if (res.status >= 400) return fail(new Error("下载失败（HTTP " + res.status + "）"));
      if (updateCanceled) {
        try { res.data.destroy(); } catch (e) {}
        return fail(new Error("已取消下载"));
      }
      stream = res.data;
      const total = Number(res.headers["content-length"]) || manifest.sizeBytes;
      updateState.totalBytes = total;
      ws = fs.createWriteStream(dest);
      let written = 0;
      stream.on("data", chunk => {
        if (updateCanceled) {
          try { stream.destroy(); } catch (e) {}
          try { ws.destroy(); } catch (e) {}
          return fail(new Error("已取消下载"));
        }
        written += chunk.length;
        updateState.bytesWritten = written;
        if (written > manifest.sizeBytes + 1024 * 1024) {
          try { stream.destroy(); } catch (e) {}
          try { ws.destroy(); } catch (e) {}
          fail(new Error("安装包大小异常"));
        }
      });
      stream.on("error", fail);
      ws.on("error", fail);
      ws.on("finish", () => {
        if (settled) return;
        settled = true;
        resolve(written);
      });
      stream.pipe(ws);
    }).catch(fail);
  });
}

async function startUpdateDownload() {
  if (updateDownloading) return updateStatusPayload();
  const manifest = updateState.manifest;
  if (!manifest) throw new Error("请先检查更新");
  updateDownloading = true;
  updateCanceled = false;
  updateState.state = "downloading";
  updateState.error = "";
  updateState.bytesWritten = 0;
  updateState.totalBytes = manifest.sizeBytes;
  updateState.file = "";
  fs.mkdirSync(UPDATE_DIR, { recursive: true });
  const finalPath = path.join(UPDATE_DIR, "ALMusic-Setup-" + manifest.version + ".exe");
  const partPath = finalPath + ".part";
  try { fs.unlinkSync(partPath); } catch (e) {}
  let lastError = "下载失败，请检查网络后重试";
  try {
    for (const url of manifest.download) {
      if (updateCanceled) break;
      try {
        await downloadUpdateFile(url, partPath, manifest);
        if (updateCanceled) break;
        updateState.state = "verifying";
        const stat = fs.statSync(partPath);
        if (stat.size !== manifest.sizeBytes) {
          throw new Error("安装包大小校验失败（" + stat.size + " / " + manifest.sizeBytes + "）");
        }
        const digest = await sha256File(partPath);
        if (String(digest).toLowerCase() !== manifest.sha256) {
          throw new Error("安装包 SHA-256 校验失败");
        }
        try { fs.unlinkSync(finalPath); } catch (e) {}
        fs.renameSync(partPath, finalPath);
        updateState.file = finalPath;
        updateState.state = "ready";
        updateState.bytesWritten = manifest.sizeBytes;
        updateState.totalBytes = manifest.sizeBytes;
        return updateStatusPayload();
      } catch (e) {
        lastError = e && e.message ? e.message : "下载失败";
        try { fs.unlinkSync(partPath); } catch (err) {}
        if (updateCanceled) break;
      }
    }
  } finally {
    updateDownloading = false;
  }
  if (updateCanceled) {
    updateState.state = "idle";
    updateState.error = "";
    updateState.bytesWritten = 0;
    updateState.file = "";
  } else {
    updateState.state = "error";
    updateState.error = lastError;
  }
  return updateStatusPayload();
}

function cancelUpdateDownload() {
  if (updateDownloading) {
    updateCanceled = true;
    updateState.state = "idle";
    updateState.error = "";
    updateState.bytesWritten = 0;
    updateState.file = "";
  }
  return updateStatusPayload();
}

function installUpdate() {
  const manifest = updateState.manifest;
  if (!manifest) throw new Error("没有可安装的更新");
  const file = updateState.file;
  if (!file || !fs.existsSync(file)) throw new Error("安装包不存在，请重新下载");
  // 延迟 2 秒再启动安装器：先让应用完全退出，避免 exe 被占用。
  // cmd 以 detached 方式运行，父进程（本服务）随应用退出也不会中断更新。
  const quoted = file.replace(/"/g, '""');
  const command = `ping -n 3 127.0.0.1 >nul & start "" "${quoted}" /SILENT /CLOSEAPPLICATIONS /NORESTART /UPDATE=1`;
  try {
    const child = spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", command], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
      windowsVerbatimArguments: true
    });
    child.unref();
  } catch (e) {
    updateState.state = "error";
    updateState.error = "安装器启动失败：" + e.message;
    throw new Error(updateState.error);
  }
  updateState.state = "installing";
  updateState.error = "";
  return updateStatusPayload();
}

function cleanupUpdateTemp() {
  try {
    fs.mkdirSync(UPDATE_DIR, { recursive: true });
    for (const name of fs.readdirSync(UPDATE_DIR)) {
      if (name.endsWith(".part")) {
        try { fs.unlinkSync(path.join(UPDATE_DIR, name)); } catch (e) {}
      }
    }
  } catch (e) {}
}
cleanupUpdateTemp();
function readJsonBody(req, limit) {
  const max = limit || 1024 * 1024;
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", chunk => {
      data += chunk;
      if (data.length > max) {
        reject(new Error("请求体过大"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolve(JSON.parse(data || "{}")); }
      catch (e) { reject(new Error("JSON 解析失败")); }
    });
    req.on("error", reject);
  });
}
function cookieHeader() {
  return Object.entries(session.cookie || {}).map(([k, v]) => k + "=" + v).join("; ");
}
function absorbCookies(setCookie) {
  if (!setCookie) return;
  (Array.isArray(setCookie) ? setCookie : [setCookie]).forEach(raw => {
    const pair = String(raw).split(";")[0];
    const i = pair.indexOf("=");
    if (i > 0) session.cookie[pair.slice(0, i)] = pair.slice(i + 1);
  });
}
async function ncmGet(url, params, withCookie = true) {
  const headers = Object.assign({}, HEADERS);
  const cookie = cookieHeader();
  if (withCookie && cookie) headers.Cookie = cookie;
  const res = await axios.get(url, { params, headers, timeout: 20000, validateStatus: () => true });
  absorbCookies(res.headers["set-cookie"]);
  return res;
}
async function ncmPost(url, body) {
  const headers = Object.assign({}, HEADERS, { "Content-Type": "application/x-www-form-urlencoded" });
  const cookie = cookieHeader();
  if (cookie) headers.Cookie = cookie;
  const res = await axios.post(url, body, { headers, timeout: 20000, validateStatus: () => true });
  absorbCookies(res.headers["set-cookie"]);
  return res;
}
const EAPI_KEY = "e82ckenh8dichen8";
const EAPI_HOST = "https://interfacepc.music.163.com";
const EAPI_UA = "Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/3.1.29.205117";
const EAPI_DEVICE_FILE = path.join(DATA_DIR, "device-id");
let eapiDeviceId = "";
try {
  eapiDeviceId = fs.readFileSync(EAPI_DEVICE_FILE, "utf8").trim();
} catch (e) {}
if (!eapiDeviceId) {
  eapiDeviceId = crypto.randomBytes(26).toString("hex").toUpperCase();
  try { fs.writeFileSync(EAPI_DEVICE_FILE, eapiDeviceId); } catch (e) {}
}
function eapiHeader() {
  return {
    osver: "Microsoft-Windows-10-Professional-build-19045-64bit",
    deviceId: eapiDeviceId,
    os: "pc",
    appver: "3.1.17.204416",
    versioncode: "140",
    mobilename: "",
    buildver: String(Date.now()).slice(0, 10),
    resolution: "1920x1080",
    __csrf: (session.cookie && session.cookie.__csrf) || "",
    channel: "netease",
    requestId: `${Date.now()}_${String(crypto.randomInt(1000)).padStart(4, "0")}`
  };
}
function aesEcbHex(text, key) {
  const cipher = crypto.createCipheriv("aes-128-ecb", Buffer.from(key, "utf8"), null);
  return Buffer.concat([cipher.update(text, "utf8"), cipher.final()]).toString("hex").toUpperCase();
}
async function eapiPost(uri, data) {
  const header = eapiHeader();
  const text = JSON.stringify(Object.assign({}, data, { e_r: false, header }));
  const digest = crypto.createHash("md5").update(`nobody${uri}use${text}md5forencrypt`).digest("hex");
  const params = aesEcbHex(`${uri}-36cd479b6b5-${text}-36cd479b6b5-${digest}`, EAPI_KEY);
  const cookieParts = Object.entries(header).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  Object.entries(session.cookie || {}).forEach(([k, v]) => cookieParts.push(`${k}=${v}`));
  const res = await axios.post(EAPI_HOST + "/eapi/" + uri.slice(5), new URLSearchParams({ params }).toString(), {
    headers: {
      "User-Agent": EAPI_UA,
      "Content-Type": "application/x-www-form-urlencoded",
      "Cookie": cookieParts.join("; ")
    },
    timeout: 20000,
    validateStatus: () => true
  });
  absorbCookies(res.headers["set-cookie"]);
  return res;
}

const WEAPI_PRESET_KEY = "0CoJUm6Qyw8W8jud";
const WEAPI_IV = "0102030405060708";
const WEAPI_BASE62 = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const WEAPI_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDgtQn2JZ34ZC28NWYpAUd98iZ37BUrX/aKzmFbt7clFSs6sXqHauqKWqdtLkF2KexO40H1YTX8z2lSgBBOAxLsvaklV8k4cBFK9snQXE9/DDaFt6Rr7iVZMldczhC0JNgTz+SHXT6CBHuX3e9SdB1Ua44oncaTWz7OBGLbCiK45wIDAQAB
-----END PUBLIC KEY-----`;

function aes128Cbc(text, key) {
  const cipher = crypto.createCipheriv("aes-128-cbc", Buffer.from(key, "utf8"), Buffer.from(WEAPI_IV, "utf8"));
  return Buffer.concat([cipher.update(text, "utf8"), cipher.final()]).toString("base64");
}
function weapiEncrypt(payload) {
  const text = JSON.stringify(payload);
  let secretKey = "";
  for (let i = 0; i < 16; i++) secretKey += WEAPI_BASE62.charAt(Math.floor(Math.random() * WEAPI_BASE62.length));
  const params = aes128Cbc(aes128Cbc(text, WEAPI_PRESET_KEY), secretKey);
  const reversed = Buffer.from(secretKey.split("").reverse().join(""), "utf8");
  const padded = Buffer.concat([Buffer.alloc(128 - reversed.length), reversed]);
  const encSecKey = crypto.publicEncrypt(
    { key: WEAPI_PUBLIC_KEY, padding: crypto.constants.RSA_NO_PADDING },
    padded
  ).toString("hex");
  return { params, encSecKey };
}
async function ncmWeapi(path, payload) {
  const cookie = cookieHeader();
  const csrf = (cookie.match(/_csrf=([^;]+)/) || [])[1] || "";
  const body = weapiEncrypt(Object.assign({}, payload, { csrf_token: csrf }));
  const headers = Object.assign({}, HEADERS, { "Content-Type": "application/x-www-form-urlencoded" });
  if (cookie) headers.Cookie = cookie;
  const res = await axios.post(OFFICIAL + path, new URLSearchParams(body).toString(), {
    headers,
    timeout: 20000,
    validateStatus: () => true
  });
  absorbCookies(res.headers["set-cookie"]);
  return res;
}

const qrFlow = new Map();
const qrVerifyCache = new Map();
async function qrVerificationFor(key, body) {
  const cached = qrVerifyCache.get(key);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached;
  const data = body && body.data;
  if (!data) return null;
  let params = data.params;
  if (typeof params === "string") {
    try { params = JSON.parse(params); } catch (e) { params = null; }
  }
  if (!params || typeof params !== "object") return null;
  const vid = data.verifyId, type = data.verifyType, token = data.verifyToken;
  const evid = params.event_id, sign = params.sign;
  if (vid == null || type == null || !token || !evid || !sign) return null;
  const paramsJson = JSON.stringify({ event_id: evid, sign });
  try {
    const r = await ncmWeapi("/weapi/frontrisk/verify/getqrcode", {
      verifyConfigId: String(vid),
      verifyType: String(type),
      token: String(token),
      params: paramsJson,
      size: 150
    });
    const qrCode = r.data && r.data.data && r.data.data.qrCode;
    if (!qrCode) {
      console.log("netease verify qrcode failed:", JSON.stringify({ code: r.data && r.data.code, message: r.data && r.data.message }));
      return null;
    }
    const url = "https://st.music.163.com/encrypt-pages?qrCode=" + encodeURIComponent(qrCode) +
      "&verifyToken=" + encodeURIComponent(token) +
      "&verifyId=" + encodeURIComponent(String(vid)) +
      "&verifyType=" + encodeURIComponent(String(type)) +
      "&params=" + encodeURIComponent(paramsJson);
    const qr = await QRCode.toDataURL(url, { margin: 1, width: 280, color: { dark: "#191309", light: "#FCF7EB" } });
    const out = { qr, url, at: Date.now() };
    qrVerifyCache.set(key, out);
    if (qrVerifyCache.size > 20) {
      const oldest = [...qrVerifyCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) qrVerifyCache.delete(oldest[0]);
    }
    console.log("netease verify qrcode ready");
    return out;
  } catch (e) {
    console.log("netease verify qrcode error:", e.message);
    return null;
  }
}

async function fetchAccount() {
  const acc = await ncmGet(OFFICIAL + "/api/nuser/account/get", {});
  const data = acc.data || {};
  const profile = data.profile || {};
  const account = data.account || {};
  const previous = session.account || {};
  session.account = {
    uid: String(account.id || profile.userId || previous.uid || ""),
    nickname: profile.nickname || previous.nickname || "网易云用户",
    avatar: profile.avatarUrl || previous.avatar || ""
  };
  saveSession();
  return session.account;
}

function localDateKey() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
let dailyCache = { key: "", at: 0, items: [] };
const DAILY_TTL = 10 * 60 * 1000;

function songToItem(song) {
  const album = song.al || song.album || {};
  const artists = song.ar || song.artists || [];
  return {
    id: String(song.id),
    title: song.name || "未知歌曲",
    artist: artists.map(a => a && a.name).filter(Boolean).join("/") || "未知歌手",
    artistId: String((artists[0] && artists[0].id) || ""),
    album: album.name || "",
    albumId: String(album.id || ""),
    artwork: album.picUrl || "",
    duration: Math.floor(Number(song.dt || song.duration || 0) / 1000),
    platform: plugin.platform
  };
}
function artistToItem(artist) {
  return {
    id: String(artist.id),
    name: artist.name || "未知艺人",
    avatar: artist.picUrl || artist.img1v1Url || "",
    alias: (artist.alias || []).filter(Boolean).join(" / "),
    trans: artist.trans || "",
    description: artist.briefDesc || artist.description || "",
    albumSize: Number(artist.albumSize || 0),
    musicSize: Number(artist.musicSize || 0),
    fans: Number(artist.fansSize || 0),
    platform: plugin.platform
  };
}
// 返回网易云原始 song 对象（name/ar/al/dt），由调用方统一走 songToItem 转换一次。
// 注意不要在循环里转换：/api/netease/playlist 会对拼好的 songs 再 map 一次，
// 双重转换会丢掉 name/ar，导致补全的曲目全部显示“未知歌曲/未知歌手”。
async function fetchSongsByIds(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const body = "c=" + encodeURIComponent(JSON.stringify(chunk.map(id => ({ id }))));
    const res = await ncmPost(OFFICIAL + "/api/v3/song/detail", body);
    ((res.data && res.data.songs) || []).forEach(s => out.push(s));
  }
  return out;
}

const streamTokens = new Map();
const resolveCache = new Map();
const CACHE_DIR = path.join(DATA_DIR, "audio-cache");
const CACHE_INDEX = path.join(CACHE_DIR, "cache.json");
const CACHE_CONFIG = path.join(DATA_DIR, "cache-config.json");
const CACHE_MIN = 128 * 1024 * 1024;
const CACHE_MAX = 8192 * 1024 * 1024;
let CACHE_LIMIT = 512 * 1024 * 1024;
try {
  const cfg = JSON.parse(fs.readFileSync(CACHE_CONFIG, "utf8"));
  const n = Number(cfg.limitBytes);
  if (Number.isFinite(n) && n >= CACHE_MIN && n <= CACHE_MAX) CACHE_LIMIT = Math.round(n);
} catch (e) {}
function saveCacheConfig() {
  try { fs.writeFileSync(CACHE_CONFIG, JSON.stringify({ limitBytes: CACHE_LIMIT })); } catch (e) {}
}
fs.mkdirSync(CACHE_DIR, { recursive: true });
let cacheIndex = {};
try { cacheIndex = JSON.parse(fs.readFileSync(CACHE_INDEX, "utf8")); } catch (e) {}
function saveCacheIndex() { try { fs.writeFileSync(CACHE_INDEX, JSON.stringify(cacheIndex)); } catch (e) {} }
function cacheStats() {
  const items = Object.values(cacheIndex);
  return { count: items.length, bytes: items.reduce((s, x) => s + (x.size || 0), 0), limit: CACHE_LIMIT, min: CACHE_MIN, max: CACHE_MAX };
}
function pruneCache() {
  const entries = Object.entries(cacheIndex).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  let total = entries.reduce((s, [, x]) => s + (x.size || 0), 0);
  while (total > CACHE_LIMIT && entries.length) {
    const [key, meta] = entries.shift();
    try { fs.unlinkSync(path.join(CACHE_DIR, meta.file)); } catch (e) {}
    total -= meta.size || 0;
    delete cacheIndex[key];
  }
  saveCacheIndex();
}
pruneCache();
async function cacheTrack(key, url, headers, quality) {
  if (cacheIndex[key]) return;
  const file = crypto.createHash("sha1").update(key).digest("hex") + ".audio";
  const tmp = path.join(CACHE_DIR, file + ".part");
  try {
    const res = await axios.get(url, { responseType: "stream", headers, timeout: 0, maxRedirects: 5, validateStatus: s => s >= 200 && s < 300 });
    let size = 0;
    res.data.on("data", c => { size += c.length; });
    const ws = fs.createWriteStream(tmp);
    await new Promise((resolve, reject) => {
      res.data.pipe(ws);
      ws.on("finish", resolve);
      ws.on("error", reject);
      res.data.on("error", reject);
    });
    fs.renameSync(tmp, path.join(CACHE_DIR, file));
    cacheIndex[key] = { file, size, type: res.headers["content-type"] || "audio/mpeg", quality, at: Date.now() };
    saveCacheIndex();
    pruneCache();
  } catch (e) { try { fs.unlinkSync(tmp); } catch (_) {} }
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of streamTokens) if (now - v.at > 2 * 60 * 60 * 1000) streamTokens.delete(k);
  for (const [k, v] of resolveCache) if (now - v.at > 5 * 60 * 1000) resolveCache.delete(k);
}, 60 * 1000).unref();

function cors(res) {
  if (res.__alOrigin) {
    res.setHeader("Access-Control-Allow-Origin", res.__alOrigin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-AL-Client");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Max-Age", "600");
}
function hasClientHeader(req) {
  return String((req && req.headers && req.headers["x-al-client"]) || "") === "1";
}
function requirePost(req, res) {
  if (req.method !== "POST") { json(res, 405, { error: "POST required" }); return false; }
  if (!hasClientHeader(req)) { json(res, 403, { error: "client header required" }); return false; }
  return true;
}
function json(res, status, obj) {
  cors(res);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

async function resolveStream(item, requested) {
  const key = item.id + ":" + (requested || "auto");
  const cached = resolveCache.get(key);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached;
  const hit = cacheIndex[key];
  if (hit && fs.existsSync(path.join(CACHE_DIR, hit.file))) {
    const token = crypto.randomBytes(12).toString("hex");
    streamTokens.set(token, { file: path.join(CACHE_DIR, hit.file), type: hit.type, at: Date.now() });
    const result = { token, quality: hit.quality, at: Date.now(), fromCache: true };
    resolveCache.set(key, result);
    return result;
  }
  maybeReloadPlugin();
  const ORDER = ["master", "super", "high", "standard"];
  const qi = ORDER.indexOf(requested);
  const order = qi >= 0 ? ORDER.slice(qi) : ORDER;
  const errors = [];
  for (const q of order) {
    try {
      const src = await plugin.getMediaSource(item, q);
      if (src && src.url) {
        const token = crypto.randomBytes(12).toString("hex");
        streamTokens.set(token, { url: src.url, headers: src.headers || {}, at: Date.now() });
        const actualQ = ORDER.includes(src.quality) ? src.quality : q;
        const result = { token, quality: actualQ, at: Date.now() };
        resolveCache.set(key, result);
        cacheTrack(key, src.url, src.headers || {}, actualQ).catch(() => {});
        return result;
      }
    } catch (e) { errors.push(q + ": " + (e && e.message)); }
  }
  const err = new Error("取链失败");
  err.detail = errors;
  throw err;
}

function serveCachedFile(req, res, entry) {
  const file = entry.file;
  let stat;
  try { stat = fs.statSync(file); } catch (e) { return json(res, 404, { error: "cache file missing" }); }
  const size = stat.size;
  let start = 0, end = size - 1, status = 200;
  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    if (m) {
      if (m[1]) start = Number(m[1]);
      if (m[2]) end = Number(m[2]);
      if (!m[1] && m[2]) { start = Math.max(0, size - Number(m[2])); end = size - 1; }
      status = 206;
    }
  }
  if (start > end || start >= size) {
    cors(res);
    res.setHeader("Content-Range", "bytes */" + size);
    res.writeHead(416);
    res.end();
    return;
  }
  cors(res);
  res.setHeader("Content-Type", entry.type || "audio/mpeg");
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Length", end - start + 1);
  if (status === 206) res.setHeader("Content-Range", "bytes " + start + "-" + end + "/" + size);
  res.writeHead(status);
  fs.createReadStream(file, { start, end }).pipe(res);
}
async function proxyAudio(req, res, token) {
  const entry = streamTokens.get(token);
  if (!entry) return json(res, 404, { error: "stream token expired" });
  if (entry.file) return serveCachedFile(req, res, entry);
  const headers = Object.assign({}, entry.headers);
  if (req.headers.range) headers.Range = req.headers.range;
  try {
    const upstream = await axios.get(entry.url, {
      responseType: "stream",
      headers,
      timeout: 0,
      maxRedirects: 5,
      validateStatus: () => true
    });
    ["content-type", "content-length", "content-range", "accept-ranges"].forEach(h => {
      if (upstream.headers[h]) res.setHeader(h, upstream.headers[h]);
    });
    cors(res);
    res.setHeader("Cache-Control", "no-store");
    res.writeHead(upstream.status);
    upstream.data.pipe(res);
    upstream.data.on("error", () => { try { res.destroy(); } catch (e) {} });
  } catch (e) {
    json(res, 502, { error: "audio proxy failed: " + e.message });
  }
}

async function handle(req, res) {
  maybeReloadPlugin();
  const url = new URL(req.url, "http://" + HOST);
  const p = url.pathname;
  const origin = String((req.headers && req.headers.origin) || "");
  if (origin && !ALLOWED_ORIGIN_RE.test(origin)) {
    res.__alOrigin = "";
    return json(res, 403, { error: "origin not allowed" });
  }
  res.__alOrigin = origin;
  if (req.method === "OPTIONS") { cors(res); res.writeHead(204); res.end(); return; }

  if (p === "/api/health") return json(res, 200, { ok: true, plugin: plugin.platform, version: plugin.version, loggedIn: !!session.account });

  // Cover art proxy for canvas color extraction (album-tinted ambient light).
  if (p === "/api/cover") {
    const target = url.searchParams.get("url") || "";
    let u = null;
    try { u = new URL(target); } catch (e) {}
    if (!u || !/^https?:$/.test(u.protocol) || !/(^|\.)126\.net$/i.test(u.hostname)) {
      return json(res, 400, { error: "unsupported cover url" });
    }
    // Only serve small thumbnails; never proxy original multi-MB artwork.
    if (!u.searchParams.has("param")) u.searchParams.set("param", "96y96");
    const key = u.href;
    try {
      let entry = coverCache.get(key);
      if (!entry) {
        const r = await axios.get(key, { responseType: "arraybuffer", timeout: 8000, headers: HEADERS, maxRedirects: 4, validateStatus: () => true, maxContentLength: COVER_MAX_ITEM_BYTES + 1, maxBodyLength: COVER_MAX_ITEM_BYTES + 1 });
        if (r.status !== 200) return json(res, 502, { error: "cover fetch failed: " + r.status });
        const type = String(r.headers["content-type"] || "image/jpeg").split(";")[0].trim().toLowerCase();
        if (!type.startsWith("image/")) return json(res, 502, { error: "cover not an image" });
        const body = Buffer.from(r.data);
        if (body.length > COVER_MAX_ITEM_BYTES) return json(res, 502, { error: "cover too large" });
        entry = { type, body };
        coverCache.set(key, entry);
        coverCacheBytes += body.length;
        while (coverCache.size > COVER_CACHE_MAX || coverCacheBytes > COVER_CACHE_MAX_BYTES) {
          const k = coverCache.keys().next().value;
          if (k === undefined) break;
          const v = coverCache.get(k);
          coverCache.delete(k);
          coverCacheBytes -= (v && v.body ? v.body.length : 0);
        }
      }
      cors(res);
      res.setHeader("Content-Type", entry.type);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.writeHead(200);
      res.end(entry.body);
      return;
    } catch (e) {
      return json(res, 502, { error: "cover fetch failed" });
    }
  }

  if (p === "/api/update/status") {
    return json(res, 200, updateStatusPayload());
  }
  if (p === "/api/update/check") {
    return json(res, 200, await checkForUpdate());
  }
  if (p === "/api/update/download") {
    if (!requirePost(req, res)) return;
    if (updateDownloading) return json(res, 202, updateStatusPayload());
    startUpdateDownload().catch(e => {
      updateDownloading = false;
      updateState.state = "error";
      updateState.error = (e && e.message) || "下载失败";
    });
    return json(res, 202, updateStatusPayload());
  }
  if (p === "/api/update/cancel") {
    if (!requirePost(req, res)) return;
    return json(res, 200, cancelUpdateDownload());
  }
  if (p === "/api/update/install") {
    if (!requirePost(req, res)) return;
    try {
      return json(res, 200, await installUpdate());
    } catch (e) {
      return json(res, 500, { ...updateStatusPayload(), error: e.message });
    }
  }

  if (p === "/api/license/status") {
    return json(res, 200, licenseStatus());
  }

  if (p === "/api/license/activate") {
    if (!requirePost(req, res)) return;
    try {
      const body = await readJsonBody(req);
      const raw = typeof body.license === "string" ? JSON.parse(body.license) : body.license;
      const license = raw || (body.payload && body.sig ? body : null);
      const check = verifyLicenseObject(license);
      if (!check.valid) return json(res, 400, { error: check.reason, device: deviceCode() });
      fs.writeFileSync(LICENSE_FILE, JSON.stringify(license, null, 2));
      console.log("license activated:", check.license && check.license.license_id);
      return json(res, 200, licenseStatus());
    } catch (e) {
      return json(res, 400, { error: "许可证解析失败：" + e.message });
    }
  }

  if (requiresLicense(p) && !licenseStatus().valid) {
    return json(res, 403, { error: "需要激活 AL Music", code: "license_required", device: deviceCode() });
  }

  if (p === "/api/search") {
    const q = url.searchParams.get("q") || "";
    if (!q.trim()) return json(res, 200, { items: [] });
    const result = await plugin.search(q, 1, "music");
    return json(res, 200, { items: result.data || [] });
  }

  if (p === "/api/search/all") {
    const q = (url.searchParams.get("q") || "").trim();
    if (!q) return json(res, 200, { items: [], albums: [], artists: [], page: 1, ends: { songs: true, albums: true, artists: true } });
    const page = Math.max(1, Math.floor(Number(url.searchParams.get("page")) || 1));
    const [songs, albums, artists] = await Promise.allSettled([
      plugin.search(q, page, "music"),
      plugin.search(q, page, "album"),
      plugin.search(q, page, "artist")
    ]);
    const pick = r => r.status === "fulfilled" ? (r.value.data || []) : [];
    const ended = r => r.status === "fulfilled" ? !!r.value.isEnd : true;
    return json(res, 200, {
      page,
      items: pick(songs),
      albums: pick(albums),
      artists: pick(artists),
      ends: { songs: ended(songs), albums: ended(albums), artists: ended(artists) }
    });
  }

  if (p === "/api/album") {
    const id = url.searchParams.get("id");
    if (!id) return json(res, 400, { error: "id required" });
    try {
      const d = await plugin.getAlbumInfo({ id }, 1);
      return json(res, 200, { album: d.albumItem, items: d.musicList || [], isEnd: !!d.isEnd });
    } catch (e) {
      return json(res, 502, { error: e.message || "专辑读取失败" });
    }
  }

  if (p === "/api/artist") {
    const id = url.searchParams.get("id");
    if (!id) return json(res, 400, { error: "id required" });
    const [infoRes, albumRes, songRes] = await Promise.allSettled([
      ncmGet(OFFICIAL + "/api/v1/artist/" + encodeURIComponent(id)),
      plugin.getArtistWorks({ id }, 1, "album"),
      plugin.getArtistWorks({ id }, 1, "music")
    ]);
    let artist = null;
    let songs = [];
    if (infoRes.status === "fulfilled") {
      const data = infoRes.value.data || {};
      if (data.artist) artist = artistToItem(data.artist);
      songs = (data.hotSongs || []).map(songToItem);
    }
    if (!songs.length && songRes.status === "fulfilled") {
      songs = (songRes.value.data || []);
    }
    const albums = albumRes.status === "fulfilled" ? (albumRes.value.data || []) : [];
    if (!artist) {
      artist = {
        id: String(id),
        name: (albums[0] && albums[0].artist) || "未知艺人",
        avatar: (albums[0] && albums[0].artwork) || "",
        alias: "",
        trans: "",
        description: "",
        albumSize: albums.length,
        musicSize: songs.length,
        fans: 0,
        platform: plugin.platform
      };
    }
    return json(res, 200, {
      artist,
      songs: songs.slice(0, 50),
      albums: albums.slice(0, 30),
      albumsMore: albumRes.status === "fulfilled" ? !albumRes.value.isEnd : false,
      songsMore: songs.length >= 50
    });
  }

  if (p === "/api/netease/charts") {
    const order = ["热歌榜", "新歌榜", "飙升榜", "原创榜"];
    try {
      const r = await ncmGet(OFFICIAL + "/api/toplist", {});
      const list = ((r.data && r.data.list) || [])
        .filter(x => order.includes(x.name))
        .map(x => ({
          id: String(x.id),
          name: x.name,
          cover: x.coverImgUrl || "",
          trackCount: Number(x.trackCount || 0),
          updateFrequency: x.updateFrequency || "",
          updateTime: Number(x.updateTime || 0)
        }))
        .sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
      if (list.length) return json(res, 200, { charts: list });
    } catch (e) {
      console.log("charts fetch failed:", e.message);
    }
    return json(res, 200, {
      charts: [
        { id: "3778678", name: "热歌榜" },
        { id: "3779629", name: "新歌榜" },
        { id: "19723756", name: "飙升榜" },
        { id: "2884035", name: "原创榜" }
      ]
    });
  }

  if (p === "/api/lyric") {
    const id = url.searchParams.get("id");
    if (!id) return json(res, 400, { error: "id required" });
    if (typeof plugin.getLyric !== "function") return json(res, 501, { error: "lyric not supported" });
    try {
      const l = await plugin.getLyric({ id });
      return json(res, 200, { lrc: l.rawLrc || "", translation: l.translation || "" });
    } catch (e) {
      return json(res, 502, { error: e.message || "lyric failed" });
    }
  }

  if (p === "/api/resolve") {
    const id = url.searchParams.get("id");
    if (!id) return json(res, 400, { error: "id required" });
    const item = {
      id,
      platform: plugin.platform,
      title: url.searchParams.get("title") || "",
      artist: url.searchParams.get("artist") || "",
      album: url.searchParams.get("album") || "",
      duration: Number(url.searchParams.get("duration")) || 0,
      artwork: url.searchParams.get("artwork") || ""
    };
    try {
      return json(res, 200, await resolveStream(item, url.searchParams.get("quality") || "auto"));
    } catch (e) {
      return json(res, 502, { error: e.message, detail: e.detail || [] });
    }
  }

  if (p === "/api/cache/limit") {
    if (req.method === "POST") {
      if (!requirePost(req, res)) return;
      const mb = Number(url.searchParams.get("mb"));
      if (!Number.isFinite(mb) || mb < 128 || mb > 8192) {
        return json(res, 400, { error: "缓存上限需在 128–8192 MB 之间" });
      }
      CACHE_LIMIT = Math.round(mb) * 1024 * 1024;
      saveCacheConfig();
      pruneCache();
      return json(res, 200, { ok: true, ...cacheStats() });
    }
    return json(res, 200, cacheStats());
  }

  if (p === "/api/cache/stats") {
    return json(res, 200, cacheStats());
  }
  if (p === "/api/cache/clear") {
    if (!requirePost(req, res)) return;
    Object.values(cacheIndex).forEach(meta => { try { fs.unlinkSync(path.join(CACHE_DIR, meta.file)); } catch (e) {} });
    cacheIndex = {};
    saveCacheIndex();
    return json(res, 200, { ok: true, ...cacheStats() });
  }

  if (p.startsWith("/api/audio/")) {
    return proxyAudio(req, res, p.slice("/api/audio/".length));
  }

  if (p === "/api/netease/qr/new") {
    let key = "";
    let flow = "eapi";
    let last = null;
    try {
      const r = await eapiPost("/api/login/qrcode/unikey", { type: 3 });
      last = r.data;
      if (r.data && r.data.code === 200 && r.data.unikey) key = r.data.unikey;
      else throw new Error((r.data && (r.data.message || r.data.msg)) || "eapi unikey failed");
    } catch (e) {
      console.log("eapi qr unikey failed, fallback to web:", e.message);
      try {
        const r = await ncmGet(OFFICIAL + "/api/login/qrcode/unikey", { type: 1 });
        last = r.data;
        if (r.data && r.data.code === 200 && r.data.unikey) {
          key = r.data.unikey;
          flow = "weapi";
        }
      } catch (e2) {
        last = { error: e2.message };
      }
    }
    if (!key) return json(res, 502, { error: "无法创建登录二维码", raw: last });
    qrFlow.set(key, flow);
    const content = OFFICIAL + "/login?codekey=" + key;
    const qr = await QRCode.toDataURL(content, { margin: 1, width: 280, color: { dark: "#191309", light: "#FCF7EB" } });
    console.log("netease qrcode created via", flow);
    return json(res, 200, { key, qr, url: content, flow });
  }

  if (p === "/api/netease/qr/poll") {
    const key = url.searchParams.get("key");
    if (!key) return json(res, 400, { error: "key required" });
    try {
      const flow = qrFlow.get(key) || "eapi";
      const r = flow === "eapi"
        ? await eapiPost("/api/login/qrcode/client/login", { key, type: 3 })
        : await ncmGet(OFFICIAL + "/api/login/qrcode/client/login", { key, type: 1 });
      const code = r.data && r.data.code;
      if (code === 803) {
        qrFlow.delete(key);
        qrVerifyCache.delete(key);
        try {
          await fetchAccount();
        } catch (e) {
          if (!session.account) session.account = { uid: "", nickname: "网易云用户", avatar: "" };
          saveSession();
          console.log("qrcode login account fetch failed:", e.message);
        }
        console.log("netease qrcode login ok:", JSON.stringify(session.account));
      } else if (code === 8821) {
        const verify = await qrVerificationFor(key, r.data);
        console.log("netease qrcode risk 8821:", verify ? "verification qr ready" : JSON.stringify({
          message: r.data && r.data.message,
          dataKeys: r.data && r.data.data ? Object.keys(r.data.data) : []
        }));
        return json(res, 200, {
          code,
          message: (r.data && r.data.message) || "需要行为验证码验证",
          verify: verify ? { qr: verify.qr, url: verify.url } : null,
          account: session.account
        });
      } else if (code === 800) {
        qrFlow.delete(key);
        qrVerifyCache.delete(key);
        console.log("netease qrcode poll code:", code);
      } else if (code !== 801) {
        console.log("netease qrcode poll code:", code);
      }
      return json(res, 200, { code, account: session.account });
    } catch (e) {
      console.log("netease qrcode poll error:", e.message);
      return json(res, 502, { error: "二维码状态查询失败：" + e.message });
    }
  }

  if (p === "/api/netease/cookie") {
    if (req.method !== "POST") return json(res, 405, { error: "POST required" });
    try {
      const body = await readJsonBody(req);
      const raw = String(body.cookie || "").trim()
        .replace(/^cookie\s*:\s*/i, "")
        .replace(/^["']|["']$/g, "")
        .trim();
      if (!raw) return json(res, 400, { error: "请粘贴 Cookie" });
      const previous = {
        cookie: Object.assign({}, session.cookie),
        account: session.account ? Object.assign({}, session.account) : null
      };
      let count = 0;
      raw.split(/[;\n\r]+/).forEach(pair => {
        const s = pair.trim();
        const i = s.indexOf("=");
        if (i <= 0) return;
        const k = s.slice(0, i).trim();
        const v = s.slice(i + 1).trim();
        if (k) { session.cookie[k] = v; count++; }
      });
      if (!count) return json(res, 400, { error: "Cookie 格式无法识别" });
      if (!session.cookie.MUSIC_U && !session.cookie.MUSIC_A) {
        session = previous;
        saveSession();
        return json(res, 400, { error: "Cookie 里没有 MUSIC_U，请确认复制的是已登录网页版的 Cookie" });
      }
      session.account = null;
      try {
        const acc = await fetchAccount();
        if (!acc || !acc.uid) throw new Error("Cookie 无效或已过期");
        saveSession();
        console.log("netease cookie login ok:", JSON.stringify(acc));
        return json(res, 200, { ok: true, account: acc });
      } catch (e) {
        session = previous;
        saveSession();
        return json(res, 400, { error: "Cookie 登录失败：" + (e.message || "无法读取账号") });
      }
    } catch (e) {
      return json(res, 400, { error: e.message || "Cookie 解析失败" });
    }
  }

  if (p === "/api/netease/me") {
    if (session.account && session.account.uid) {
      try {
        const r = await ncmGet(OFFICIAL + "/api/nuser/account/get", {});
        const data = r.data || {};
        if (!data.account && !data.profile) {
          session.account = null;
          saveSession();
          return json(res, 200, { account: null, expired: true });
        }
      } catch (e) {}
    } else if (session.account && !session.account.uid) {
      try { await fetchAccount(); } catch (e) {}
    }
    return json(res, 200, { account: session.account });
  }

  if (p === "/api/netease/daily") {
    if (!session.account || !session.account.uid) {
      try { await fetchAccount(); } catch (e) {}
    }
    if (!session.account || !session.account.uid) {
      return json(res, 401, { error: "未登录或账号信息读取失败", code: "netease_login_required" });
    }
    const today = localDateKey();
    const key = today + ":" + session.account.uid;
    if (dailyCache.key === key && Date.now() - dailyCache.at < DAILY_TTL) {
      return json(res, 200, { items: dailyCache.items, date: today, cached: true, stale: false });
    }
    try {
      const r = await ncmWeapi("/weapi/v3/discovery/recommend/songs", {
        limit: 30, offset: 0, total: true, n: 1000
      });
      const data = r.data || {};
      if (data.code === 301 || data.code === 302) {
        return json(res, 401, { error: "登录已失效，请重新登录", code: "netease_login_required" });
      }
      const songs = data.data && Array.isArray(data.data.dailySongs) ? data.data.dailySongs : null;
      if (data.code !== 200 || !songs) {
        const message = data.message || data.msg || "每日推荐读取失败";
        throw new Error(message + (data.code ? "（" + data.code + "）" : ""));
      }
      const items = songs.map(songToItem);
      dailyCache = { key, at: Date.now(), items };
      console.log("netease daily:", items.length, "tracks for", today);
      return json(res, 200, { items, date: today, cached: false, stale: false });
    } catch (e) {
      if (dailyCache.key === key && dailyCache.items.length) {
        return json(res, 200, { items: dailyCache.items, date: today, cached: true, stale: true });
      }
      console.log("netease daily failed:", e.message);
      return json(res, 502, { error: "每日推荐读取失败：" + e.message });
    }
  }

  if (p === "/api/netease/logout") {
    if (!requirePost(req, res)) return;
    session = { cookie: {}, account: null };
    saveSession();
    return json(res, 200, { ok: true });
  }

  if (p === "/api/netease/playlists") {
    if (!session.account || !session.account.uid) {
      try { await fetchAccount(); } catch (e) {}
    }
    if (!session.account || !session.account.uid) return json(res, 401, { error: "未登录或账号信息读取失败", code: "netease_login_required" });
    const r = await ncmGet(OFFICIAL + "/api/user/playlist", { uid: session.account.uid, limit: 1000, offset: 0 });
    const list = ((r.data && r.data.playlist) || []).map(x => ({
      id: String(x.id),
      name: x.name,
      cover: x.coverImgUrl || "",
      trackCount: Number(x.trackCount || 0),
      specialType: x.specialType || 0
    }));
    return json(res, 200, { playlists: list });
  }

  if (p === "/api/netease/playlist") {
    const id = url.searchParams.get("id");
    if (!id) return json(res, 400, { error: "id required" });
    const r = await ncmGet(OFFICIAL + "/api/v6/playlist/detail", { id, n: 1000 });
    const pl = r.data && r.data.playlist;
    if (!pl) return json(res, 404, { error: "歌单不可见或不存在" });
    let songs = pl.tracks || [];
    const trackIds = (pl.trackIds || []).map(t => t.id);
    if (trackIds.length && songs.length < trackIds.length) {
      const have = new Set(songs.map(s => s.id));
      const missing = trackIds.filter(i => !have.has(i));
      try { songs = songs.concat(await fetchSongsByIds(missing)); } catch (e) {}
    }
    return json(res, 200, { id: String(pl.id), name: pl.name, cover: pl.coverImgUrl || "", items: songs.map(songToItem) });
  }

  return json(res, 404, { error: "not found" });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(e => {
    console.error("[server]", e && e.message);
    json(res, 500, { error: (e && e.message) || "internal error" });
  });
});
server.listen(PORT, HOST, () => {
  console.log("AL Music source server listening on http://" + HOST + ":" + PORT);
  console.log("plugin:", plugin.platform, plugin.version, "| logged in:", !!session.account);
  // 启动后静默检查一次插件更新，之后每 6 小时一次（失败不打扰）
  setTimeout(() => { checkPluginUpdate().catch(() => {}); }, 4000);
  setInterval(() => { checkPluginUpdate().catch(() => {}); }, 6 * 60 * 60 * 1000).unref();
});