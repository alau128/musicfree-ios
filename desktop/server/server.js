const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");
const { execFileSync } = require("child_process");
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

fs.mkdirSync(DATA_DIR, { recursive: true });

function loadPlugin() {
  const code = fs.readFileSync(PLUGIN_FILE, "utf8");
  const moduleObj = { exports: {} };
  new Function("require", "module", "exports", "console", code)(require, moduleObj, moduleObj.exports, console);
  return moduleObj.exports;
}
const plugin = loadPlugin();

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
    p === "/api/search" ||
    p === "/api/resolve" ||
    p === "/api/lyric" ||
    p.startsWith("/api/audio/");
}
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

function songToItem(song) {
  const album = song.al || song.album || {};
  const artists = song.ar || song.artists || [];
  return {
    id: String(song.id),
    title: song.name || "未知歌曲",
    artist: artists.map(a => a && a.name).filter(Boolean).join("/") || "未知歌手",
    album: album.name || "",
    artwork: album.picUrl || "",
    duration: Math.floor(Number(song.dt || song.duration || 0) / 1000),
    platform: plugin.platform
  };
}
async function fetchSongsByIds(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const body = "c=" + encodeURIComponent(JSON.stringify(chunk.map(id => ({ id }))));
    const res = await ncmPost(OFFICIAL + "/api/v3/song/detail", body);
    ((res.data && res.data.songs) || []).forEach(s => out.push(songToItem(s)));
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
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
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
        const result = { token, quality: q, at: Date.now() };
        resolveCache.set(key, result);
        cacheTrack(key, src.url, src.headers || {}, q).catch(() => {});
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
    res.writeHead(416, { "Content-Range": "bytes */" + size, "Access-Control-Allow-Origin": "*" });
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
  const url = new URL(req.url, "http://" + HOST);
  const p = url.pathname;
  if (req.method === "OPTIONS") { cors(res); res.writeHead(204); res.end(); return; }

  if (p === "/api/health") return json(res, 200, { ok: true, plugin: plugin.platform, version: plugin.version, loggedIn: !!session.account });

  if (p === "/api/license/status") {
    return json(res, 200, licenseStatus());
  }

  if (p === "/api/license/activate") {
    if (req.method !== "POST") return json(res, 405, { error: "POST required" });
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
    return json(res, 403, { error: "需要激活 AL Records", code: "license_required", device: deviceCode() });
  }

  if (p === "/api/search") {
    const q = url.searchParams.get("q") || "";
    if (!q.trim()) return json(res, 200, { items: [] });
    const result = await plugin.search(q, 1, "music");
    return json(res, 200, { items: result.data || [] });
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
    Object.values(cacheIndex).forEach(meta => { try { fs.unlinkSync(path.join(CACHE_DIR, meta.file)); } catch (e) {} });
    cacheIndex = {};
    saveCacheIndex();
    return json(res, 200, { ok: true, ...cacheStats() });
  }

  if (p.startsWith("/api/audio/")) {
    return proxyAudio(req, res, p.slice("/api/audio/".length));
  }

  if (p === "/api/netease/qr/new") {
    const r = await ncmGet(OFFICIAL + "/api/login/qrcode/unikey", { type: 1 });
    if (!r.data || r.data.code !== 200 || !r.data.unikey) return json(res, 502, { error: "无法创建登录二维码", raw: r.data });
    const key = r.data.unikey;
    const content = OFFICIAL + "/login?codekey=" + key;
    const qr = await QRCode.toDataURL(content, { margin: 1, width: 280, color: { dark: "#191309", light: "#FCF7EB" } });
    return json(res, 200, { key, qr, url: content });
  }

  if (p === "/api/netease/qr/poll") {
    const key = url.searchParams.get("key");
    if (!key) return json(res, 400, { error: "key required" });
    try {
      const r = await ncmGet(OFFICIAL + "/api/login/qrcode/client/login", { key, type: 1 });
      const code = r.data && r.data.code;
      if (code === 803) {
        try {
          await fetchAccount();
        } catch (e) {
          if (!session.account) session.account = { uid: "", nickname: "网易云用户", avatar: "" };
          saveSession();
          console.log("qrcode login account fetch failed:", e.message);
        }
        console.log("netease qrcode login ok:", JSON.stringify(session.account));
      } else if (code !== 801) {
        console.log("netease qrcode poll code:", code);
      }
      return json(res, 200, { code, account: session.account });
    } catch (e) {
      console.log("netease qrcode poll error:", e.message);
      return json(res, 502, { error: "二维码状态查询失败：" + e.message });
    }
  }

  if (p === "/api/netease/me") {
    if (session.account && !session.account.uid) {
      try { await fetchAccount(); } catch (e) {}
    }
    return json(res, 200, { account: session.account });
  }

  if (p === "/api/netease/logout") {
    session = { cookie: {}, account: null };
    saveSession();
    return json(res, 200, { ok: true });
  }

  if (p === "/api/netease/playlists") {
    if (!session.account || !session.account.uid) {
      try { await fetchAccount(); } catch (e) {}
    }
    if (!session.account || !session.account.uid) return json(res, 401, { error: "未登录或账号信息读取失败" });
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
  console.log("AL Records source server listening on http://" + HOST + ":" + PORT);
  console.log("plugin:", plugin.platform, plugin.version, "| logged in:", !!session.account);
});