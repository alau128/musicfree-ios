const CURATED_RECORDS = [
  {title:"夜航西飞", artist:"林二汶 · 电影原声", short:"林二汶", cat:"AL-0001", dur:252, cover:"assets/covers/cover1.jpg"},
  {title:"加州旅馆 (Live)", artist:"Eagles · 加州旅馆", short:"Eagles", cat:"AL-0002", dur:391, cover:"assets/covers/cover2.jpg"},
  {title:"潮汐", artist:"陈粒 · 洄游", short:"陈粒", cat:"AL-0003", dur:228, cover:"assets/covers/cover3.jpg"},
  {title:"山丘", artist:"李宗盛 · 山丘", short:"李宗盛", cat:"AL-0004", dur:302, cover:"assets/covers/cover4.jpg"},
  {title:"漠河舞厅", artist:"柳爽 · 单曲", short:"柳爽", cat:"AL-0005", dur:266, cover:"assets/covers/cover5.jpg"},
  {title:"失物招领", artist:"郭顶 · 飞行器的执行周期", short:"郭顶", cat:"AL-0006", dur:245, cover:"assets/covers/cover6.jpg"},
  {title:"City of Stars", artist:"Ryan Gosling · La La Land", short:"Ryan Gosling", cat:"AL-0007", dur:149, cover:"assets/covers/cover7.jpg"},
  {title:"雨吁", artist:"窦唯 · 雨吁", short:"窦唯", cat:"AL-0008", dur:199, cover:"assets/covers/cover8.jpg"},
  {title:"成都", artist:"赵雷 · 无法长大", short:"赵雷", cat:"AL-0009", dur:329, cover:"assets/covers/cover1.jpg"},
  {title:"平凡之路", artist:"朴树 · 猎户星座", short:"朴树", cat:"AL-0010", dur:302, cover:"assets/covers/cover2.jpg"},
  {title:"米店", artist:"张玮玮 · 白银饭店", short:"张玮玮", cat:"AL-0011", dur:294, cover:"assets/covers/cover3.jpg"},
  {title:"关于郑州的记忆", artist:"李志 · 你好，郑州", short:"李志", cat:"AL-0012", dur:276, cover:"assets/covers/cover4.jpg"},
  {title:"乌兰巴托的夜", artist:"谭维维 · 单曲", short:"谭维维", cat:"AL-0013", dur:289, cover:"assets/covers/cover5.jpg"},
  {title:"莉莉安", artist:"宋冬野 · 安和桥北", short:"宋冬野", cat:"AL-0014", dur:259, cover:"assets/covers/cover6.jpg"},
  {title:"秦皇岛", artist:"万能青年旅店 · 万能青年旅店", short:"万青", cat:"AL-0015", dur:357, cover:"assets/covers/cover7.jpg"},
  {title:"杀死那个石家庄人", artist:"万能青年旅店 · 万能青年旅店", short:"万青", cat:"AL-0016", dur:353, cover:"assets/covers/cover8.jpg"},
  {title:"晚安", artist:"丢火车 · 晚安", short:"丢火车", cat:"AL-0017", dur:264, cover:"assets/covers/cover1.jpg"},
  {title:"南方姑娘", artist:"赵雷 · 赵小雷", short:"赵雷", cat:"AL-0018", dur:268, cover:"assets/covers/cover2.jpg"}
];

const SHELF_KEY = "alrecords-shelf-v2";
function loadShelfCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(SHELF_KEY) || "null");
    if (raw && Array.isArray(raw.records) && raw.records.length) {
      return {
        records: raw.records,
        known: Array.isArray(raw.known) ? raw.known : [],
        name: raw.name || "热歌榜",
        chartId: raw.chartId || "3778678",
        chartName: raw.chartName || raw.name || "热歌榜",
        updatedAt: raw.updatedAt || 0
      };
    }
  } catch (e) {}
  return null;
}
let shelfCache = loadShelfCache();
let RECORDS = (shelfCache && shelfCache.records.length >= 18) ? shelfCache.records.slice(0, 18) : CURATED_RECORDS.slice();
let KNOWN_RECORDS = {};
let REMOTE_INDEX = {};
function indexRecords(list) {
  (list || []).forEach(r => { if (r && r.cat) KNOWN_RECORDS[r.cat] = r; });
}
indexRecords(CURATED_RECORDS);
if (shelfCache) indexRecords(shelfCache.known);
indexRecords(RECORDS);
function rememberRecord(rec) {
  if (!rec || !rec.cat) return;
  const inShelf = RECORDS.some(r => r.cat === rec.cat) || !!KNOWN_RECORDS[rec.cat];
  indexRecords([rec]);
  if (inShelf) return;
  if (!state.importedTracks[rec.cat]) {
    state.importedTracks[rec.cat] = rec;
    pruneImportedTracks(400);
    save();
  }
}
// Keep localStorage bounded: drop the oldest unreferenced imported tracks.
function pruneImportedTracks(limit) {
  const keys = Object.keys(state.importedTracks || {});
  if (keys.length <= limit) return;
  const keep = new Set([].concat(state.favorites || [], state.queue || [], state.history || []));
  (state.playlists || []).forEach(p => (p.cats || []).forEach(c => keep.add(c)));
  const dropCount = keys.length - limit;
  keys.filter(k => !keep.has(k)).slice(0, dropCount).forEach(k => { delete state.importedTracks[k]; });
}
const catLabel = r => {
  const v = (r && (r.catalog || r.cat)) || "";
  return String(v).replace(/^AL-/, "");
};
const fallbackCover = i => "assets/covers/cover" + ((Number(i || 0) % 8) + 1) + ".jpg";
const recByCat = cat => RECORDS.find(r => r.cat === cat) || KNOWN_RECORDS[cat] || REMOTE_INDEX[cat] || (state && state.importedTracks ? state.importedTracks[cat] : undefined);
function metaOf(r) {
  if (r.album) return { artist: r.short || r.artist, album: r.album };
  const parts = r.artist.split(" · ");
  return { artist: parts[0] || r.short, album: parts.slice(1).join(" · ") || "单曲" };
}
const $ = id => document.getElementById(id);
document.addEventListener("error", e => {
  const img = e.target;
  if (!img || img.tagName !== "IMG" || img.dataset.fallback) return;
  if (!img.closest(".sleeve,.trow,.search-rec,.ds-hero,.ds-album,.ne-pl,.mini-bar,.crate-card,.pl-mini,.search-artist,#neAvatar")) return;
  img.dataset.fallback = "1";
  img.src = fallbackCover(0);
}, true);
const SAVE_KEY = "alrecords-demo-v1";

function defaultState() {
  return { favorites: [], playlists: [], queue: [], history: [], volume: 72, muted: false, shuffle: false, repeat: false, currentCat: RECORDS[0].cat, view: "shelf", mini: false, pet: false, petSize: "medium", floatLyrics: false, lyricTranslation: true, lyricSize: 16, importedTracks: {}, speed: 33, quality: "auto", cacheLimit: 512, chartId: "3778678", chartName: "热歌榜", closeBehavior: "ask", playlistSeen: {}, playlistSort: "recent", updateAutoCheck: true, updateNotifiedVersion: "" };
}
function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (!raw || typeof raw !== "object") return defaultState();
    const s = Object.assign(defaultState(), raw);
    s.importedTracks = (s.importedTracks && typeof s.importedTracks === "object") ? s.importedTracks : {};
    const valid = cat => RECORDS.some(r => r.cat === cat) || !!KNOWN_RECORDS[cat] || !!s.importedTracks[cat];
    s.favorites = (s.favorites || []).filter(valid);
    s.queue = (s.queue || []).filter(valid);
    s.history = (s.history || []).filter(valid);
    s.playlists = (s.playlists || []).filter(p => p && p.id && p.name).map(p => ({ id: p.id, name: p.name, cats: (p.cats || []).filter(valid), createdAt: Number(p.createdAt) || 0 }));
    s.playlistSeen = (s.playlistSeen && typeof s.playlistSeen === "object") ? s.playlistSeen : {};
    s.playlistSort = ["recent", "name", "tracks", "created"].includes(s.playlistSort) ? s.playlistSort : "recent";
    s.updateAutoCheck = s.updateAutoCheck !== false;
    s.updateNotifiedVersion = typeof s.updateNotifiedVersion === "string" ? s.updateNotifiedVersion : "";
    // A saved detail should not reopen on launch; the tab is the wall.
    delete s.playlistOpen;
    s.volume = Math.max(0, Math.min(100, Number(s.volume)));
    s.lyricSize = Math.max(12, Math.min(30, Number(s.lyricSize) || 16));
    s.speed = Number(s.speed) === 45 ? 45 : 33;
    s.quality = ["auto", "master", "super", "high", "standard"].includes(s.quality) ? s.quality : "auto";
    s.cacheLimit = [128, 256, 512, 1024, 2048, 4096, 8192].includes(Number(s.cacheLimit)) ? Number(s.cacheLimit) : 512;
    if (!valid(s.currentCat)) s.currentCat = RECORDS[0].cat;
    return s;
  } catch (e) { return defaultState(); }
}
let state = loadState();
try {
  const savedRaw = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
  if (shelfCache && !(savedRaw && savedRaw.chartId)) {
    state.chartId = shelfCache.chartId || state.chartId;
    state.chartName = shelfCache.chartName || state.chartName;
  }
} catch (e) {}
if (!state.chartName) state.chartName = "热歌榜";
let saveFailed = false;
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); saveFailed = false; }
  catch (e) {
    if (!saveFailed) {
      saveFailed = true;
      try { toast("本地存储已满，设置与歌单改动可能无法保存"); } catch (_) {}
    }
  }
}

let currentRec = recByCat(state.currentCat) || RECORDS[0];
const API = "http://127.0.0.1:41234";
const CLIENT_HEADERS = { "X-AL-Client": "1" };
const audio = new Audio();
audio.preload = "auto";
let realStream = false, resolving = false, serverOnline = false;
let noSourceNotify = null;
let speedRate = state.speed === 45 ? 1.36 : 1;
function applySpeed() {
  speedRate = state.speed === 45 ? 1.36 : 1;
  $("speed33").classList.toggle("on", state.speed === 33);
  $("speed45").classList.toggle("on", state.speed === 45);
  audio.playbackRate = speedRate;
}
$("speed33").addEventListener("click", () => { state.speed = 33; applySpeed(); save(); });
$("speed45").addEventListener("click", () => { state.speed = 45; applySpeed(); save(); });
$("deckStart").addEventListener("click", () => togglePlay());
let playing = false, spinTimer = null, progressTimer = null, progressSec = 0, idx = 0;
let modalCallback = null;

const vinyl = $("vinyl"), tonearm = $("tonearm"), lamp = $("lamp"), platter = $("platter"), paperLabel = $("paperLabel");
const currentRecord = () => currentRec;
function fmt(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
function fmtCount(n) {
  n = Number(n) || 0;
  if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, "") + "亿";
  if (n >= 10000) return (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, "") + "万";
  return String(n);
}
function fmtCacheLimit(mb) {
  mb = Number(mb) || 512;
  return mb >= 1024 ? (mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1) + " GB" : mb + " MB";
}
function escHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function makeButtonLike(el, label, activate, context) {
  el.tabIndex = 0;
  el.setAttribute("role", "button");
  if (label) el.setAttribute("aria-label", label);
  el.addEventListener("keydown", e => {
    if (e.target !== el) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); }
    else if (context && (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10"))) {
      e.preventDefault();
      context(el);
    }
  });
}

/* ---------- playback ---------- */
const QUALITY_LABEL = { master: "母带", super: "无损", high: "320K", standard: "128K" };
const QUALITY_ORDER = ["auto", "master", "super", "high", "standard"];
function qualityPrefText(q) {
  q = q || state.quality || "auto";
  return q === "auto" ? "自动" : (QUALITY_LABEL[q] || "自动");
}
function updateQualityBadge(q) {
  const el = $("qualityBadge");
  if (!el) return;
  el.textContent = q ? (QUALITY_LABEL[q] || q) : "无音源";
  el.classList.toggle("q-master", q === "master");
}
function syncQualityUI() {
  const btn = $("qualityBtn");
  if (btn) {
    btn.textContent = "音质 " + qualityPrefText();
    btn.title = "当前音质偏好：" + qualityPrefText() + "，点击切换";
  }
  document.querySelectorAll("#qualityPop [data-q]").forEach(b => {
    b.classList.toggle("on", b.dataset.q === (state.quality || "auto"));
  });
}
function closeQualityPop() {
  const pop = $("qualityPop");
  if (pop) pop.hidden = true;
}
function openQualityPop() {
  const pop = $("qualityPop");
  const btn = $("qualityBtn");
  const face = document.querySelector(".face.front");
  if (!pop || !btn || !face) return;
  syncQualityUI();
  pop.hidden = false;
  const fr = face.getBoundingClientRect();
  const br = btn.getBoundingClientRect();
  const pr = pop.getBoundingClientRect();
  pop.style.right = "auto";
  pop.style.bottom = "auto";
  pop.style.left = Math.max(6, Math.min(fr.width - pr.width - 10, br.left - fr.left)) + "px";
  pop.style.top = Math.max(6, br.top - fr.top - pr.height - 6) + "px";
}
function setQuality(q) {
  if (QUALITY_ORDER.indexOf(q) < 0) return;
  state.quality = q;
  save();
  syncQualityUI();
  closeQualityPop();
  const label = qualityPrefText(q);
  if (currentRec && currentRec.songId) {
    startRealSource(currentRec, { notify: true, seek: realStream ? progressSec : 0 });
  } else {
    toast("音质偏好：" + label + "，下一首生效");
  }
}
function liveDuration() {
  if (realStream && isFinite(audio.duration) && audio.duration > 0) return audio.duration;
  return currentRec.dur || 1;
}
function applyMute() {
  audio.muted = !!state.muted;
  const b = $("miniMute");
  if (b) {
    b.classList.toggle("muted", !!state.muted);
    b.title = state.muted ? "取消静音" : "静音";
    b.setAttribute("aria-label", state.muted ? "取消静音" : "静音");
  }
  const v = $("volVal");
  if (v) v.textContent = state.muted ? "静音" : state.volume;
  const vol = $("volume");
  if (vol) vol.style.setProperty("--vol-fill", (state.muted ? 0 : state.volume) + "%");
}
function toggleMute() {
  state.muted = !state.muted;
  save();
  applyMute();
}
function updateProgress() {
  const dur = liveDuration();
  const pct = Math.min(100, progressSec / dur * 100);
  $("progressFill").style.width = pct + "%";
  $("immFill").style.width = pct + "%";
  $("timeNow").textContent = fmt(progressSec);
  $("timeTotal").textContent = fmt(dur);
  $("immNow").textContent = fmt(progressSec);
  $("immTotal").textContent = fmt(dur);
  $("miniFill").style.width = pct + "%";
  $("lyricsFill").style.width = pct + "%";
  $("lyricsNow").textContent = fmt(progressSec);
  $("lyricsTotal").textContent = fmt(dur);
  seekBars.forEach(el => {
    el.setAttribute("aria-valuemax", String(Math.round(dur)));
    el.setAttribute("aria-valuenow", String(Math.round(Math.min(dur, Math.max(0, progressSec)))));
  });
  if ("mediaSession" in navigator && navigator.mediaSession.setPositionState) {
    try {
      navigator.mediaSession.setPositionState({
        duration: dur,
        playbackRate: speedRate,
        position: Math.min(Math.max(0, progressSec), dur)
      });
    } catch (e) {}
  }
  updateLyrics();
}
function tick() {
  if (realStream) return;
  progressSec += 0.5 * speedRate;
  if (progressSec >= liveDuration()) { progressSec = 0; nextTrack(true); return; }
  updateProgress();
}
function setPlaying(on) {
  playing = on;
  tonearm.classList.toggle("on", on);
  lamp.classList.toggle("on", on);
  platter.classList.toggle("spinning", on);
  document.querySelectorAll(".play-toggle").forEach(btn => {
    btn.classList.toggle("playing", on);
    btn.title = on ? "暂停" : "播放";
    btn.setAttribute("aria-label", on ? "暂停" : "播放");
  });
  if ("mediaSession" in navigator) {
    try { navigator.mediaSession.playbackState = on ? "playing" : "paused"; } catch (e) {}
  }
  $("immVinyl").classList.toggle("spinning", on);
  $("plinth").classList.toggle("playing", on);
  $("deckStart").textContent = on ? "STOP" : "START";
  clearTimeout(spinTimer);
  clearInterval(progressTimer);
  progressTimer = null;
  if (on) {
    spinTimer = setTimeout(() => { if (playing) vinyl.classList.add("playing"); }, 620);
  } else {
    vinyl.classList.remove("playing");
  }
  if (realStream) {
    if (on) audio.play().catch(() => {});
    else audio.pause();
  } else if (on) {
    progressTimer = setInterval(tick, 500);
  }
  broadcastPetState();
}
function togglePlay() {
  if (resolving) return;
  if (!playing && currentRec.songId && !realStream) { startRealSource(currentRec); return; }
  setPlaying(!playing);
}
/* ---- ambient light from cover art (2026-12-22 visual refresh) ---- */
let ambientSeq = 0;
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return { h, s, l };
}
function hslToRgb(h, s, l) {
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = t => {
    t = ((t % 1) + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
}
function resetAmbient() {
  const root = document.documentElement;
  root.style.removeProperty("--amb-1");
  root.style.removeProperty("--amb-2");
}
// Deterministic warm-leaning palette when cover sampling is unavailable (offline / proxy down).
function applyAmbientFallback(url) {
  let h = 0;
  const s = String(url || "al-music");
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  const hue = ((h % 360) / 360);
  const c1 = hslToRgb(hue, 0.46, 0.5);
  const c2 = hslToRgb((hue + 0.075) % 1, 0.54, 0.58);
  const root = document.documentElement;
  root.style.setProperty("--amb-1", c1.join(" "));
  root.style.setProperty("--amb-2", c2.join(" "));
}
function applyAmbientFromCover(url) {
  const seq = ++ambientSeq;
  if (!url) { resetAmbient(); return; }
  let abs;
  try { abs = new URL(url, location.href).href; } catch (e) { resetAmbient(); return; }
  if (!/^https?:/i.test(abs)) { resetAmbient(); return; }
  let src = abs;
  if (/music\.126\.net/i.test(abs)) src = abs + (abs.includes("?") ? "&" : "?") + "param=96y96";
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    if (seq !== ambientSeq) return;
    try {
      const N = 20;
      const c = document.createElement("canvas");
      c.width = c.height = N;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, N, N);
      const px = ctx.getImageData(0, 0, N, N).data;
      let sr = 0, sg = 0, sb = 0, sw = 0;
      const bins = new Map();
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] < 200) continue;
        const r = px[i], g = px[i + 1], b = px[i + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const l = (mx + mn) / 510;
        const sat = mx ? (mx - mn) / mx : 0;
        const w = 0.12 + sat * 1.7 + (l > 0.08 && l < 0.92 ? 0.5 : 0);
        sr += r * w; sg += g * w; sb += b * w; sw += w;
        if (l < 0.07 || l > 0.94) continue;
        const key = (r >> 5) + "," + (g >> 5) + "," + (b >> 5);
        const bin = bins.get(key) || { n: 0, r: 0, g: 0, b: 0, score: 0 };
        bin.n++; bin.r += r; bin.g += g; bin.b += b;
        bin.score += 1 + sat * 3 + (0.4 - Math.abs(l - 0.5)) * 1.6;
        bins.set(key, bin);
      }
      if (!sw) { resetAmbient(); return; }
      let best = null;
      bins.forEach(bin => { if (!best || bin.score > best.score) best = bin; });
      let cr = sr / sw, cg = sg / sw, cb = sb / sw;
      if (best) {
        cr = cr * 0.45 + (best.r / best.n) * 0.55;
        cg = cg * 0.45 + (best.g / best.n) * 0.55;
        cb = cb * 0.45 + (best.b / best.n) * 0.55;
      }
      const hsl = rgbToHsl(cr, cg, cb);
      hsl.s = Math.min(0.84, Math.max(0.36, hsl.s * 1.25 + 0.14));
      hsl.l = Math.min(0.6, Math.max(0.42, hsl.l * 0.82 + 0.12));
      const c1 = hslToRgb(hsl.h, hsl.s, hsl.l);
      const c2 = hslToRgb((hsl.h + 0.075) % 1, Math.max(0.34, hsl.s * 0.92), Math.min(0.68, hsl.l + 0.1));
      const root = document.documentElement;
      root.style.setProperty("--amb-1", c1.join(" "));
      root.style.setProperty("--amb-2", c2.join(" "));
    } catch (e) { applyAmbientFallback(url); }
  };
  img.onerror = () => { if (seq === ambientSeq) applyAmbientFallback(url); };
  img.src = API + "/api/cover?url=" + encodeURIComponent(src);
}
function updateNowPlaying(r) {
  $("deckTitle").textContent = r.title;
  $("deckArtist").textContent = r.short;
  $("nowTitle").textContent = r.title;
  $("nowArtist").textContent = r.artist;
  $("nowCat").textContent = catLabel(r);
  $("immTitle").textContent = r.title;
  $("immArtist").textContent = r.artist;
  $("immLabelTitle").textContent = r.title;
  $("immLabelArtist").textContent = r.short;
  $("miniTitle").textContent = r.title;
  $("miniArtist").textContent = r.short + " · " + metaOf(r).album;
  $("miniCover").src = r.cover || fallbackCover(0);
  applyAmbientFromCover(r.cover);
  $("flCat").textContent = catLabel(r);
  $("lyricsTitle").textContent = r.title;
  $("lyricsArtist").textContent = r.artist;
  $("lyricsCat").textContent = catLabel(r);
  if ("mediaSession" in navigator && typeof MediaMetadata !== "undefined") {
    try {
      const art = r.cover ? new URL(r.cover, location.href).href : "";
      navigator.mediaSession.metadata = new MediaMetadata({
        title: r.title,
        artist: r.short || r.artist,
        album: metaOf(r).album,
        artwork: art ? [{ src: art, sizes: "512x512", type: "image/jpeg" }] : []
      });
    } catch (e) {}
  }
  loadLyrics(r);
  paperLabel.classList.remove("flipped");
  updateFav();
  renderLabelQueue();
  if (!realStream) updateQualityBadge(r.songId ? "待播放" : null);
  broadcastPetState();
}
function markPlayingRows() {
  document.querySelectorAll(".trow").forEach(el => el.classList.toggle("playing", el.dataset.cat === state.currentCat));
  document.querySelectorAll(".search-rec").forEach(el => el.classList.toggle("playing", el.dataset.cat === state.currentCat));
}
function stopRealPlayback() {
  resolveSeq++;
  resolving = false;
  realStream = false;
  try { audio.pause(); audio.removeAttribute("src"); audio.load(); } catch (e) {}
}
function contextFor(rec) {
  for (const pl of state.playlists) if (pl.cats.includes(rec.cat)) return pl.cats.map(recByCat).filter(Boolean);
  const liked = state.favorites.map(recByCat).filter(Boolean);
  if (liked.some(r => r.cat === rec.cat)) return liked;
  const hist = state.history.map(recByCat).filter(Boolean);
  if (hist.some(r => r.cat === rec.cat)) return hist;
  return RECORDS;
}
let resolveSeq = 0;
async function startRealSource(rec, opts) {
  opts = opts || {};
  if (!rec.songId) { updateQualityBadge(null); return; }
  const seq = ++resolveSeq;
  resolving = true;
  updateQualityBadge("取链…");
  const params = new URLSearchParams({
    id: rec.songId,
    title: rec.title,
    artist: rec.short || rec.artist,
    album: rec.album || "",
    duration: rec.dur || 0,
    artwork: rec.cover || ""
  });
  if (state.quality && state.quality !== "auto") params.set("quality", state.quality);
  try {
    const res = await fetch(API + "/api/resolve?" + params.toString(), { headers: CLIENT_HEADERS });
    if (seq !== resolveSeq) return;
    if (!res.ok) throw new Error("resolve " + res.status);
    const data = await res.json();
    if (seq !== resolveSeq) return;
    if (currentRec.cat !== rec.cat) return;
    audio.src = API + "/api/audio/" + data.token;
    audio.volume = state.volume / 100;
    realStream = true;
    updateQualityBadge(data.quality);
    try {
      await audio.play();
    } catch (e) {
      toast("已取到音源，点播放继续");
      setPlaying(false);
      return;
    }
    if (seq !== resolveSeq) return;
    if (currentRec.cat !== rec.cat) { stopRealPlayback(); return; }
    const at = Number(opts.seek) || 0;
    if (at > 0) {
      try { audio.currentTime = Math.min(at, audio.duration || at); } catch (e) {}
      progressSec = at;
    } else {
      progressSec = 0;
    }
    setPlaying(true);
    updateProgress();
    updateQualityBadge(data.quality);
    if (opts.notify) toast("已切到" + (QUALITY_LABEL[data.quality] || data.quality) + "音质");
  } catch (e) {
    if (seq === resolveSeq && currentRec.cat === rec.cat) {
      realStream = false;
      updateQualityBadge(null);
      setPlaying(false);
      toast("音源获取失败：" + (e.message || "不可用"));
    }
  } finally {
    if (seq === resolveSeq) resolving = false;
  }
}
audio.addEventListener("timeupdate", () => {
  if (!realStream) return;
  progressSec = audio.currentTime || 0;
  updateProgress();
});
audio.addEventListener("loadedmetadata", () => { if (realStream) updateProgress(); });
audio.addEventListener("ended", () => { if (realStream) nextTrack(true); });
audio.addEventListener("error", () => {
  if (!realStream) return;
  realStream = false;
  updateQualityBadge(null);
  setPlaying(false);
  toast("播放中断，音源不可用");
});
function playRecord(rec, opts) {
  opts = opts || {};
  const r = recByCat(rec.cat);
  if (!r) return;
  currentRec = r;
  state.currentCat = r.cat;
  rememberRecord(r);
  state.history = [r.cat].concat(state.history.filter(c => c !== r.cat)).slice(0, 50);
  save();
  progressSec = 0;
  stopRealPlayback();
  updateNowPlaying(r);
  updateProgress();
  setPlaying(true);
  markPlayingRows();
  if (state.view === "recent") renderRecent();
  if (r.songId) startRealSource(r);
  else {
    updateQualityBadge(null);
    if (noSourceNotify !== r.cat) {
      noSourceNotify = r.cat;
      toast("这张唱片暂无音源，仅作陈列");
    }
  }
  petEvent("track", {
    title: r.title,
    artist: r.short || metaOf(r).artist || "",
    album: metaOf(r).album || "",
    cat: r.cat || "",
    reason: opts.reason || "pick"
  });
}
function nextTrack(auto) {
  const reason = auto ? "auto" : "next";
  if (auto && state.repeat) { playRecord(currentRec, { reason: "repeat" }); return; }
  if (state.queue.length) {
    const at = state.shuffle ? Math.floor(Math.random() * state.queue.length) : 0;
    const cat = state.queue.splice(at, 1)[0];
    save(); renderQueue();
    const r = recByCat(cat);
    if (r) { playRecord(r, { reason }); return; }
  }
  const ctx = contextFor(currentRec);
  if (state.shuffle) { playRecord(ctx[Math.floor(Math.random() * ctx.length)], { reason }); return; }
  const i = ctx.findIndex(r => r.cat === currentRec.cat);
  playRecord(ctx[(i + 1 + ctx.length) % ctx.length], { reason });
}
function prevTrack() {
  const ctx = contextFor(currentRec);
  const i = ctx.findIndex(r => r.cat === currentRec.cat);
  playRecord(ctx[(i - 1 + ctx.length) % ctx.length], { reason: "prev" });
}
const seekBars = [];
function attachSeekDrag(el, tipEl) {
  if (!el) return;
  seekBars.push(el);
  let dragging = false;
  const ratioAt = e => {
    const rect = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
  };
  const showTip = e => {
    if (!tipEl) return;
    const ratio = ratioAt(e);
    tipEl.textContent = fmt(ratio * liveDuration());
    const parent = tipEl.offsetParent || document.body;
    const pr = parent.getBoundingClientRect();
    tipEl.style.left = (e.clientX - pr.left) + "px";
    tipEl.hidden = false;
  };
  const hideTip = () => { if (tipEl) tipEl.hidden = true; };
  const preview = e => {
    progressSec = ratioAt(e) * liveDuration();
    updateProgress();
  };
  const commit = e => {
    const dur = liveDuration();
    progressSec = ratioAt(e) * dur;
    if (realStream) {
      try { audio.currentTime = Math.min(Math.max(0, dur - 0.15), Math.max(0, progressSec)); } catch (err) {}
    }
    updateProgress();
  };
  el.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    dragging = true;
    el.classList.add("seeking");
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    preview(e);
    showTip(e);
    e.preventDefault();
  });
  el.addEventListener("pointermove", e => {
    if (dragging) preview(e);
    showTip(e);
  });
  el.addEventListener("pointerleave", () => { if (!dragging) hideTip(); });
  const end = e => {
    if (!dragging) return;
    dragging = false;
    el.classList.remove("seeking");
    try { el.releasePointerCapture(e.pointerId); } catch (err) {}
    commit(e);
    if (tipEl) setTimeout(hideTip, 700);
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  el.addEventListener("keydown", e => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const dur = liveDuration();
    progressSec = Math.max(0, Math.min(dur - 0.15, progressSec + (e.key === "ArrowRight" ? 5 : -5)));
    if (realStream) { try { audio.currentTime = progressSec; } catch (err) {} }
    updateProgress();
  });
  el.tabIndex = 0;
  el.setAttribute("role", "slider");
  el.setAttribute("aria-label", "播放进度");
  el.setAttribute("aria-valuemin", "0");
}
attachSeekDrag($("seekBar"));
attachSeekDrag($("immBar"));
attachSeekDrag($("lyricsFill").parentElement);
attachSeekDrag($("miniFill").parentElement, $("miniSeekTip"));

/* ---------- favorites ---------- */
function isFav(cat) { return state.favorites.includes(cat); }
function updateFav() {
  $("favBtn").classList.toggle("on", isFav(state.currentCat));
  $("miniLike").classList.toggle("liked", isFav(state.currentCat));
  broadcastPetState();
}
function toggleFavorite(rec) {
  if (!rec) return;
  rememberRecord(rec);
  const on = isFav(rec.cat);
  state.favorites = on ? state.favorites.filter(c => c !== rec.cat) : state.favorites.concat(rec.cat);
  save();
  updateFav();
  refreshCurrentView();
  toast(on ? "已取消喜欢" : "已喜欢 · " + rec.title);
  petEvent("like", {
    on: !on,
    title: rec.title,
    artist: rec.short || metaOf(rec).artist || "",
    album: metaOf(rec).album || "",
    cat: rec.cat || ""
  });
}
function refreshCurrentView() {
  document.querySelectorAll(".trow").forEach(el => {
    const btn = el.querySelector('[data-act="like"]');
    if (btn) btn.classList.toggle("liked", isFav(el.dataset.cat));
  });
  if (state.view === "search") renderSearch();
  else if (state.view === "playlists") renderPlaylists();
  else if (state.view === "liked") renderLiked();
  markPlayingRows();
}

/* ---------- queue ---------- */
function renderQueue() {
  $("qCount").textContent = state.queue.length;
  $("queueBadge").textContent = state.queue.length;
  renderLabelQueue();
  renderCrate();
  syncQueueModes();
}
function focusCrateQueue() {
  const list = $("crateQueueList");
  if (!list) return;
  list.classList.remove("flash");
  void list.offsetWidth;
  list.classList.add("flash");
  list.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
function syncQueueModes() {
  const sh = $("cqShuffle"), rp = $("cqRepeat"), hint = $("cqModeHint");
  if (sh) { sh.classList.toggle("on", !!state.shuffle); sh.setAttribute("aria-pressed", String(!!state.shuffle)); }
  if (rp) { rp.classList.toggle("on", !!state.repeat); rp.setAttribute("aria-pressed", String(!!state.repeat)); }
  if (hint) hint.textContent = state.repeat && state.shuffle ? "随机 + 单曲" : state.repeat ? "单曲循环" : state.shuffle ? "随机播放" : "顺序播放";
}
function bindQueueReorder(listEl, rowSel, gripSel) {
  if (!listEl || listEl.dataset.reorderBound === "1") return;
  listEl.dataset.reorderBound = "1";
  listEl.addEventListener("pointerdown", e => {
    const grip = e.target.closest(gripSel);
    if (!grip || !listEl.contains(grip)) return;
    const row = grip.closest(rowSel);
    if (!row) return;
    e.preventDefault();
    e.stopPropagation();
    const from = Number(row.dataset.qi);
    if (!Number.isFinite(from)) return;
    const startY = e.clientY;
    let moved = false;
    let to = from;
    const selectedCat = state.queue[idx];
    row.classList.add("dragging");
    listEl.classList.add("reordering");
    try { grip.setPointerCapture(e.pointerId); } catch (err) {}
    const clearMarks = () => listEl.querySelectorAll(rowSel).forEach(r => r.classList.remove("drop-before", "drop-after"));
    const move = ev => {
      if (!moved && Math.abs(ev.clientY - startY) < 4) return;
      moved = true;
      const box = listEl.getBoundingClientRect();
      if (ev.clientY < box.top + 28) listEl.scrollTop -= 10;
      else if (ev.clientY > box.bottom - 28) listEl.scrollTop += 10;
      clearMarks();
      const rows = [...listEl.querySelectorAll(rowSel)];
      let target = null, after = false;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const rect = r.getBoundingClientRect();
        if (ev.clientY < rect.top + rect.height / 2) { target = r; after = false; break; }
        if (ev.clientY < rect.bottom) { target = r; after = true; break; }
      }
      if (target) {
        target.classList.add(after ? "drop-after" : "drop-before");
        to = rows.indexOf(target) + (after ? 1 : 0);
      } else {
        to = rows.length;
        if (rows.length) rows[rows.length - 1].classList.add("drop-after");
      }
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      try { grip.releasePointerCapture(e.pointerId); } catch (err) {}
      clearMarks();
      row.classList.remove("dragging");
      listEl.classList.remove("reordering");
      if (moved && from !== to) {
        let insert = to;
        if (insert > from) insert--;
        const movedCat = state.queue.splice(from, 1)[0];
        state.queue.splice(insert, 0, movedCat);
        idx = selectedCat ? Math.max(0, state.queue.indexOf(selectedCat)) : 0;
        save();
        renderQueue();
        toast("已调整待播顺序");
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  });
}
function renderLabelQueue() {
  const box = $("labelQueue");
  if (!box) return;
  const fromQueue = state.queue.length > 0;
  const source = fromQueue
    ? state.queue.map(recByCat).filter(Boolean)
    : RECORDS.filter(r => r.cat !== currentRec.cat);
  const list = source.slice(0, 5);
  const head = fromQueue ? ["UP NEXT", state.queue.length + " 首待播"] : ["STORE PICKS", "今日推荐"];
  box.innerHTML = `<div class="lq-head"><span>${head[0]}</span><span>${head[1]}</span></div>` +
    (list.length
      ? list.map((r, i) => `<div class="lq-row" data-cat="${escHtml(r.cat)}" role="button" tabindex="0"><span class="lq-idx">${String(i + 1).padStart(2, "0")}</span><span class="lq-title"></span><span class="lq-artist"></span></div>`).join("")
      : `<div class="lq-empty">待播箱是空的 · 从货架拖入</div>`);
  box.querySelectorAll(".lq-row").forEach(row => {
    const r = recByCat(row.dataset.cat);
    if (!r) return;
    row.querySelector(".lq-title").textContent = r.title;
    row.querySelector(".lq-artist").textContent = r.short;
    const go = () => { if (fromQueue) playFromCrate(r); else playRecord(r); };
    row.addEventListener("click", go);
    row.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  });
}
function queueAdd(rec, next) {
  if (!rec) return;
  rememberRecord(rec);
  next ? state.queue.unshift(rec.cat) : state.queue.push(rec.cat);
  save(); renderQueue();
  toast((next ? "已设为下一首播放 · " : "已加入队列 · ") + rec.title);
}

/* ---------- daily recommendation ---------- */
const DAILY_KEY = "alrecords-daily-v1";
let dailyState = { date: "", items: [], loading: false, error: "", needLogin: false, stale: false, lastAttempt: 0 };
function localDateKey() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function indexDailyTracks(tracks) {
  (tracks || []).forEach(r => {
    if (!r || !r.cat) return;
    REMOTE_INDEX[r.cat] = r;
  });
  return tracks || [];
}
function dailyToTracks(items) {
  return (items || []).map((item, i) => {
    const r = trackFromNetease(item);
    if (!r.cover) r.cover = fallbackCover(i);
    r.catalog = "WY-" + String(r.songId || item.id || "").slice(-4).toUpperCase();
    REMOTE_INDEX[r.cat] = r;
    return r;
  });
}
function restoreDailyCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(DAILY_KEY) || "null");
    if (!raw || raw.date !== localDateKey() || !Array.isArray(raw.items)) return;
    dailyState.date = raw.date;
    dailyState.items = indexDailyTracks(raw.items);
  } catch (e) {}
}
restoreDailyCache();
async function ensureDaily(force) {
  const today = localDateKey();
  if (!force && dailyState.items.length && dailyState.date === today) return;
  if (dailyState.loading) return;
  if (!force && dailyState.needLogin && Date.now() - dailyState.lastAttempt < 60 * 1000) return;
  if (!force && dailyState.error && Date.now() - dailyState.lastAttempt < 15 * 1000) return;
  dailyState.loading = true;
  dailyState.lastAttempt = Date.now();
  if (state.view === "playlists") renderPlaylists();
  else if (state.view === "shelf") renderDailyStrip();
  try {
    const d = await apiFetchTimeout("/api/netease/daily", 15000);
    dailyState.items = dailyToTracks(d.items || []);
    dailyState.date = d.date || today;
    dailyState.stale = !!d.stale;
    dailyState.needLogin = false;
    dailyState.error = "";
    try {
      localStorage.setItem(DAILY_KEY, JSON.stringify({ date: dailyState.date, items: dailyState.items, at: Date.now() }));
    } catch (e) {}
  } catch (e) {
    if (e.status === 401) {
      dailyState.needLogin = true;
      dailyState.error = "";
    } else {
      dailyState.error = e.message || "每日推荐读取失败";
    }
  } finally {
    dailyState.loading = false;
    if (state.view === "playlists") renderPlaylists();
    else if (state.view === "shelf") renderDailyStrip();
  }
}
function resetDaily() {
  dailyState = { date: "", items: [], loading: false, error: "", needLogin: false, stale: false, lastAttempt: 0 };
  try { localStorage.removeItem(DAILY_KEY); } catch (e) {}
  if (state.view === "playlists") renderPlaylists();
  else if (state.view === "shelf") renderDailyStrip();
}
function fmtTotalDuration(tracks) {
  const mins = Math.round((tracks || []).reduce((n, r) => n + (Number(r.dur) || 0), 0) / 60);
  if (mins >= 60) return Math.floor(mins / 60) + " 小时" + (mins % 60 ? " " + (mins % 60) + " 分" : "");
  return mins + " 分";
}
function relativeDay(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const now = new Date();
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((b - a) / 86400000);
  if (diff <= 0) return "今天";
  if (diff === 1) return "昨天";
  if (diff < 7) return diff + " 天前";
  return (d.getMonth() + 1) + " 月 " + d.getDate() + " 日";
}
function markPlaylistSeen(id) {
  if (!id) return;
  state.playlistSeen = state.playlistSeen || {};
  state.playlistSeen[id] = Date.now();
  save();
}

/* ---------- playlists ---------- */
function smartTracks(id) {
  if (id === "daily") return dailyState.items.slice();
  if (id === "hot") return RECORDS.slice();
  if (id === "liked") return state.favorites.map(recByCat).filter(Boolean);
  if (id === "recent") return state.history.map(recByCat).filter(Boolean);
  const pl = state.playlists.find(p => p.id === id);
  return pl ? pl.cats.map(recByCat).filter(Boolean) : [];
}
function playPlaylistFrom(tracks, index, listId) {
  if (!tracks.length) return;
  const rec = tracks[index];
  state.queue = tracks.slice(index + 1).concat(tracks.slice(0, index)).map(r => r.cat);
  save();
  markPlaylistSeen(listId);
  renderQueue();
  playRecord(rec);
}
function playlistMetaText(tracks) {
  return tracks.length ? tracks.length + " 首" : "还空着";
}
function playlistInitial(name) {
  const chars = Array.from((name || "").trim());
  return (chars.find(ch => !/[\d\s]/.test(ch)) || chars[0] || "·").toUpperCase();
}
function miniSleeve(r, index, tracks, listId, extraClass) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "pl-mini" + (extraClass ? " " + extraClass : "");
  b.dataset.cat = r.cat;
  b.title = r.title + (r.short ? " · " + r.short : "");
  b.setAttribute("aria-label", "播放 " + r.title);
  b.innerHTML = `<span class="pl-peek" aria-hidden="true"></span><img src="${escHtml(r.cover || fallbackCover(index))}" alt="" loading="lazy" decoding="async">`;
  b.addEventListener("click", e => { e.stopPropagation(); playPlaylistFrom(tracks, index, listId); });
  b.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); openCtx(r, e.clientX, e.clientY); });
  return b;
}
function playlistUnit(id, name, tracks, kind, opts) {
  opts = opts || {};
  const isCrate = !!opts.crate;
  const unit = document.createElement("article");
  unit.className = "pl-unit" + (opts.counter ? " pl-unit-counter" : "") + (isCrate ? " pl-unit-crate" : "") + (tracks.length ? "" : " is-empty");
  unit.tabIndex = 0;
  unit.setAttribute("role", "button");
  unit.dataset.plId = id;
  unit.dataset.name = name;
  unit.setAttribute("aria-label", "打开歌单 " + name + "，" + tracks.length + " 首");
  const head = document.createElement("div");
  head.className = "pl-unit-head";
  const h = document.createElement("h3");
  h.className = "pl-unit-name";
  h.textContent = name;
  h.title = name;
  const meta = document.createElement("span");
  meta.className = "pl-unit-meta";
  meta.textContent = opts.meta || playlistMetaText(tracks, id);
  head.append(h, meta);
  const play = document.createElement("button");
  play.type = "button";
  play.className = "pl-unit-play";
  play.title = "播放全部";
  play.setAttribute("aria-label", "播放全部 " + name);
  play.textContent = "▶";
  play.addEventListener("click", e => { e.stopPropagation(); playAll(tracks, id); });
  head.append(play);
  if (kind === "user") {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "pl-unit-menu";
    more.title = "歌单操作";
    more.setAttribute("aria-label", name + " 的操作");
    more.textContent = "⋯";
    more.addEventListener("click", e => {
      e.stopPropagation();
      const r = more.getBoundingClientRect();
      openPlaylistCtx(id, r.left, r.bottom + 4);
    });
    head.append(more);
  }
  const records = document.createElement("div");
  records.className = isCrate ? "pl-crate-records" : "pl-unit-records";
  const visible = Math.min(tracks.length, isCrate ? (opts.crateCovers || 2) : (opts.counter ? 3 : 4));
  for (let i = 0; i < visible; i++) records.append(miniSleeve(tracks[i], i, tracks, id));
  if (!tracks.length) {
    const empty = document.createElement("div");
    empty.className = "pl-empty-slot";
    empty.innerHTML = kind === "user" ? "<span>空货架</span><em>右键唱片加入</em>" : "<span>这个货架还空着</span>";
    records.append(empty);
  }
  if (isCrate) {
    const body = document.createElement("div");
    body.className = "pl-crate";
    const front = document.createElement("div");
    front.className = "pl-crate-front";
    front.innerHTML = '<span class="pl-crate-handle" aria-hidden="true"></span><span class="pl-crate-label"></span><span class="pl-crate-count"></span>';
    front.querySelector(".pl-crate-label").textContent = opts.crateLabel || name;
    front.querySelector(".pl-crate-count").textContent = tracks.length + " 首";
    body.append(records, front);
    unit.append(head, body);
  } else {
    const plank = document.createElement("div");
    plank.className = "pl-plank";
    plank.setAttribute("aria-hidden", "true");
    plank.innerHTML = '<i class="pl-bracket l"></i><i class="pl-bracket r"></i>';
    const body = document.createElement("div");
    body.className = "pl-shelf-body";
    const back = document.createElement("div");
    back.className = "pl-back";
    back.setAttribute("aria-hidden", "true");
    const sideL = document.createElement("i");
    sideL.className = "pl-side l";
    sideL.setAttribute("aria-hidden", "true");
    const sideR = document.createElement("i");
    sideR.className = "pl-side r";
    sideR.setAttribute("aria-hidden", "true");
    if (kind === "user") {
      const tab = document.createElement("span");
      tab.className = "pl-tab";
      tab.textContent = playlistInitial(name);
      tab.title = name + " · " + tracks.length + " 首";
      tab.setAttribute("aria-hidden", "true");
      body.append(tab);
    }
    body.append(back, sideL, sideR, records, plank);
    unit.append(head, body);
  }
  const open = () => openPlaylist(id);
  unit.addEventListener("click", open);
  unit.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
  });
  if (kind === "user") {
    unit.addEventListener("contextmenu", e => {
      e.preventDefault();
      openPlaylistCtx(id, e.clientX, e.clientY);
    });
  }
  return unit;
}
function featureShelf(pl, tag) {
  const tracks = smartTracks(pl.id);
  if (!tracks.length) return null;
  const box = document.createElement("section");
  box.className = "pl-feature-shelf pl-bin" + (tracks.length === 8 ? " pl-bin-eight" : "");
  box.dataset.name = pl.name;
  const head = document.createElement("div");
  head.className = "pl-feature-head";
  head.innerHTML = `<span class="pl-feature-tag"></span><h3></h3><span class="pl-feature-meta"></span><span class="spacer"></span><button class="pbtn" type="button" data-act="open">打开</button><button class="pbtn primary" type="button" data-act="play">▶ 播放全部</button>`;
  head.querySelector(".pl-feature-tag").textContent = tag || "最近在放";
  head.querySelector("h3").textContent = pl.name;
  head.querySelector("h3").title = pl.name;
  const seen = state.playlistSeen && state.playlistSeen[pl.id];
  head.querySelector(".pl-feature-meta").textContent = tracks.length + " 首" + (seen ? " · 上次播放 " + relativeDay(seen) : "");
  const body = document.createElement("div");
  body.className = "pl-bin-body";
  const back = document.createElement("div");
  back.className = "pl-bin-back";
  back.setAttribute("aria-hidden", "true");
  const sideL = document.createElement("i");
  sideL.className = "pl-bin-side l";
  sideL.setAttribute("aria-hidden", "true");
  const sideR = document.createElement("i");
  sideR.className = "pl-bin-side r";
  sideR.setAttribute("aria-hidden", "true");
  const records = document.createElement("div");
  records.className = "pl-bin-records";
  if (tracks.length < 8) {
    box.classList.add("pl-bin-few");
    box.style.setProperty("--few-cover", tracks.length <= 5 ? "132px" : tracks.length === 6 ? "110px" : "100px");
    const divider = document.createElement("div");
    divider.className = "pl-bin-divider";
    divider.setAttribute("aria-hidden", "true");
    const dividerTab = document.createElement("span");
    dividerTab.textContent = playlistInitial(pl.name);
    divider.append(dividerTab);
    records.append(divider);
  }
  const visible = Math.min(tracks.length, 10);
  for (let i = 0; i < visible; i++) records.append(miniSleeve(tracks[i], i, tracks, pl.id, "pl-feature-cover"));
  const lip = document.createElement("div");
  lip.className = "pl-bin-lip";
  lip.setAttribute("aria-hidden", "true");
  lip.innerHTML = "<span>FLIP THROUGH</span><span>" + tracks.length + " 首</span>";
  body.append(back, sideL, sideR, records, lip);
  box.append(head, body);
  head.querySelector('[data-act="open"]').addEventListener("click", () => openPlaylist(pl.id));
  head.querySelector('[data-act="play"]').addEventListener("click", () => playAll(tracks, pl.id));
  box.addEventListener("contextmenu", e => {
    e.preventDefault();
    openPlaylistCtx(pl.id, e.clientX, e.clientY);
  });
  return box;
}
function dailyUnit() {
  const unit = document.createElement("article");
  unit.className = "pl-unit pl-unit-counter pl-unit-daily" + (dailyState.items.length ? "" : " is-empty");
  unit.tabIndex = 0;
  unit.setAttribute("role", "button");
  unit.dataset.plId = "daily";
  unit.dataset.name = "每日推荐";
  unit.setAttribute("aria-label", "每日推荐");
  const head = document.createElement("div");
  head.className = "pl-unit-head";
  const h = document.createElement("h3");
  h.className = "pl-unit-name";
  h.textContent = "每日推荐";
  const meta = document.createElement("span");
  meta.className = "pl-unit-meta";
  const records = document.createElement("div");
  records.className = "pl-unit-records";
  if (dailyState.loading && !dailyState.items.length) {
    meta.textContent = "正在取今日推荐…";
    for (let i = 0; i < 3; i++) {
      const s = document.createElement("span");
      s.className = "pl-mini pl-mini-skeleton";
      records.append(s);
    }
  } else if (dailyState.needLogin && !dailyState.items.length) {
    meta.textContent = "登录网易云后开启";
    for (let i = 0; i < 3; i++) {
      const s = document.createElement("span");
      s.className = "pl-mini pl-mini-locked";
      s.textContent = i === 1 ? "登录" : "";
      records.append(s);
    }
  } else if (dailyState.error && !dailyState.items.length) {
    meta.textContent = "取不到今日推荐 · 点此重试";
    for (let i = 0; i < 3; i++) {
      const s = document.createElement("span");
      s.className = "pl-mini pl-mini-locked";
      s.textContent = i === 1 ? "重试" : "";
      records.append(s);
    }
  } else {
    meta.textContent = dailyState.items.length + " 首 · 今日" + (dailyState.stale ? " · 缓存" : "");
    dailyState.items.slice(0, 3).forEach((r, i) => records.append(miniSleeve(r, i, dailyState.items, "daily")));
  }
  head.append(h, meta);
  if (dailyState.items.length) {
    const play = document.createElement("button");
    play.type = "button";
    play.className = "pl-unit-play";
    play.title = "播放全部";
    play.setAttribute("aria-label", "播放全部每日推荐");
    play.textContent = "▶";
    play.addEventListener("click", e => { e.stopPropagation(); playAll(dailyState.items, "daily"); });
    head.append(play);
  }
  const plank = document.createElement("div");
  plank.className = "pl-plank";
  plank.setAttribute("aria-hidden", "true");
  plank.innerHTML = '<i class="pl-bracket l"></i><i class="pl-bracket r"></i>';
  const body = document.createElement("div");
  body.className = "pl-shelf-body";
  const back = document.createElement("div");
  back.className = "pl-back";
  back.setAttribute("aria-hidden", "true");
  const sideL = document.createElement("i");
  sideL.className = "pl-side l";
  sideL.setAttribute("aria-hidden", "true");
  const sideR = document.createElement("i");
  sideR.className = "pl-side r";
  sideR.setAttribute("aria-hidden", "true");
  body.append(back, sideL, sideR, records, plank);
  unit.append(head, body);
  unit.addEventListener("click", () => {
    if (dailyState.needLogin && !dailyState.items.length) { openNetease(); return; }
    if (dailyState.error && !dailyState.items.length) { ensureDaily(true); return; }
    openPlaylist("daily");
  });
  unit.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (dailyState.needLogin && !dailyState.items.length) openNetease();
      else if (dailyState.error && !dailyState.items.length) ensureDaily(true);
      else openPlaylist("daily");
    }
  });
  return unit;
}
function dailyHero() {
  const tracks = dailyState.items.slice();
  const stateText = tracks.length
    ? tracks.length + " 首 · 今日" + (dailyState.stale ? " · 缓存" : "")
    : dailyState.loading ? "正在取今日推荐…"
    : dailyState.needLogin ? "登录网易云后开启"
    : dailyState.error ? "今日推荐取不到 · 点封面重试"
    : "今天的推荐还没到货";
  const sec = document.createElement("section");
  sec.className = "pl-daily-hero";
  const head = document.createElement("div");
  head.className = "pl-daily-head";
  head.innerHTML = '<span class="pl-feature-tag">今日</span><h2>每日推荐</h2><span class="pl-daily-meta"></span>';
  head.querySelector(".pl-daily-meta").textContent = stateText;
  const stage = document.createElement("div");
  stage.className = "pl-easel-stage";
  const easel = document.createElement("div");
  easel.className = "pl-easel";
  easel.innerHTML = '<i class="pl-easel-leg back"></i><i class="pl-easel-leg l"></i><i class="pl-easel-leg r"></i><div class="pl-easel-ledge"></div>';
  const cover = document.createElement("button");
  cover.type = "button";
  cover.className = "pl-easel-cover";
  if (tracks.length) {
    const first = tracks[0];
    cover.innerHTML = '<span class="pl-easel-peek" aria-hidden="true"></span><img src="' + escHtml(first.cover || fallbackCover(0)) + '" alt=""><span class="pl-easel-play">▶</span>';
    cover.setAttribute("aria-label", "播放每日推荐第一首 " + first.title);
    cover.addEventListener("click", () => playPlaylistFrom(tracks, 0, "daily"));
    cover.addEventListener("contextmenu", e => { e.preventDefault(); openCtx(first, e.clientX, e.clientY); });
  } else {
    cover.classList.add("is-empty");
    const label = dailyState.loading ? "正在取…" : dailyState.needLogin ? "登录" : dailyState.error ? "重试" : "今日";
    cover.innerHTML = '<span class="pl-easel-empty">' + label + '</span>';
    cover.setAttribute("aria-label", label + "每日推荐");
    cover.addEventListener("click", () => {
      if (dailyState.needLogin) openNetease();
      else if (!dailyState.loading) ensureDaily(true);
    });
  }
  easel.append(cover);
  const note = document.createElement("div");
  note.className = "pl-easel-note";
  note.innerHTML = '<b>STAFF PICK</b><span></span><i></i>';
  note.querySelector("span").textContent = tracks.length ? "今日推荐 · " + tracks.length + " 首" : stateText;
  note.querySelector("i").textContent = tracks.length
    ? (dailyState.stale ? "缓存 · 可刷新" : "每日 6:00 更新")
    : dailyState.loading ? "正在取" : dailyState.needLogin ? "登录后开启" : "点封面重试";
  const plaque = document.createElement("span");
  plaque.className = "pl-easel-plaque";
  plaque.textContent = "33⅓";
  const stack = document.createElement("div");
  stack.className = "pl-easel-stack";
  stack.setAttribute("aria-hidden", "true");
  stack.innerHTML = "<i></i><i></i><i></i>";
  easel.append(note, plaque, stack);
  stage.append(easel);
  const actions = document.createElement("div");
  actions.className = "pl-daily-actions";
  const play = document.createElement("button");
  play.type = "button";
  play.className = "pbtn primary";
  if (tracks.length) {
    play.textContent = "▶ 播放全部";
    play.addEventListener("click", () => playAll(tracks, "daily"));
  } else if (dailyState.loading) {
    play.textContent = "正在取…";
    play.disabled = true;
  } else if (dailyState.needLogin) {
    play.textContent = "去登录";
    play.addEventListener("click", openNetease);
  } else {
    play.textContent = dailyState.error ? "重试" : "取今日推荐";
    play.addEventListener("click", () => ensureDaily(true));
  }
  const open = document.createElement("button");
  open.type = "button";
  open.className = "pbtn";
  open.textContent = "打开货架";
  open.addEventListener("click", () => openPlaylist("daily"));
  actions.append(play, open);
  const body = document.createElement("div");
  body.className = "pl-daily-body";
  body.append(actions, stage);
  sec.append(head, body);
  return sec;
}
function newPlaylistUnit() {
  const unit = document.createElement("article");
  unit.className = "pl-unit pl-unit-new pl-unit-crate";
  unit.tabIndex = 0;
  unit.setAttribute("role", "button");
  unit.setAttribute("aria-label", "新建歌单");
  const head = document.createElement("div");
  head.className = "pl-unit-head";
  head.innerHTML = '<h3 class="pl-unit-name">新建歌单</h3><span class="pl-unit-meta">把喜欢的唱片摆上来</span>';
  const records = document.createElement("div");
  records.className = "pl-crate-records";
  const add = document.createElement("button");
  add.type = "button";
  add.className = "pl-mini pl-mini-add";
  add.innerHTML = "<b>＋</b><span>新建</span>";
  add.addEventListener("click", e => { e.stopPropagation(); openPlaylistModal("新建歌单", "", v => createPlaylist(v, null)); });
  records.append(add);
  const body = document.createElement("div");
  body.className = "pl-crate";
  const front = document.createElement("div");
  front.className = "pl-crate-front";
  front.innerHTML = '<span class="pl-crate-handle" aria-hidden="true"></span><span class="pl-crate-label">空箱</span><span class="pl-crate-count">＋</span>';
  body.append(records, front);
  unit.append(head, body);
  const open = () => openPlaylistModal("新建歌单", "", v => createPlaylist(v, null));
  unit.addEventListener("click", open);
  unit.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
  });
  return unit;
}
function openPlaylist(id) {
  state.playlistOpen = id;
  renderPlaylists();
  const root = $("playlistsRoot");
  if (root) root.scrollTop = 0;
}
function openPlaylistCtx(id, x, y) {
  const pl = state.playlists.find(p => p.id === id);
  if (!pl) return;
  openCtxMenu([
    { label: "打开货架", fn: () => openPlaylist(id) },
    { label: "播放全部", fn: () => playAll(smartTracks(id), id) },
    { label: "随机播放", fn: () => playAllShuffled(smartTracks(id), id) },
    { sep: true },
    { label: "重命名…", fn: () => openPlaylistModal("重命名歌单", pl.name, v => {
      const n = v.trim();
      if (!n) return;
      pl.name = n;
      save();
      renderPlaylists();
      toast("已重命名");
    }) },
    { label: "删除货架", fn: () => {
      if (!confirm("删除「" + pl.name + "」？只会删除歌单，不会删除本地唱片。")) return;
      state.playlists = state.playlists.filter(p => p.id !== id);
      if (state.playlistOpen === id) state.playlistOpen = null;
      if (state.playlistSeen) delete state.playlistSeen[id];
      save();
      renderPlaylists();
      toast("已删除歌单");
    } }
  ], x, y);
}
function playAllShuffled(tracks, id) {
  if (!tracks.length) { toast("歌单是空的"); return; }
  const shuffled = tracks.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  state.queue = shuffled.slice(1).map(r => r.cat);
  save();
  markPlaylistSeen(id);
  renderQueue();
  playRecord(shuffled[0]);
}
let playlistFilter = "";
function sortedUserPlaylists() {
  const list = state.playlists.slice();
  const seen = state.playlistSeen || {};
  const sort = state.playlistSort || "recent";
  if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "zh"));
  else if (sort === "tracks") list.sort((a, b) => smartTracks(b.id).length - smartTracks(a.id).length);
  else if (sort === "created") list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  else list.sort((a, b) => ((seen[b.id] || 0) - (seen[a.id] || 0)) || ((b.createdAt || 0) - (a.createdAt || 0)));
  return list;
}
function renderPlaylists() {
  const root = $("playlistsRoot");
  if (state.playlistOpen) { renderPlaylistDetail(state.playlistOpen); return; }
  const userLists = sortedUserPlaylists();
  const hasLiked = smartTracks("liked").length > 0;
  const seen = state.playlistSeen || {};
  let featured = null, featureTag = "最近在放";
  if (state.playlistSort === "recent") {
    featured = userLists.find(pl => seen[pl.id] && smartTracks(pl.id).length) || null;
    if (!featured && userLists.length) {
      const largest = userLists.slice().sort((a, b) => smartTracks(b.id).length - smartTracks(a.id).length)[0];
      if (largest && smartTracks(largest.id).length) {
        featured = largest;
        featureTag = "最厚一箱";
      }
    }
  } else if (state.playlistSort === "tracks" && userLists.length) {
    const largest = userLists.slice().sort((a, b) => smartTracks(b.id).length - smartTracks(a.id).length)[0];
    if (largest && smartTracks(largest.id).length) {
      featured = largest;
      featureTag = "最厚一箱";
    }
  }
  const wallLists = featured ? userLists.filter(pl => pl.id !== featured.id) : userLists;
  const shelfCount = 1 + (hasLiked ? 1 : 0) + state.playlists.length;
  const dailyLede = dailyState.items.length
    ? "每日推荐 " + dailyState.items.length + " 首"
    : dailyState.loading ? "每日推荐读取中"
    : dailyState.needLogin ? "每日推荐未登录" : "每日推荐";
  root.innerHTML = `
    <div class="pl-page-head">
      <div class="pl-title-wrap">
        <h1>歌单</h1>
        <p class="pl-lede">${shelfCount} 个货架 · ${state.playlists.length} 个自建 · ${dailyLede}</p>
      </div>
      <div class="pl-head-actions">
        <input id="plFilter" class="pl-filter" type="search" placeholder="找货架…" aria-label="按名字找货架" value="${escHtml(playlistFilter)}">
        <button class="pbtn primary" id="plNewTop" type="button">＋ 新建歌单</button>
        <details class="pl-tools-menu">
          <summary class="pbtn pl-more" aria-label="更多操作">⋯</summary>
          <div class="pl-menu">
            <button type="button" id="neOpen">网易云账号</button>
            <button type="button" id="exportBackup">导出备份 JSON</button>
            <button type="button" id="importBackup">导入备份 JSON</button>
          </div>
        </details>
      </div>
    </div>
    <section class="pl-counter">
      <div class="pl-counter-band${hasLiked ? "" : " single"}">
        <div class="pl-counter-main" id="plDailyHero"></div>
        <div class="pl-counter-side">
          <div class="pl-section-head"><h2>常驻货架</h2><span>每天开门先看这里</span></div>
          <div class="pl-counter-crates" id="plCounter"></div>
        </div>
      </div>
      <div class="pl-counter-plank" aria-hidden="true"><i></i><i></i></div>
    </section>
    <section class="pl-mine">
      <div class="pl-section-head">
        <h2>我的货架</h2><span>${state.playlists.length} 个</span><div class="spacer"></div>
        <label class="pl-sort">排序
          <select id="plSort" aria-label="歌单排序">
            <option value="recent"${state.playlistSort === "recent" ? " selected" : ""}>最近播放</option>
            <option value="name"${state.playlistSort === "name" ? " selected" : ""}>名称</option>
            <option value="tracks"${state.playlistSort === "tracks" ? " selected" : ""}>曲目数</option>
            <option value="created"${state.playlistSort === "created" ? " selected" : ""}>创建时间</option>
          </select>
        </label>
      </div>
      <div class="pl-feature-wrap" id="plFeature"></div>
      <div class="pl-wall" id="plWall"></div>
      <div class="pl-no-match" id="plNoMatch" hidden>没有匹配的货架</div>
    </section>
    <div class="store-foot pl-foot"><span class="stamp-pick">STAFF PICK</span><span>点击唱片直接播放 · 右键唱片加入歌单</span><span class="sig-small">—— 店主</span></div>`;
  const dailySlot = $("plDailyHero");
  if (dailySlot) dailySlot.append(dailyHero());
  const counter = $("plCounter");
  if (hasLiked) counter.append(playlistUnit("liked", "我喜欢的音乐", smartTracks("liked"), "smart", { counter: true, crate: true, crateLabel: "喜欢", crateCovers: 3 }));
  const wall = $("plWall");
  if (featured) {
    const feature = featureShelf(featured, featureTag);
    if (feature) $("plFeature").append(feature);
  }
  wallLists.forEach(pl => wall.append(playlistUnit(pl.id, pl.name, smartTracks(pl.id), "user")));
  wall.append(newPlaylistUnit());

  const newBtn = $("plNewTop");
  if (newBtn) newBtn.addEventListener("click", () => openPlaylistModal("新建歌单", "", v => createPlaylist(v, null)));
  const sort = $("plSort");
  if (sort) sort.addEventListener("change", () => {
    state.playlistSort = ["recent", "name", "tracks", "created"].includes(sort.value) ? sort.value : "recent";
    save();
    renderPlaylists();
  });
  const filter = $("plFilter");
  const applyFilter = () => {
    const q = playlistFilter.trim().toLowerCase();
    let shown = 0;
    const feature = root.querySelector(".pl-feature-shelf");
    if (feature) {
      const match = !q || (feature.dataset.name || "").toLowerCase().includes(q);
      feature.hidden = !match;
      if (match) shown++;
    }
    wall.querySelectorAll(".pl-unit").forEach(unit => {
      const match = !q || (unit.dataset.name || "").toLowerCase().includes(q);
      unit.hidden = !match;
      if (match) shown++;
    });
    const none = $("plNoMatch");
    if (none) none.hidden = shown > 0;
  };
  if (filter) {
    filter.addEventListener("input", () => {
      playlistFilter = filter.value;
      applyFilter();
    });
    applyFilter();
  }
  root.querySelectorAll(".pl-menu button").forEach(b => b.addEventListener("click", () => {
    const menu = root.querySelector(".pl-tools-menu");
    if (menu) menu.open = false;
  }));
}
function renderPlaylistDetail(id) {
  const root = $("playlistsRoot");
  const smart = ["daily", "hot", "liked", "recent"].includes(id);
  const user = smart ? null : state.playlists.find(p => p.id === id);
  if (!smart && !user) { state.playlistOpen = null; renderPlaylists(); return; }
  const tracks = smartTracks(id);
  const name = id === "daily" ? "每日推荐"
    : id === "liked" ? "我喜欢的音乐"
    : id === "recent" ? "最近播放"
    : id === "hot" ? currentChartName()
    : user.name;
  const seen = state.playlistSeen && state.playlistSeen[id];
  let metaText = "";
  if (id === "daily") metaText = tracks.length + " 首 · 今日更新" + (dailyState.stale ? " · 缓存" : "");
  else if (id === "hot") metaText = tracks.length + " 首 · 今日榜单";
  else if (id === "liked") metaText = tracks.length + " 首 · 你点过心的唱片";
  else if (id === "recent") metaText = tracks.length + " 首 · 最近播放";
  else {
    metaText = tracks.length + " 首 · " + fmtTotalDuration(tracks);
    if (user.createdAt) metaText += " · 创建于 " + new Date(user.createdAt).toLocaleDateString("zh-CN");
    metaText += seen ? " · 上次播放 " + relativeDay(seen) : " · 还没播放过";
  }
  root.innerHTML = "";
  const detail = document.createElement("div");
  detail.className = "pl-detail";
  detail.innerHTML = `
    <div class="pl-detail-top">
      <button class="ds-back" id="plBack" type="button">‹ 全部歌单</button>
      <div class="pl-detail-actions">
        ${user ? '<button class="pbtn" id="plRename" type="button">重命名</button><button class="pbtn" id="plDelete" type="button">删除</button>' : ""}
        ${id === "daily" ? '<button class="pbtn" id="plRefresh" type="button">刷新今日</button>' : ""}
        <button class="pbtn primary" id="plPlayAll" type="button"${tracks.length ? "" : " disabled"}>▶ 播放全部</button>
        <button class="pbtn" id="plShuffle" type="button"${tracks.length ? "" : " disabled"}>随机播放</button>
      </div>
    </div>
    <div class="pl-detail-hero">
      <div class="pl-detail-title-row"><h1 id="plDetailName"></h1><span class="pl-detail-kind">${smart ? "常驻货架" : "我的货架"}</span></div>
      <p class="pl-detail-meta" id="plDetailMeta"></p>
      <div class="pl-detail-shelf" id="plDetailShelf"></div>
      <div class="pl-detail-plank" aria-hidden="true"><i class="pl-bracket l"></i><i class="pl-bracket r"></i></div>
    </div>
    <div class="pl-tracklist" id="plTrackList"></div>`;
  root.append(detail);
  detail.querySelector("#plDetailName").textContent = name;
  detail.querySelector("#plDetailMeta").textContent = metaText;
  const shelf = detail.querySelector("#plDetailShelf");
  if (tracks.length) {
    const visible = Math.min(tracks.length, 8);
    for (let i = 0; i < visible; i++) shelf.append(miniSleeve(tracks[i], i, tracks, id, "pl-detail-cover"));
    if (tracks.length > visible) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "pl-mini pl-mini-more pl-detail-more";
      more.innerHTML = `<b>+${tracks.length - visible}</b><span>全部</span>`;
      more.addEventListener("click", e => { e.stopPropagation(); $("plTrackList").scrollIntoView({ behavior: "smooth", block: "start" }); });
      shelf.append(more);
    }
  } else {
    const empty = document.createElement("div");
    empty.className = "pl-detail-empty-shelf";
    empty.innerHTML = "<span>空货架</span><em>去唱片墙上挑几张放上来</em>";
    shelf.append(empty);
  }
  const list = detail.querySelector("#plTrackList");
  if (tracks.length) {
    const head = document.createElement("div");
    head.className = "pl-track-head";
    head.innerHTML = "<span>#</span><span></span><span>曲目</span><span>专辑</span><span>时长</span><span></span>";
    list.append(head);
    tracks.forEach((r, i) => list.append(makeRow(r, { index: i + 1, removeFrom: user ? user.id : null })));
  } else if (id === "daily") {
    const empty = document.createElement("div");
    empty.className = "pl-daily-empty";
    if (dailyState.loading) {
      empty.innerHTML = "<span>正在取今日推荐…</span>";
    } else if (dailyState.needLogin) {
      empty.innerHTML = "<span>登录网易云后，这里会摆上今天的 30 首推荐。</span><button class='pbtn primary' id='plDailyLogin' type='button'>去登录</button>";
    } else if (dailyState.error) {
      empty.innerHTML = "<span>今日推荐暂时取不到。</span><button class='pbtn' id='plDailyRetry' type='button'>重试</button>";
    } else {
      empty.innerHTML = "<span>今天的推荐还没到货。</span><button class='pbtn' id='plDailyRetry' type='button'>再取一次</button>";
    }
    list.append(empty);
  } else {
    const empty = document.createElement("div");
    empty.className = "pl-detail-empty";
    empty.innerHTML = user
      ? "<span>这个货架还空着。</span><button class='pbtn' id='plGoCrate' type='button'>去货架挑几张</button>"
      : "<span>这个货架还空着。</span>";
    list.append(empty);
  }
  detail.querySelector("#plBack").onclick = () => { state.playlistOpen = null; renderPlaylists(); };
  const playAllBtn = detail.querySelector("#plPlayAll");
  if (playAllBtn) playAllBtn.onclick = () => playAll(tracks, id);
  const shuffleBtn = detail.querySelector("#plShuffle");
  if (shuffleBtn) shuffleBtn.onclick = () => playAllShuffled(tracks, id);
  const refreshBtn = detail.querySelector("#plRefresh");
  if (refreshBtn) refreshBtn.onclick = () => ensureDaily(true);
  const loginBtn = detail.querySelector("#plDailyLogin");
  if (loginBtn) loginBtn.onclick = openNetease;
  const retryBtn = detail.querySelector("#plDailyRetry");
  if (retryBtn) retryBtn.onclick = () => ensureDaily(true);
  const goCrate = detail.querySelector("#plGoCrate");
  if (goCrate) goCrate.onclick = () => setView("shelf");
  if (user) {
    detail.querySelector("#plRename").onclick = () => openPlaylistModal("重命名歌单", user.name, v => {
      const n = v.trim();
      if (!n) return;
      user.name = n;
      save();
      renderPlaylists();
      toast("已重命名");
    });
    detail.querySelector("#plDelete").onclick = () => {
      if (!confirm("删除「" + user.name + "」？只会删除歌单，不会删除本地唱片。")) return;
      state.playlists = state.playlists.filter(p => p.id !== user.id);
      if (state.playlistSeen) delete state.playlistSeen[user.id];
      state.playlistOpen = null;
      save();
      renderPlaylists();
      toast("已删除歌单");
    };
  }
  markPlayingRows();
}
function renderDailyStrip() {
  const el = $("dailyStrip");
  if (!el) return;
  if (!dailyState.items.length) {
    el.hidden = true;
    el.innerHTML = "";
    return;
  }
  el.hidden = false;
  const items = dailyState.items;
  el.innerHTML = `<div class="daily-strip-head"><span class="daily-stamp">今日推荐</span><span class="daily-strip-meta">${items.length} 首 · 来自网易云${dailyState.stale ? " · 缓存" : ""}</span><span class="spacer"></span><button class="pbtn" id="dailyOpen" type="button">打开货架</button></div><div class="daily-strip-shelf" id="dailyShelf"></div><div class="daily-strip-plank" aria-hidden="true"><i></i><i></i></div>`;
  const shelf = $("dailyShelf");
  items.slice(0, 10).forEach((r, i) => shelf.append(miniSleeve(r, i, items, "daily", "daily-cover")));
  const open = $("dailyOpen");
  if (open) open.onclick = openDailyPlaylist;
}
function openDailyPlaylist() {
  if (!dailyState.items.length) {
    setView("playlists");
    ensureDaily();
    return;
  }
  state.playlistOpen = "daily";
  setView("playlists", { keepPlaylist: true });
}
function createPlaylist(name, pendingCat) {
  name = (name || "").trim();
  if (!name) return;
  if (pendingCat) rememberRecord(recByCat(pendingCat));
  const pl = { id: "pl-" + Date.now() + "-" + Math.floor(Math.random() * 999), name, cats: pendingCat ? [pendingCat] : [], createdAt: Date.now() };
  state.playlists.push(pl);
  save();
  toast("已创建「" + name + "」");
  if (state.view === "playlists") { state.playlistOpen = pl.id; renderPlaylists(); }
}
function addToPlaylist(plid, cat) {
  const pl = state.playlists.find(p => p.id === plid);
  if (!pl) return;
  rememberRecord(recByCat(cat));
  if (!pl.cats.includes(cat)) pl.cats.push(cat);
  save();
  toast("已加入「" + pl.name + "」");
  if (state.view === "playlists") renderPlaylists();
}
function removeFromPlaylist(plid, cat) {
  const pl = state.playlists.find(p => p.id === plid);
  if (!pl) return;
  pl.cats = pl.cats.filter(c => c !== cat);
  save(); renderPlaylists(); toast("已移出歌单");
}
function playAll(tracks, id) {
  if (!tracks.length) { toast("歌单是空的"); return; }
  state.queue = tracks.slice(1).map(r => r.cat);
  save();
  markPlaylistSeen(id);
  renderQueue();
  playRecord(tracks[0]);
}

/* ---------- backup (phone-compatible shape) ---------- */
function recToMusicItem(rec) {
  const m = metaOf(rec);
  return { id: rec.songId || rec.cat, platform: rec.platform || "almusic", artist: m.artist, title: rec.title, duration: rec.dur, album: m.album, artwork: rec.cover, url: "" };
}
function makeBackupSheet(id, title, cats) {
  const items = cats.map(recByCat).filter(Boolean);
  return { id, title, platform: "local", artist: "AL Music", coverImg: items[0] ? items[0].cover : "", artwork: items[0] ? items[0].cover : "", worksNum: items.length, musicList: items.map(recToMusicItem) };
}
function buildBackup() {
  const sheets = [];
  if (state.favorites.length) sheets.push(makeBackupSheet("liked", "我喜欢的音乐", state.favorites));
  state.playlists.forEach(pl => sheets.push(makeBackupSheet(pl.id, pl.name, pl.cats)));
  return JSON.stringify({ musicSheets: sheets, plugins: [] }, null, 2);
}
function exportBackup() {
  const payload = buildBackup();
  const blob = new Blob([payload], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "AL-Music-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("已导出备份 JSON");
}
function importBackup(text) {
  const data = JSON.parse(text);
  const sheets = Array.isArray(data.musicSheets) ? data.musicSheets : [];
  let sheetsAdded = 0, matched = 0, skipped = 0;
  sheets.forEach(sh => {
    const name = String(sh.title || "导入歌单").trim();
    const cats = [];
    (sh.musicList || []).forEach(item => {
      const title = String(item.title || "").trim();
      const artist = String(item.artist || "").trim();
      let rec = RECORDS.find(r => r.title === title) ||
        RECORDS.find(r => title && r.title.includes(title)) ||
        (artist ? RECORDS.find(r => metaOf(r).artist === artist && r.title === title) : null);
      if (!rec && item.id && /网易云/.test(String(item.platform || ""))) {
        const cat = "wy-" + item.id;
        rec = state.importedTracks[cat] || trackFromNetease({ id: item.id, platform: item.platform, title, artist, album: item.album || "", duration: item.duration, artwork: item.artwork });
        state.importedTracks[rec.cat] = rec;
      }
      if (rec) { if (!cats.includes(rec.cat)) cats.push(rec.cat); matched++; }
      else skipped++;
    });
    if (name === "我喜欢的音乐") {
      cats.forEach(c => { if (!state.favorites.includes(c)) state.favorites.push(c); });
      return;
    }
    if (name === "最近播放") return;
    let pl = state.playlists.find(p => p.name === name);
    if (!pl) { pl = { id: "pl-" + Date.now() + "-" + sheetsAdded, name, cats: [] }; state.playlists.push(pl); sheetsAdded++; }
    cats.forEach(c => { if (!pl.cats.includes(c)) pl.cats.push(c); });
  });
  save(); updateFav(); renderPlaylists(); renderLiked();
  toast(`导入完成：新增 ${sheetsAdded} 个歌单，匹配 ${matched} 首${skipped ? "，跳过 " + skipped + " 首" : ""}`);
}

/* ---------- NetEase account / playlist import ---------- */
let neQrTimer = null;
let neQrGen = 0;
const NE_HINT_DEFAULT = "扫码登录后，可一键导入你的网易云歌单；登录 Cookie 只保存在本机应用数据目录。";
let neteaseExpired = false;
function markNeteaseExpired() {
  neteaseExpired = true;
  const banner = $("neExpired");
  if (banner) banner.hidden = false;
  if (!window.__neExpiredToast) {
    window.__neExpiredToast = true;
    toast("网易云登录已失效，请在账号页重新登录");
  }
}
function clearNeteaseExpired() {
  neteaseExpired = false;
  window.__neExpiredToast = false;
  const banner = $("neExpired");
  if (banner) banner.hidden = true;
}
function stopNeQrPolling() {
  neQrGen++;
  clearTimeout(neQrTimer);
  neQrTimer = null;
}
async function apiFetch(path, opts) {
  opts = opts || {};
  const headers = Object.assign({}, CLIENT_HEADERS, opts.headers || {});
  const res = await fetch(API + path, Object.assign({}, opts, { headers }));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || ("HTTP " + res.status));
    err.status = res.status;
    err.code = data.code;
    if (res.status === 401 && path.startsWith("/api/netease/") && !path.includes("/qr/") && !path.includes("/cookie")) markNeteaseExpired();
    throw err;
  }
  return data;
}
async function apiFetchTimeout(path, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms || 10000);
  try {
    const res = await fetch(API + path, { signal: ctrl.signal, cache: "no-store", headers: CLIENT_HEADERS });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || ("HTTP " + res.status));
      err.status = res.status;
      err.code = data.code;
      if (res.status === 401 && path.startsWith("/api/netease/") && !path.includes("/qr/") && !path.includes("/cookie")) markNeteaseExpired();
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}
async function checkServer() {
  try {
    const res = await fetch(API + "/api/health", { cache: "no-store", headers: CLIENT_HEADERS });
    const data = await res.json();
    serverOnline = !!data.ok;
  } catch (e) { serverOnline = false; }
  if (!serverOnline) updateQualityBadge(null);
}
function trackFromNetease(item) {
  const cat = "wy-" + item.id;
  const artist = item.artist || "未知歌手";
  return {
    cat,
    songId: String(item.id),
    platform: item.platform || "网易云音乐自建",
    title: item.title || "未知曲目",
    artist: artist + (item.album ? " · " + item.album : ""),
    short: artist,
    album: item.album || "",
    albumId: String(item.albumId || ""),
    artistId: String(item.artistId || ""),
    dur: Number(item.duration) || 0,
    cover: item.artwork || ""
  };
}
function saveShelfCache(name) {
  try {
    localStorage.setItem(SHELF_KEY, JSON.stringify({
      name: name || state.chartName || "热歌榜",
      chartId: state.chartId || "3778678",
      chartName: state.chartName || name || "热歌榜",
      updatedAt: Date.now(),
      records: RECORDS,
      known: Object.values(KNOWN_RECORDS)
    }));
  } catch (e) {}
}
function migrateShelfState() {
  const valid = cat => RECORDS.some(r => r.cat === cat) || !!KNOWN_RECORDS[cat] || !!state.importedTracks[cat];
  if (!playing && !RECORDS.some(r => r.cat === state.currentCat)) state.currentCat = RECORDS[0].cat;
  state.favorites = state.favorites.filter(valid);
  state.queue = state.queue.filter(valid);
  state.history = state.history.filter(valid);
  state.playlists.forEach(p => { p.cats = p.cats.filter(valid); });
  save();
}
let shelfLoading = false;
const DEFAULT_CHARTS = [
  { id: "3778678", name: "热歌榜" },
  { id: "3779629", name: "新歌榜" },
  { id: "19723756", name: "飙升榜" },
  { id: "2884035", name: "原创榜" }
];
let CHARTS = DEFAULT_CHARTS.slice();
function currentChartName() { return state.chartName || "热歌榜"; }
function chartPrefix(id) {
  return id === "3779629" ? "NEW" : id === "19723756" ? "RISE" : id === "2884035" ? "ORIG" : "HOT";
}
async function loadCharts() {
  try {
    const d = await apiFetchTimeout("/api/netease/charts", 8000);
    if (d.charts && d.charts.length) CHARTS = d.charts;
  } catch (e) {}
  renderChartPicker();
}
function renderChartPicker() {
  const box = $("chartPicker");
  if (!box) return;
  box.innerHTML = "";
  CHARTS.forEach(c => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chart-pick" + (c.id === state.chartId ? " on" : "");
    b.textContent = c.name.replace(/榜$/, "");
    b.title = c.name + (c.updateFrequency ? " · " + c.updateFrequency : "") + " · 参考网易云音源";
    b.setAttribute("aria-pressed", c.id === state.chartId ? "true" : "false");
    b.addEventListener("click", () => switchChart(c));
    box.append(b);
  });
}
function renderShelfLabels() {
  const name = currentChartName();
  const meta = $("shelfMeta");
  if (meta && !shelfLoading) meta.textContent = name + " · " + RECORDS.length + " 张 · 悬停翻看 · 右键更多";
  const foot = $("shelfFootNote");
  if (foot) foot.textContent = name + " · 真实音源 · 点击即播";
}
async function switchChart(chart) {
  if (chart.id === state.chartId) return;
  if (shelfLoading) { toast("正在换榜，稍等一下"); return; }
  const prev = { id: state.chartId, name: state.chartName };
  state.chartId = chart.id;
  state.chartName = chart.name;
  save();
  renderChartPicker();
  const ok = await refreshShelf();
  if (!ok) {
    state.chartId = prev.id;
    state.chartName = prev.name;
    save();
    renderChartPicker();
    renderShelfLabels();
    toast("换榜失败，已保留" + prev.name);
  } else {
    toast("已换成" + chart.name);
  }
}
async function fetchChartWithRetry(id) {
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await apiFetchTimeout("/api/netease/playlist?id=" + encodeURIComponent(id || state.chartId), 12000);
    } catch (e) {
      lastError = e;
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 800));
    }
  }
  throw lastError || new Error("chart unavailable");
}
async function refreshShelf() {
  if (shelfLoading) return false;
  shelfLoading = true;
  const meta = $("shelfMeta");
  let name = currentChartName();
  if (meta) meta.textContent = "正在载入" + name + "…";
  try {
    const d = await fetchChartWithRetry(state.chartId);
    const seen = new Set();
    const items = [];
    for (const it of d.items || []) {
      if (!it || !it.id || !it.title) continue;
      const id = String(it.id);
      if (seen.has(id)) continue;
      seen.add(id);
      items.push(it);
      if (items.length >= 18) break;
    }
    if (items.length < 6) throw new Error("榜单数据不足");
    const prefix = chartPrefix(state.chartId);
    const mapped = items.map((item, i) => {
      const r = trackFromNetease(item);
      r.catalog = prefix + "-" + String(i + 1).padStart(2, "0");
      if (!r.cover) r.cover = fallbackCover(i);
      return r;
    });
    while (mapped.length < 18) {
      const f = CURATED_RECORDS[mapped.length % CURATED_RECORDS.length];
      mapped.push(Object.assign({}, f, { catalog: f.cat }));
    }
    indexRecords(mapped);
    RECORDS = mapped.slice(0, 18);
    indexRecords(RECORDS);
    if (d.name && d.name !== state.chartName) {
      state.chartName = d.name;
      save();
      renderChartPicker();
    }
    name = currentChartName();
    migrateShelfState();
    const hadCache = !!shelfCache;
    saveShelfCache(d.name || name);
    shelfCache = loadShelfCache();
    if (!playing) {
      currentRec = recByCat(state.currentCat) || RECORDS[0];
      updateNowPlaying(currentRec);
    }
    updateProgress();
    renderWall();
    renderBSide();
    renderCrate();
    renderQueue();
    renderLiked();
    renderRecent();
    renderPlaylists();
    renderSearch();
    markPlayingRows();
    if (meta) meta.textContent = name + " · 18 张 · 悬停翻看 · 右键更多";
    const foot = $("shelfFootNote");
    if (foot) foot.textContent = name + " · 真实音源 · 点击即播";
    if (!hadCache) toast(name + "已更新 · " + (d.name || name));
    return true;
  } catch (e) {
    const hasCache = !!(shelfCache && shelfCache.records && shelfCache.records.length >= 18);
    if (meta) meta.textContent = hasCache ? name + " · 离线缓存 · 音源未连接" : "离线陈列 · 18 张 · 音源未连接";
    const foot = $("shelfFootNote");
    if (foot) foot.textContent = hasCache ? "已载入上次的" + (shelfCache.chartName || "榜单") + "缓存" : "音源服务未连接，当前为离线陈列";
    return false;
  } finally {
    shelfLoading = false;
  }
}
async function importNeteasePlaylist(pl) {
  const data = await apiFetch("/api/netease/playlist?id=" + encodeURIComponent(pl.id));
  const cats = [];
  (data.items || []).forEach(item => {
    const rec = trackFromNetease(item);
    state.importedTracks[rec.cat] = rec;
    cats.push(rec.cat);
  });
  let target = state.playlists.find(p => p.name === data.name);
  if (!target) {
    target = { id: "pl-" + Date.now() + "-" + Math.floor(Math.random() * 999), name: data.name, cats: [] };
    state.playlists.push(target);
  }
  cats.forEach(c => { if (!target.cats.includes(c)) target.cats.push(c); });
  save();
  return cats.length;
}
function neShow(loggedIn) {
  $("neLoggedOut").hidden = loggedIn;
  $("neLoggedIn").hidden = !loggedIn;
}
function renderNeAccount(acc) {
  if (!acc) { neShow(false); return; }
  neShow(true);
  $("neName").textContent = acc.nickname || "网易云用户";
  $("neUid").textContent = "UID " + (acc.uid || "");
  if (acc.avatar) $("neAvatar").src = acc.avatar;
}
async function openNetease() {
  openDialog("neMask", () => $("neClose"));
  $("neHint").textContent = NE_HINT_DEFAULT;
  $("neQrWrap").hidden = true;
  $("neQr").hidden = true;
  $("neQr").removeAttribute("src");
  $("neQrLoading").hidden = false;
  $("neLoginBtn").disabled = false;
  $("neLoginBtn").textContent = "生成登录二维码";
  try {
    const me = await apiFetch("/api/netease/me");
    if (me.account) { clearNeteaseExpired(); renderNeAccount(me.account); await loadNePlaylists(); }
    else {
      if (me.expired) markNeteaseExpired();
      neShow(false);
      $("neQrWrap").hidden = true;
    }
  } catch (e) {
    neShow(false);
    $("neHint").textContent = "音源服务未启动，请先运行 desktop/server（npm start）。";
  }
}
async function startNeQr() {
  const wrap = $("neQrWrap"), img = $("neQr"), loading = $("neQrLoading"), status = $("neQrStatus"), btn = $("neLoginBtn"), hint = $("neHint");
  wrap.hidden = false;
  img.hidden = true;
  img.removeAttribute("src");
  loading.hidden = false;
  status.textContent = "正在生成二维码…";
  hint.textContent = NE_HINT_DEFAULT;
  btn.disabled = true;
  stopNeQrPolling();
  try {
    const d = await apiFetch("/api/netease/qr/new");
    if (!d.qr) throw new Error("二维码为空");
    img.src = d.qr;
    img.hidden = false;
    loading.hidden = true;
    status.textContent = "请用网易云音乐 App 扫码";
    btn.textContent = "刷新二维码";
    let pollErrors = 0;
    let verifyShown = false;
    const gen = ++neQrGen;
    const alive = () => gen === neQrGen;
    const schedule = ms => {
      if (!alive()) return;
      clearTimeout(neQrTimer);
      neQrTimer = setTimeout(tick, ms);
    };
    async function tick() {
      if (!alive()) return;
      try {
        const r = await apiFetch("/api/netease/qr/poll?key=" + encodeURIComponent(d.key));
        if (!alive()) return;
        pollErrors = 0;
        if (r.code === 803) {
          stopNeQrPolling();
          let acc = r.account;
          if (!acc || !acc.uid) {
            try { const me = await apiFetch("/api/netease/me"); if (me.account) acc = me.account; } catch (e) {}
          }
          if (!acc) acc = { nickname: "网易云用户", uid: "" };
          clearNeteaseExpired();
          resetDaily();
          if (state.view === "playlists" || state.view === "shelf") ensureDaily(true);
          $("neQrStatus").textContent = "登录成功";
          hint.textContent = NE_HINT_DEFAULT;
          renderNeAccount(acc);
          await loadNePlaylists();
          toast("登录成功 · " + (acc.nickname || "网易云用户"));
          return;
        }
        if (r.code === 800) {
          stopNeQrPolling();
          $("neQrStatus").textContent = "二维码已过期，请重新生成";
          return;
        }
        if (r.code === 8821) {
          if (r.verify && r.verify.qr) {
            if (img.getAttribute("src") !== r.verify.qr) img.src = r.verify.qr;
            img.hidden = false;
            loading.hidden = true;
            verifyShown = true;
            status.textContent = "账号需要安全验证：请用网易云 App 再扫一次";
            hint.textContent = "手机上的「授权成功」只是第一步。网易云要求完成安全验证：请扫描上方验证二维码，按手机提示完成验证，完成后本窗口会自动登录。";
            schedule(3500);
          } else {
            verifyShown = true;
            stopNeQrPolling();
            status.textContent = "网易云限制当前扫码登录方式";
            hint.textContent = "网易云返回 8821「请切换其他登录方式或升级新版本再试」。请展开下方「手动粘贴 Cookie 登录」，或在手机 App 退出重登后点「刷新二维码」。";
            $("neCookieBox").open = true;
          }
          return;
        }
        if (r.code === 802) {
          status.textContent = verifyShown ? "等待完成安全验证…" : "已扫码，请在手机上确认";
        } else if (r.code === 801) {
          status.textContent = verifyShown ? "等待完成安全验证…" : "等待扫码…";
        }
        schedule(verifyShown ? 4000 : 3000);
      } catch (e) {
        if (!alive()) return;
        pollErrors++;
        if (pollErrors >= 3) status.textContent = "状态查询失败，正在重试…";
        schedule(5000);
      }
    }
    schedule(0);
  } catch (e) {
    loading.hidden = true;
    img.hidden = true;
    status.textContent = "二维码生成失败：" + e.message;
    $("neHint").textContent = "二维码生成失败：" + e.message;
  } finally {
    btn.disabled = false;
  }
}
async function loginWithCookie() {
  const input = $("neCookieInput"), btn = $("neCookieBtn");
  const raw = (input.value || "").trim();
  if (!raw) { toast("先粘贴 MUSIC_U 开头的 Cookie"); input.focus(); return; }
  btn.disabled = true;
  btn.textContent = "正在验证…";
  try {
    const d = await apiFetch("/api/netease/cookie", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cookie: raw })
    });
    const acc = d.account || { nickname: "网易云用户", uid: "" };
    stopNeQrPolling();
    clearNeteaseExpired();
    resetDaily();
    if (state.view === "playlists" || state.view === "shelf") ensureDaily(true);
    $("neQrWrap").hidden = true;
    $("neCookieBox").open = false;
    $("neHint").textContent = NE_HINT_DEFAULT;
    input.value = "";
    renderNeAccount(acc);
    await loadNePlaylists();
    toast("登录成功 · " + (acc.nickname || "网易云用户"));
  } catch (e) {
    toast("Cookie 登录失败：" + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "使用 Cookie 登录";
  }
}
async function openNeteaseWeb() {
  const core = tauriCore();
  try {
    if (core) await core.invoke("open_netease_web");
    else window.open("https://music.163.com", "_blank");
  } catch (e) {
    try { window.open("https://music.163.com", "_blank"); } catch (err) { toast("请在浏览器打开 music.163.com"); }
  }
}
async function pasteCookieFromClipboard() {
  try {
    const text = await navigator.clipboard.readText();
    if (!text || !text.trim()) throw new Error("剪贴板为空");
    $("neCookieInput").value = text.trim();
    toast("已从剪贴板粘贴 Cookie");
  } catch (e) {
    $("neCookieInput").focus();
    toast("无法读取剪贴板，请手动粘贴");
  }
}
async function loadNePlaylists() {
  try {
    const d = await apiFetch("/api/netease/playlists");
    const box = $("nePlaylists");
    box.innerHTML = "";
    (d.playlists || []).forEach(pl => {
      const row = document.createElement("label");
      row.className = "ne-pl";
      row.innerHTML = `<input type="checkbox" checked value="${escHtml(pl.id)}"><img src="${escHtml(pl.cover || "")}" alt=""><span><b></b><em></em></span>`;
      row.querySelector("b").textContent = pl.name;
      row.querySelector("em").textContent = (pl.trackCount || 0) + " 首";
      box.append(row);
    });
    toast("已读取 " + (d.playlists || []).length + " 个歌单");
  } catch (e) {
    toast("读取歌单失败：" + e.message);
  }
}
async function importSelectedNetease() {
  const ids = Array.from(document.querySelectorAll("#nePlaylists input:checked")).map(i => i.value);
  if (!ids.length) { toast("先勾选要导入的歌单"); return; }
  let total = 0, done = 0;
  for (const id of ids) {
    try { total += await importNeteasePlaylist({ id }); done++; }
    catch (e) { toast("导入失败：" + e.message); }
  }
  renderPlaylists(); renderSearch(); renderLiked();
  toast(`已导入 ${done} 个歌单 · ${total} 首`);
}

/* ---------- online update ---------- */
let updateStatus = { currentVersion: "", state: "idle", manifest: null, bytesWritten: 0, totalBytes: 0, error: "", checkedAt: 0 };
let updatePollTimer = null;
let updateAutoInstall = false;

function fmtBytes(n) {
  const v = Number(n) || 0;
  if (v >= 1073741824) return (v / 1073741824).toFixed(2) + " GB";
  if (v >= 1048576) return Math.round(v / 1048576) + " MB";
  if (v >= 1024) return Math.round(v / 1024) + " KB";
  return v + " B";
}
function updatePct() {
  const total = Number(updateStatus.totalBytes) || (updateStatus.manifest && updateStatus.manifest.sizeBytes) || 0;
  const written = Number(updateStatus.bytesWritten) || 0;
  return total > 0 ? Math.max(0, Math.min(100, Math.round(written / total * 100))) : 0;
}
function stopUpdatePolling() {
  if (updatePollTimer) {
    clearInterval(updatePollTimer);
    updatePollTimer = null;
  }
}
function startUpdatePolling() {
  if (updatePollTimer) return;
  updatePollTimer = setInterval(async () => {
    try { updateStatus = await apiFetch("/api/update/status"); }
    catch (e) { return; }
    renderUpdatePanel();
    if (updateStatus.state === "ready") {
      stopUpdatePolling();
      if (updateAutoInstall) {
        updateAutoInstall = false;
        installUpdateNow();
      }
    } else if (["idle", "error", "latest", "available"].includes(updateStatus.state)) {
      stopUpdatePolling();
    }
  }, 600);
}
async function refreshUpdateStatus() {
  try { updateStatus = await apiFetch("/api/update/status"); }
  catch (e) {
    updateStatus = Object.assign({}, updateStatus, { state: "error", error: "音源服务未启动" });
  }
  renderUpdatePanel();
  return updateStatus;
}
function notifyUpdate(manifest) {
  if (!manifest || !manifest.version) return;
  if (state.updateNotifiedVersion === manifest.version) return;
  state.updateNotifiedVersion = manifest.version;
  save();
  toast("发现新版本 " + manifest.version + " · 设置 → 更新");
}
async function checkUpdate(manual) {
  if (manual) toast("正在检查更新…");
  try {
    const d = await apiFetchTimeout("/api/update/check", 15000);
    updateStatus = d;
    renderUpdatePanel();
    if (d.state === "available") {
      if (manual) toast("发现新版本 " + d.manifest.version);
      notifyUpdate(d.manifest);
    } else if (d.state === "latest") {
      if (manual) toast("已是最新版本 " + (d.currentVersion || ""));
    } else if (d.state === "error" && manual) {
      toast(d.error || "检查更新失败");
    }
    return d;
  } catch (e) {
    if (manual) toast("检查更新失败：" + e.message);
    return null;
  }
}
async function startUpdateDownload() {
  updateAutoInstall = true;
  try {
    updateStatus = await apiFetch("/api/update/download", { method: "POST" });
    renderUpdatePanel();
    startUpdatePolling();
  } catch (e) {
    updateAutoInstall = false;
    toast("开始下载失败：" + e.message);
  }
}
async function cancelUpdateDownload() {
  updateAutoInstall = false;
  stopUpdatePolling();
  try { updateStatus = await apiFetch("/api/update/cancel", { method: "POST" }); }
  catch (e) {}
  renderUpdatePanel();
}
async function installUpdateNow() {
  try {
    updateStatus = await apiFetch("/api/update/install", { method: "POST" });
    renderUpdatePanel();
    toast("正在安装更新，应用即将重启…");
    const core = tauriCore();
    setTimeout(() => {
      if (core) core.invoke("window_quit").catch(() => {});
      else toast("安装器已启动，请手动关闭应用完成更新");
    }, 300);
  } catch (e) {
    updateAutoInstall = false;
    toast("安装失败：" + e.message);
    await refreshUpdateStatus();
  }
}
function toggleAutoUpdateCheck() {
  state.updateAutoCheck = state.updateAutoCheck === false;
  save();
  renderUpdatePanel();
  toast(state.updateAutoCheck ? "已开启启动时检查更新" : "已关闭启动时检查更新");
}
function renderUpdatePanel() {
  const root = $("updateRoot");
  if (!root) return;
  const current = updateStatus.currentVersion || "—";
  const m = updateStatus.manifest;
  const st = updateStatus.state || "idle";
  const labels = {
    idle: "尚未检查",
    checking: "检查中…",
    latest: "已是最新",
    available: "发现新版本",
    downloading: "下载中",
    verifying: "校验安装包…",
    ready: "已下载，准备安装",
    installing: "正在安装…",
    error: updateStatus.error || "检查失败"
  };
  let statusText = labels[st] || st;
  if (st === "downloading") statusText = "下载中 " + updatePct() + "%";
  const busy = ["checking", "downloading", "verifying", "installing"].includes(st);
  const pct = updatePct();
  let card = "";
  if (m && ["available", "downloading", "verifying", "ready", "installing", "error"].includes(st)) {
    const notes = (m.changeLog || []).map(x => `<li>${escHtml(x)}</li>`).join("");
    let action = "";
    if (st === "available") action = `<button class="pbtn primary" id="updDownload">下载并安装</button>`;
    else if (st === "error") action = updateStatus.downloaded
      ? `<button class="pbtn primary" id="updInstall">安装并重启</button>`
      : `<button class="pbtn primary" id="updDownload">下载并安装</button>`;
    else if (st === "downloading") action = `<button class="pbtn" id="updCancel">取消下载</button>`;
    else if (st === "ready") action = `<button class="pbtn primary" id="updInstall">安装并重启</button>`;
    else if (st === "verifying") action = `<button class="pbtn" disabled>校验中…</button>`;
    else if (st === "installing") action = `<button class="pbtn" disabled>正在安装…</button>`;
    const bar = st === "downloading" || st === "verifying"
      ? `<div class="upd-progress"><div class="upd-bar"><i></i></div><span>${st === "verifying" ? "校验中…" : pct + "%"}</span></div>`
      : "";
    card = `<div class="upd-card">
      <div class="upd-head"><b>新版本 ${escHtml(m.version)}</b><span>${fmtBytes(m.sizeBytes)}</span></div>
      ${notes ? `<ul class="upd-list">${notes}</ul>` : ""}
      ${bar}
      ${action ? `<div class="upd-actions">${action}</div>` : ""}
    </div>`;
  }
  root.innerHTML = `
    <div class="cache-row"><span>当前版本</span><b>${escHtml(current)}</b><button class="pbtn" id="updCheck"${busy ? " disabled" : ""}>检查更新</button></div>
    <div class="cache-row"><span>更新状态</span><b>${escHtml(statusText)}</b><button class="pbtn" id="updAuto">${state.updateAutoCheck === false ? "开启自动检查" : "关闭自动检查"}</button></div>
    ${card}
    <p class="set-note">更新包来自魔搭社区（ModelScope），下载后校验 SHA-256，再静默安装并自动重启。歌单、许可证与登录态不受影响。</p>`;
  const updBar = root.querySelector(".upd-bar i");
  if (updBar) updBar.style.width = (st === "verifying" ? 100 : pct) + "%";
  const check = $("updCheck");
  if (check) check.onclick = () => checkUpdate(true);
  const auto = $("updAuto");
  if (auto) auto.onclick = toggleAutoUpdateCheck;
  const dl = $("updDownload");
  if (dl) dl.onclick = startUpdateDownload;
  const cancel = $("updCancel");
  if (cancel) cancel.onclick = cancelUpdateDownload;
  const inst = $("updInstall");
  if (inst) inst.onclick = installUpdateNow;
  const verEl = $("setVersion");
  if (verEl) verEl.textContent = "AL Music " + (current === "—" ? "" : current + " ") + "· 与手机 AL Music 备份互通";
  const headVer = $("setHeadVer");
  if (headVer) headVer.textContent = current === "—" ? "本地优先" : current + " · 本地优先";
}

/* ---------- settings ---------- */
function renderSettings() {
  const root = $("settingsRoot");
  const qs = [["auto", "自动"], ["master", "母带"], ["super", "无损"], ["high", "320K"], ["standard", "128K"]];
  const windowGroup = tauriCore() ? `
    <div class="set-group"><h3>窗口</h3><p>关闭窗口时可以留在托盘继续播放，也可以直接退出；选「每次询问」会在关闭时弹出小窗确认。迷你播放器会缩成 360 × 116 的小窗并置顶。</p>
      <div class="cache-row"><span>窗口置顶</span><b id="topState">检测中…</b><button class="pbtn" id="setTop">切换</button></div>
      <div class="cache-row"><span>迷你播放器</span><b>360 × 116 · 置顶</b><button class="pbtn" id="setMiniMode">打开</button></div>
      <div class="cache-row"><span>桌面人偶</span><b>${petSizeSpec().label} · ${petSizeSpec().w} × ${petSizeSpec().h} · 透明置顶</b><button class="pbtn" id="setPetMode">${state.pet ? "收起" : "打开"}</button></div>
      <div class="quality-opts cache-limits">${PET_SIZES.map(s => `<button class="qopt ${state.petSize === s.id ? "on" : ""}" data-petsize="${s.id}">${s.label} ${s.w}×${s.h}</button>`).join("")}</div>
      <div class="cache-row"><span>关闭窗口</span><select id="setCloseBehavior" class="set-select" aria-label="关闭窗口时的行为">
        <option value="ask"${state.closeBehavior === "ask" || !state.closeBehavior ? " selected" : ""}>每次询问</option>
        <option value="tray"${state.closeBehavior === "tray" ? " selected" : ""}>隐藏到托盘</option>
        <option value="exit"${state.closeBehavior === "exit" ? " selected" : ""}>直接退出</option>
      </select></div>
      <p class="set-note">桌面人偶是独立透明置顶小窗，只显示鲸鱼娘与悬停控制；歌名气泡、播放/上一首/下一首/喜欢都在人偶上操作。人偶模型：小肥鱼 / 狐宫静 · CC BY-NC-SA 4.0（非商业同人素材）· Live2D Cubism Core</p>
    </div>` : "";
  root.innerHTML = `
    <div class="shelf-head"><h2>SETTINGS</h2><span id="setHeadVer">${updateStatus.currentVersion ? escHtml(updateStatus.currentVersion) + " · 本地优先" : "本地优先"}</span></div>
    <div class="set-group"><h3>音质</h3><p>播放网易云曲目时的音质上限；源不可用会自动向下兼容。</p>
      <div class="quality-opts">${qs.map(([v, l]) => `<button class="qopt ${state.quality === v ? "on" : ""}" data-q="${v}">${l}</button>`).join("")}</div>
    </div>
    <div class="set-group"><h3>缓存管理</h3>
      <div class="cache-row"><span>音频缓存</span><b id="cacheAudio">读取中…</b><button class="pbtn" id="clearAudio">清理</button></div>
      <div class="cache-row"><span>缓存上限</span><b id="cacheLimitLabel">${fmtCacheLimit(state.cacheLimit)}</b></div>
      <div class="quality-opts cache-limits">${[128, 256, 512, 1024, 2048, 4096, 8192].map(mb => `<button class="qopt ${state.cacheLimit === mb ? "on" : ""}" data-limit="${mb}">${fmtCacheLimit(mb)}</button>`).join("")}</div>
      <div class="cache-row"><span>应用数据</span><b id="cacheApp">—</b><button class="pbtn" id="clearApp">重置</button></div>
      <p class="set-note">音频缓存由本地音源服务保存，上限可在 128MB–8GB 之间调整；超出上限会自动清理最旧的缓存。应用数据包含歌单、收藏、队列、设置与货架缓存。</p>
    </div>
    <div class="set-group"><h3>音源服务</h3>
      <div class="cache-row"><span>状态</span><b id="serverState">检测中…</b></div>
      <div class="cache-row"><span>网易云账号</span><b id="neState">未登录</b><button class="pbtn" id="setNeOpen">管理</button></div>
    </div>
    <div class="set-group"><h3>更新</h3><div id="updateRoot"></div></div>
    <div class="set-group"><h3>播放</h3>
      <div class="cache-row"><span>唱速</span><b>${state.speed} RPM</b></div>
      <div class="cache-row"><span>悬浮歌词</span><b>${state.floatLyrics ? "开启" : "关闭"}</b><button class="pbtn" id="setFloat">${state.floatLyrics ? "关闭" : "开启"}</button></div>
    </div>
    ${windowGroup}
    <div class="set-group"><h3>人偶记忆</h3>
      <div id="petMemoryBox">${petMemoryHtml()}</div>
      <div class="row"><button class="pbtn" id="clearPetMemory">清空记忆</button></div>
      <p class="set-note">只保存在本机，不上传；记录人偶在场时最近 30 天的播放与收藏，用来决定人偶夸谁、吐槽谁。</p>
    </div>
    <div class="set-group"><h3>手机联动</h3>
      <p>与手机端 AL Music 共用同一套备份格式。手机「设置 → 备份」导出的 JSON 可在这里直接导入；桌面端的歌单、收藏与最近播放也能导出回手机。</p>
      <div class="row"><button class="pbtn" id="setExportBackup">导出到手机</button><button class="pbtn" id="setImportBackup">从手机导入</button></div>
    </div>
    <div class="set-about" id="setVersion">AL Music ${escHtml(updateStatus.currentVersion || "")} · 与手机 AL Music 备份互通</div>`;
  root.querySelectorAll(".qopt[data-q]").forEach(b => b.addEventListener("click", () => {
    setQuality(b.dataset.q);
    renderSettings();
  }));
  root.querySelectorAll("[data-limit]").forEach(b => b.addEventListener("click", async () => {
    const mb = Number(b.dataset.limit);
    try {
      const d = await apiFetch("/api/cache/limit?mb=" + mb, { method: "POST" });
      state.cacheLimit = Math.round((d.limit || mb * 1048576) / 1048576);
      save();
      renderSettings();
      toast("缓存上限：" + fmtCacheLimit(state.cacheLimit));
    } catch (e) {
      toast("设置缓存上限失败：" + e.message);
    }
  }));
  root.querySelector("#clearAudio").addEventListener("click", async () => {
    try { await apiFetch("/api/cache/clear", { method: "POST" }); updateCacheStats(); toast("音频缓存已清理"); }
    catch (e) { toast("清理失败：" + e.message); }
  });
  root.querySelector("#clearApp").addEventListener("click", () => {
    if (confirm("确定重置本地数据？歌单、收藏、队列与设置都会清空。")) {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(SHELF_KEY);
      location.reload();
    }
  });
  root.querySelector("#setNeOpen").addEventListener("click", openNetease);
  root.querySelector("#setExportBackup").addEventListener("click", exportBackup);
  root.querySelector("#setImportBackup").addEventListener("click", () => $("importFile").click());
  root.querySelector("#setFloat").addEventListener("click", () => {
    setFloatLyrics(!state.floatLyrics);
    renderSettings();
  });
  const setTop = root.querySelector("#setTop");
  if (setTop) setTop.addEventListener("click", async () => {
    const core = tauriCore();
    if (!core) return;
    try {
      const on = await core.invoke("window_is_always_on_top");
      await core.invoke("window_set_always_on_top", { on: !on });
      await refreshWindowSettings();
      toast(on ? "已取消窗口置顶" : "窗口已置顶");
    } catch (e) { toast("切换窗口置顶失败"); }
  });
  const setMiniMode = root.querySelector("#setMiniMode");
  if (setMiniMode) setMiniMode.addEventListener("click", () => setMini(true));
  const setPetMode = root.querySelector("#setPetMode");
  if (setPetMode) setPetMode.addEventListener("click", async () => {
    await togglePet();
    renderSettings();
    toast(state.pet ? "桌面人偶已开启 · 悬停出控制" : "桌面人偶已收起");
  });
  root.querySelectorAll("[data-petsize]").forEach(b => b.addEventListener("click", () => {
    setPetSize(b.dataset.petsize);
    renderSettings();
    toast("人偶大小：" + petSizeSpec().label + " · " + petSizeSpec().w + " × " + petSizeSpec().h);
  }));
  const clearPetMemory = root.querySelector("#clearPetMemory");
  if (clearPetMemory) clearPetMemory.addEventListener("click", () => {
    if (!confirm("清空人偶最近 30 天的播放记忆？")) return;
    try { localStorage.removeItem(PET_DIALOGUE_KEY); } catch (e) {}
    const ev = window.__TAURI__ && window.__TAURI__.event;
    if (ev && typeof ev.emit === "function") ev.emit("pet-memory", { clear: true }).catch(() => {});
    renderSettings();
    toast("人偶记忆已清空");
  });
  const setClose = root.querySelector("#setCloseBehavior");
  if (setClose) setClose.addEventListener("change", () => {
    setCloseBehavior(setClose.value);
    toast(setClose.value === "ask" ? "关闭时每次询问" : setClose.value === "tray" ? "关闭后隐藏到托盘" : "关闭后直接退出");
  });
  refreshWindowSettings();
  updateCacheStats();
  loadServerState();
  refreshUpdateStatus();
}
async function refreshWindowSettings() {
  const stateEl = $("topState");
  if (!stateEl) return;
  const core = tauriCore();
  if (!core) { stateEl.textContent = "仅桌面版"; return; }
  try {
    const on = await core.invoke("window_is_always_on_top");
    stateEl.textContent = on ? "已置顶" : "关闭";
    const btn = $("setTop");
    if (btn) btn.textContent = on ? "取消置顶" : "置顶";
  } catch (e) { stateEl.textContent = "—"; }
}
async function updateCacheStats() {
  const audio = $("cacheAudio"), app = $("cacheApp");
  if (!audio) return;
  const bytes = new Blob([localStorage.getItem(SAVE_KEY) || "", localStorage.getItem(SHELF_KEY) || ""]).size;
  app.textContent = (bytes / 1024).toFixed(1) + " KB";
  try {
    const d = await apiFetch("/api/cache/stats");
    const limitMb = Math.round((d.limit || state.cacheLimit * 1048576) / 1048576);
    if (limitMb !== state.cacheLimit) { state.cacheLimit = limitMb; save(); }
    audio.textContent = (d.bytes / 1048576).toFixed(1) + " MB / " + fmtCacheLimit(limitMb) + " · " + d.count + " 首";
    const label = $("cacheLimitLabel");
    if (label) label.textContent = fmtCacheLimit(limitMb);
    document.querySelectorAll("[data-limit]").forEach(b => b.classList.toggle("on", Number(b.dataset.limit) === limitMb));
  } catch (e) { audio.textContent = "服务未启动"; }
}
async function loadServerState() {
  const st = $("serverState"), ne = $("neState");
  if (!st) return;
  try {
    const h = await apiFetch("/api/health");
    st.textContent = h.ok ? "在线 · 插件 " + (h.version || "") : "离线";
    const me = await apiFetch("/api/netease/me");
    ne.textContent = me.account ? me.account.nickname : "未登录";
  } catch (e) { st.textContent = "未启动"; }
}

/* ---------- liked / search ---------- */
function renderLiked() {
  const root = $("likedRoot");
  root.innerHTML = `<div class="shelf-head"><h2>我喜欢的音乐</h2><span>${state.favorites.length} 张</span></div><div class="list" id="likedList"></div>`;
  const list = $("likedList");
  const tracks = state.favorites.map(recByCat).filter(Boolean);
  if (!tracks.length) list.innerHTML = '<div class="empty">还没有喜欢的唱片。<br>在列表里点 ♥，或右键「喜欢」。</div>';
  else tracks.forEach((r, i) => list.append(makeRow(r, { index: i + 1 })));
  markPlayingRows();
}
function renderRecent() {
  const root = $("recentRoot");
  root.innerHTML = `<div class="shelf-head"><h2>最近播放</h2><span>${state.history.length} 张 · 按最近播放排序</span></div><div class="list" id="recentList"></div>`;
  const list = $("recentList");
  const tracks = state.history.map(recByCat).filter(Boolean);
  if (!tracks.length) list.innerHTML = '<div class="empty">还没有播放记录。</div>';
  else tracks.forEach((r, i) => list.append(makeRow(r, { index: i + 1 })));
  markPlayingRows();
}
function localPool() {
  const seen = new Set();
  return RECORDS.concat(Object.values(state.importedTracks || {})).filter(r => {
    if (!r || !r.cat || seen.has(r.cat)) return false;
    seen.add(r.cat);
    return true;
  });
}
function searchPool() {
  const seen = new Set();
  return localPool().concat(Object.values(REMOTE_INDEX)).filter(r => {
    if (!r || !r.cat || seen.has(r.cat)) return false;
    seen.add(r.cat);
    return true;
  });
}
let remoteResults = [];
let remoteAlbums = [];
let remoteArtists = [];
let remoteQuery = "";
let searchTab = "all";
let remotePage = 0;
let remoteEnds = { songs: true, albums: true, artists: true };
let remoteLoadingMore = false;
const searchCache = new Map();
const SEARCH_CACHE_TTL = 5 * 60 * 1000;
const SEARCH_HISTORY_KEY = "alrecords-search-history";
let searchHistory = [];
try {
  const raw = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || "[]");
  if (Array.isArray(raw)) searchHistory = raw.filter(x => typeof x === "string" && x.trim()).slice(0, 8);
} catch (e) {}
function saveSearchHistory() {
  try { localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(searchHistory)); } catch (e) {}
}
function addSearchHistory(q) {
  const value = String(q || "").trim();
  if (!value) return;
  searchHistory = [value].concat(searchHistory.filter(x => x.toLowerCase() !== value.toLowerCase())).slice(0, 8);
  saveSearchHistory();
}
let remoteState = "idle";
let searchTimer = null;
let searchSeq = 0;
function matchRecord(r, q) {
  return [r.title, r.artist, r.short, r.album, r.cat].join(" ").toLowerCase().includes(q);
}
const SEARCH_SUGGESTIONS = ["山丘", "陈粒", "万能青年旅店", "City of Stars"];
function searchSleeve(rec, opts) {
  opts = opts || {};
  const el = document.createElement("article");
  el.className = "search-rec" + (opts.remote ? " is-remote" : "") + (rec.cat === state.currentCat ? " playing" : "");
  el.dataset.cat = rec.cat;
  const liked = isFav(rec.cat);
  el.innerHTML = `<button type="button" class="sr-cover" data-act="play" aria-label="播放 ${escHtml(rec.title)}"><img src="${escHtml(rec.cover || fallbackCover(opts.index || 0))}" alt="" loading="lazy" decoding="async"><span class="sr-cat">${escHtml(catLabel(rec))}</span><span class="sr-source">${opts.remote ? "网易云" : "货架"}</span><span class="sr-play"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg></span></button><div class="sr-actions"><button type="button" data-act="queue" title="加入队列" aria-label="加入队列"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button><button type="button" class="sr-like ${liked ? "liked" : ""}" data-act="like" title="${liked ? "取消喜欢" : "喜欢"}" aria-label="${liked ? "取消喜欢" : "喜欢"}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M12 20.4S4.8 15.9 4.8 10.6A4.3 4.3 0 0 1 12 7.9a4.3 4.3 0 0 1 7.2 2.7c0 5.3-7.2 9.8-7.2 9.8z"/></svg></button><button type="button" data-act="more" title="更多" aria-label="更多"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg></button></div><div class="sr-meta"><b class="sr-title"></b><span class="sr-artist"></span><em class="sr-album"></em></div>`;
  el.querySelector(".sr-title").textContent = rec.title;
  el.querySelector(".sr-artist").textContent = rec.short || metaOf(rec).artist;
  el.querySelector(".sr-album").textContent = metaOf(rec).album;
  el.addEventListener("contextmenu", e => { e.preventDefault(); openCtx(rec, e.clientX, e.clientY); });
  el.addEventListener("click", e => {
    const btn = e.target.closest("[data-act]");
    if (!btn || !el.contains(btn)) return;
    e.stopPropagation();
    const act = btn.dataset.act;
    if (act === "play") playRecord(rec);
    else if (act === "queue") queueAdd(rec, false);
    else if (act === "like") toggleFavorite(rec);
    else if (act === "more") { const r = btn.getBoundingClientRect(); openCtx(rec, r.left, r.bottom + 4); }
  });
  return el;
}
function searchArtistCard(artist) {
  const el = document.createElement("article");
  el.className = "search-artist";
  el.tabIndex = 0;
  el.setAttribute("role", "button");
  el.setAttribute("aria-label", (artist.name || "歌手") + "，查看歌手页");
  el.innerHTML = `<img class="sas-avatar" src="${escHtml(artist.avatar || fallbackCover(0))}" alt=""><div class="sas-meta"><b></b><span></span><em></em></div>`;
  el.querySelector("b").textContent = artist.name || "未知艺人";
  el.querySelector("span").textContent = artist.alias || artist.trans || (artist.description ? artist.description.slice(0, 30) : "网易云音乐人");
  const bits = [];
  if (artist.musicSize) bits.push(artist.musicSize + " 首");
  if (artist.albumSize) bits.push(artist.albumSize + " 张专辑");
  if (artist.fans) bits.push(fmtCount(artist.fans) + " 粉丝");
  el.querySelector("em").textContent = bits.join(" · ") || "网易云音乐人";
  const open = () => openDetail("artist", artist.name, { id: artist.id, cover: artist.avatar, meta: artist });
  el.addEventListener("click", open);
  el.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
  });
  return el;
}
function searchAlbumCard(album) {
  const el = document.createElement("article");
  el.className = "search-rec is-remote search-album";
  el.tabIndex = 0;
  el.setAttribute("role", "button");
  el.setAttribute("aria-label", (album.title || "专辑") + "，查看专辑页");
  el.innerHTML = `<div class="sr-cover"><img src="${escHtml(album.artwork || fallbackCover(0))}" alt="" loading="lazy" decoding="async"><span class="sr-source">专辑</span></div><div class="sr-meta"><b class="sr-title"></b><span class="sr-artist"></span><em class="sr-album"></em></div>`;
  el.querySelector(".sr-title").textContent = album.title || "未知专辑";
  el.querySelector(".sr-artist").textContent = album.artist || "未知歌手";
  el.querySelector(".sr-album").textContent = [album.date, album.worksNum ? album.worksNum + " 首" : ""].filter(Boolean).join(" · ") || "网易云专辑";
  const open = () => openDetail("album", album.title, { id: album.id, cover: album.artwork, meta: album });
  el.addEventListener("click", open);
  el.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
  });
  return el;
}
function searchArtistSection(artists, compact) {
  const sec = document.createElement("section");
  sec.className = "search-section";
  const head = document.createElement("div");
  head.className = "search-sec-head";
  head.innerHTML = `<span>网易云歌手</span><b>${artists.length}</b><em>${compact ? "左右滑动 · 点开歌手页" : "点击打开歌手页"}</em>`;
  const grid = document.createElement("div");
  grid.className = compact ? "search-row" : "search-artist-grid";
  (compact ? artists.slice(0, 8) : artists).forEach(a => grid.append(searchArtistCard(a)));
  sec.append(head, grid);
  return sec;
}
function searchAlbumSection(albums, compact) {
  const sec = document.createElement("section");
  sec.className = "search-section";
  const head = document.createElement("div");
  head.className = "search-sec-head";
  head.innerHTML = `<span>网易云专辑</span><b>${albums.length}</b><em>${compact ? "左右滑动 · 点开专辑页" : "点击打开专辑页"}</em>`;
  const grid = document.createElement("div");
  grid.className = compact ? "search-row" : "search-grid";
  (compact ? albums.slice(0, 8) : albums).forEach(a => grid.append(searchAlbumCard(a)));
  sec.append(head, grid);
  return sec;
}
function searchSection(title, sub, records, remote, offset, layout) {
  const sec = document.createElement("section");
  sec.className = "search-section";
  const head = document.createElement("div");
  head.className = "search-sec-head";
  head.innerHTML = `<span>${title}</span><b>${records.length}</b><em>${sub}</em>`;
  const grid = document.createElement("div");
  grid.className = layout === "row" ? "search-row" : "search-grid";
  records.forEach((r, i) => grid.append(searchSleeve(r, { remote, index: offset + i })));
  sec.append(head, grid);
  return sec;
}
function setSearchTab(tab) {
  searchTab = tab;
  renderSearch();
}
function renderSearch() {
  const raw = ($("searchInput").value || "").trim();
  const q = raw.toLowerCase();
  const list = $("searchResults");
  const meta = $("searchMeta");
  const clear = $("searchClear");
  if (clear) clear.hidden = !raw;
  list.innerHTML = "";
  const local = localPool().filter(r => !q || matchRecord(r, q));
  const remoteActive = !!q && remoteQuery.toLowerCase() === q;
  const remote = remoteActive ? remoteResults : [];
  const albums = remoteActive ? remoteAlbums : [];
  const artists = remoteActive ? remoteArtists : [];
  const remoteCats = new Set(remote.map(r => r.cat));
  const localOnly = local.filter(r => !remoteCats.has(r.cat));
  const stateNow = remoteActive ? remoteState : "idle";
  const tabs = $("searchTabs");
  if (tabs) {
    tabs.hidden = !raw;
    tabs.querySelectorAll(".search-tab").forEach(b => {
      const on = b.dataset.searchTab === searchTab;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    $("stSongs").textContent = remoteActive ? localOnly.length + remote.length : 0;
    $("stAlbums").textContent = albums.length;
    $("stArtists").textContent = artists.length;
  }
  if (meta) {
    if (!q) meta.textContent = `在架 ${local.length} 张 · 输入关键词也可以搜网易云`;
    else if (stateNow === "loading") meta.textContent = `本地 ${localOnly.length} · 正在搜索网易云…`;
    else if (stateNow === "error") meta.textContent = `本地 ${localOnly.length} · 网易云不可用`;
    else if (stateNow === "done") meta.textContent = `本地 ${localOnly.length} · 歌手 ${artists.length} · 专辑 ${albums.length} · 单曲 ${remote.length}`;
    else meta.textContent = `本地 ${localOnly.length}`;
  }
  if (!q) {
    if (searchHistory.length) {
      const box = document.createElement("div");
      box.className = "search-history";
      const head = document.createElement("div");
      head.className = "search-history-head";
      head.innerHTML = `<span>最近搜索</span><button type="button" id="clearSearchHistory">清空</button>`;
      const chips = document.createElement("div");
      chips.className = "search-history-chips";
      searchHistory.forEach(item => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "search-history-chip";
        b.dataset.history = item;
        b.textContent = item;
        chips.append(b);
      });
      box.append(head, chips);
      list.append(box);
    }
    const sug = document.createElement("div");
    sug.className = "search-suggest";
    sug.innerHTML = `<span>试试</span>${SEARCH_SUGGESTIONS.map(s => `<button type="button" data-suggest="${s}">${s}</button>`).join("")}`;
    list.append(sug);
    if (local.length) list.append(searchSection("在架唱片", "本周货架 · 点击封面播放", local, false, 0));
    return;
  }
  const showSongs = searchTab === "all" || searchTab === "songs";
  const showAlbums = searchTab === "all" || searchTab === "albums";
  const showArtists = searchTab === "all" || searchTab === "artists";
  if (showSongs && localOnly.length) list.append(searchSection("货架上的唱片", "本地即时匹配", localOnly, false, 0));
  if (remoteActive && stateNow === "loading") {
    const loading = document.createElement("div");
    loading.className = "search-loading";
    loading.innerHTML = `<i></i><span>正在从网易云仓库调货…</span>`;
    list.append(loading);
  } else if (remoteActive && stateNow === "error") {
    const err = document.createElement("div");
    err.className = "search-loading is-error";
    err.textContent = "网易云暂时不可用，本地货架结果仍然可以播放。";
    list.append(err);
  } else {
    if (showSongs && remote.length) list.append(searchSection("网易云单曲", "远程搜索 · 点击封面播放", remote, true, localOnly.length));
    if (showAlbums && albums.length) list.append(searchAlbumSection(albums, searchTab === "all"));
    if (showArtists && artists.length) list.append(searchArtistSection(artists, searchTab === "all"));
  }
  const visible = (showSongs ? localOnly.length + remote.length : 0) +
    (showAlbums ? albums.length : 0) +
    (showArtists ? artists.length : 0);
  if (!visible && stateNow === "done") {
    const empty = document.createElement("div");
    empty.className = "search-empty";
    empty.innerHTML = `没有找到「${escHtml(raw)}」相关的${searchTab === "albums" ? "专辑" : searchTab === "artists" ? "歌手" : "唱片"}。<div class="search-suggest">${SEARCH_SUGGESTIONS.map(s => `<button type="button" data-suggest="${s}">${s}</button>`).join("")}</div>`;
    list.append(empty);
  }
  if (stateNow === "done" && (remoteLoadingMore || !(remoteEnds.songs && remoteEnds.albums && remoteEnds.artists))) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "search-more";
    more.textContent = remoteLoadingMore ? "正在加载…" : "加载更多结果";
    more.disabled = remoteLoadingMore;
    more.addEventListener("click", loadMoreSearch);
    list.append(more);
  }
  markPlayingRows();
}
async function fetchSearchPage(q, page) {
  const key = q.toLowerCase() + "|" + page;
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < SEARCH_CACHE_TTL) return hit.data;
  const data = await apiFetchTimeout("/api/search/all?q=" + encodeURIComponent(q) + "&page=" + page, 12000);
  searchCache.set(key, { data, at: Date.now() });
  if (searchCache.size > 60) {
    const oldest = [...searchCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (oldest) searchCache.delete(oldest[0]);
  }
  return data;
}
function loadMoreSearch() {
  if (!remoteQuery || remoteLoadingMore || remoteState !== "done") return;
  if (remoteEnds.songs && remoteEnds.albums && remoteEnds.artists) return;
  runRemoteSearch(remoteQuery, remotePage + 1, true);
}
async function runRemoteSearch(rawQuery, page, append) {
  const q = (rawQuery || "").trim();
  const currentPage = Math.max(1, Number(page) || 1);
  const isAppend = !!append && currentPage > 1;
  const seq = ++searchSeq;
  if (!q) {
    remoteResults = [];
    remoteAlbums = [];
    remoteArtists = [];
    remoteQuery = "";
    remotePage = 0;
    remoteEnds = { songs: true, albums: true, artists: true };
    remoteLoadingMore = false;
    remoteState = "idle";
    renderSearch();
    return;
  }
  if (isAppend) {
    if (remoteLoadingMore) return;
    remoteLoadingMore = true;
  } else {
    remoteQuery = q;
    remoteResults = [];
    remoteAlbums = [];
    remoteArtists = [];
    remotePage = 0;
    remoteEnds = { songs: true, albums: true, artists: true };
    remoteLoadingMore = false;
    remoteState = "loading";
  }
  renderSearch();
  try {
    const d = await fetchSearchPage(q, currentPage);
    if (seq !== searchSeq) return;
    const seen = new Set(remoteResults.map(r => r.cat));
    const mapped = isAppend ? remoteResults.slice() : [];
    for (const item of d.items || []) {
      if (!item || !item.id || !item.title) continue;
      const r = trackFromNetease(item);
      if (seen.has(r.cat)) continue;
      seen.add(r.cat);
      r.catalog = "WY-" + String(item.id).slice(-4).toUpperCase();
      if (!r.cover) r.cover = fallbackCover(mapped.length);
      REMOTE_INDEX[r.cat] = r;
      mapped.push(r);
    }
    remoteResults = mapped;
    const albumIds = new Set(remoteAlbums.map(a => String(a.id)));
    (d.albums || []).forEach(a => {
      if (!a || !a.id || !a.title) return;
      const aid = String(a.id);
      if (!albumIds.has(aid)) { albumIds.add(aid); remoteAlbums.push(a); }
    });
    const artistIds = new Set(remoteArtists.map(a => String(a.id)));
    (d.artists || []).forEach(a => {
      if (!a || !a.id || !a.name) return;
      const aid = String(a.id);
      if (!artistIds.has(aid)) { artistIds.add(aid); remoteArtists.push(a); }
    });
    remotePage = Number(d.page) || currentPage;
    if (d.ends) remoteEnds = d.ends;
    else remoteEnds = { songs: true, albums: true, artists: true };
    if (!isAppend) addSearchHistory(q);
    remoteState = "done";
  } catch (e) {
    if (seq !== searchSeq) return;
    if (isAppend) {
      remoteState = "done";
      toast("加载更多失败：" + e.message);
    } else {
      remoteResults = [];
      remoteAlbums = [];
      remoteArtists = [];
      remoteState = "error";
    }
  } finally {
    if (seq === searchSeq) remoteLoadingMore = false;
  }
  renderSearch();
}

/* ---------- artist / album detail ---------- */
let detailTracks = [];
let detailSeq = 0;
let detailStack = [];
let currentDetail = null;
let detailPendingScroll = 0;
const detailCache = new Map();
const DETAIL_CACHE_TTL = 5 * 60 * 1000;
function dsSection(title, note, node) {
  const sec = document.createElement("section");
  sec.className = "ds-section";
  const head = document.createElement("div");
  head.className = "ds-section-head";
  const t = document.createElement("span");
  t.textContent = title;
  head.append(t);
  if (note) {
    const em = document.createElement("em");
    em.textContent = note;
    head.append(em);
  }
  sec.append(head, node);
  return sec;
}
function cleanBio(s) {
  const t = String(s || "").trim();
  if (!t || /^ok[.…\s]*$/i.test(t)) return "";
  return t;
}
function dsHero(opts) {
  const hero = document.createElement("div");
  hero.className = "ds-hero";
  hero.innerHTML = `<img class="ds-art${opts.round ? " round" : ""}" src="${escHtml(opts.image || fallbackCover(0))}" alt=""><div class="ds-hero-main"><div class="ds-hero-kicker"></div><h3></h3><div class="ds-sub"></div><div class="ds-stats"></div><div class="ds-desc"></div><button class="ds-desc-toggle" type="button">展开简介</button></div>`;
  hero.querySelector(".ds-hero-kicker").textContent = opts.kicker || "";
  hero.querySelector("h3").textContent = opts.name || "";
  const sub = hero.querySelector(".ds-sub");
  if (opts.artist && opts.artistId) {
    const link = document.createElement("button");
    link.type = "button";
    link.className = "ds-link";
    link.textContent = opts.artist;
    link.addEventListener("click", () => openDetail("artist", opts.artist, { id: opts.artistId }));
    sub.append(link);
    if (opts.subExtra) sub.append(document.createTextNode(" · " + opts.subExtra));
  } else {
    sub.textContent = opts.sub || "";
  }
  const stats = hero.querySelector(".ds-stats");
  (opts.stats || []).forEach(([value, label]) => {
    const s = document.createElement("span");
    const b = document.createElement("b");
    b.textContent = value;
    s.append(b, document.createTextNode(label));
    stats.append(s);
  });
  const desc = hero.querySelector(".ds-desc");
  const toggle = hero.querySelector(".ds-desc-toggle");
  const text = cleanBio(opts.description);
  if (!text) {
    desc.remove();
    toggle.remove();
  } else {
    desc.textContent = text;
    desc.classList.add("clamp");
    if (text.length < 110) {
      desc.classList.remove("clamp");
      toggle.remove();
    } else {
      toggle.addEventListener("click", () => {
        const open = desc.classList.toggle("open");
        toggle.textContent = open ? "收起简介" : "展开简介";
      });
    }
  }
  return hero;
}
function dsTrackList(tracks) {
  const list = document.createElement("div");
  list.className = "list ds-list";
  if (!tracks.length) list.innerHTML = '<div class="empty">没有找到可播放的曲目。</div>';
  else tracks.forEach((r, i) => list.append(makeRow(r, { index: i + 1 })));
  return list;
}
function dsAlbumGrid(albums) {
  const grid = document.createElement("div");
  grid.className = "ds-albums";
  albums.forEach(al => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "ds-album";
    card.innerHTML = `<img src="${escHtml(al.artwork || fallbackCover(0))}" alt="" loading="lazy"><b></b><span></span>`;
    card.querySelector("b").textContent = al.title || "未知专辑";
    card.querySelector("span").textContent = [al.date, al.worksNum ? al.worksNum + " 首" : ""].filter(Boolean).join(" · ");
    card.addEventListener("click", () => openDetail("album", al.title, { id: al.id, cover: al.artwork, meta: al }));
    grid.append(card);
  });
  return grid;
}
function showDetailError(name, message) {
  $("dsTitle").textContent = name;
  $("dsCount").textContent = "";
  $("dsPlay").disabled = true;
  $("dsBody").innerHTML = `<div class="empty">${escHtml(message)}<br>仍可从货架右键查看本地同名内容。</div>`;
  finishDetailRender();
}
function openDetail(type, name, opts) {
  opts = opts || {};
  if (!opts.__back && currentDetail && $("detailSheet").classList.contains("open")) {
    detailStack.push(Object.assign({}, currentDetail, { scrollTop: $("dsBody").scrollTop }));
    if (detailStack.length > 10) detailStack.shift();
  }
  currentDetail = { type, name, opts };
  detailPendingScroll = Number(opts.__restoreScroll) || 0;
  const seq = ++detailSeq;
  detailTracks = [];
  const remote = !!opts.id;
  $("dsKicker").textContent = (type === "artist" ? "ARTIST" : "ALBUM") + (remote ? " · 网易云" : " · 本地");
  $("dsTitle").textContent = name || (type === "artist" ? "歌手" : "专辑");
  $("dsCount").textContent = "";
  $("dsPlay").disabled = true;
  $("dsBody").innerHTML = '<div class="ds-loading"><i></i><span>正在从仓库取货…</span></div>';
  openDialog("detailSheet", () => ($("dsBack").hidden ? null : $("dsBack")));
  updateDetailBack();
  if (opts.id) {
    if (type === "artist") loadArtistDetail(String(opts.id), name, seq, opts);
    else loadAlbumDetail(String(opts.id), name, seq, opts);
  } else {
    renderLocalDetail(type, name, seq, opts);
  }
  markPlayingRows();
}
function updateDetailBack() {
  const back = $("dsBack");
  if (back) back.hidden = detailStack.length === 0;
}
function finishDetailRender() {
  updateDetailBack();
  if (detailPendingScroll) {
    const y = detailPendingScroll;
    detailPendingScroll = 0;
    requestAnimationFrame(() => { $("dsBody").scrollTop = y; });
  }
}
function detailBack() {
  const snap = detailStack.pop();
  if (!snap) { closeDetail(); return; }
  openDetail(snap.type, snap.name, Object.assign({}, snap.opts, {
    __back: true,
    __restoreScroll: snap.scrollTop
  }));
}
function closeDetail(opts) {
  detailSeq++;
  detailStack = [];
  currentDetail = null;
  detailPendingScroll = 0;
  closeDialog("detailSheet", opts);
  updateDetailBack();
}
function renderLocalDetail(type, name, seq, opts) {
  if (seq !== detailSeq) return;
  const tracks = searchPool().filter(r => type === "artist" ? metaOf(r).artist === name : metaOf(r).album === name);
  detailTracks = tracks;
  const meta = opts.meta || {};
  const cover = meta.artwork || meta.avatar || opts.cover || (tracks[0] && tracks[0].cover) || fallbackCover(0);
  const hero = dsHero({
    round: type === "artist",
    image: cover,
    kicker: type === "artist" ? "ARTIST" : "ALBUM",
    name,
    sub: type === "artist" ? "本地货架" : (meta.artist || (tracks[0] ? metaOf(tracks[0]).artist : "")),
    stats: [[tracks.length, type === "artist" ? "张在架唱片" : "首曲目"]],
    description: type === "artist" ? "来自本地货架的唱片集合。" : ""
  });
  $("dsBody").innerHTML = "";
  $("dsBody").append(hero, dsSection(type === "artist" ? "在架曲目" : "曲目", "本地货架", dsTrackList(tracks)));
  $("dsCount").textContent = tracks.length + (type === "artist" ? " 张在架唱片" : " 首");
  $("dsPlay").disabled = !tracks.length;
  markPlayingRows();
  finishDetailRender();
}
function indexDetailTracks(items, fallbackCoverSrc) {
  const seen = new Set();
  const out = [];
  (items || []).forEach((item, i) => {
    if (!item || !item.id) return;
    const r = trackFromNetease(item);
    if (!r || !r.cat || seen.has(r.cat)) return;
    seen.add(r.cat);
    r.catalog = "WY-" + String(r.songId || item.id || "").slice(-4).toUpperCase();
    if (!r.cover) r.cover = fallbackCoverSrc || fallbackCover(i);
    REMOTE_INDEX[r.cat] = r;
    out.push(r);
  });
  return out;
}
async function detailData(key, url, timeout) {
  const hit = detailCache.get(key);
  if (hit && Date.now() - hit.at < DETAIL_CACHE_TTL) return hit.data;
  const data = await apiFetchTimeout(url, timeout);
  detailCache.set(key, { data, at: Date.now() });
  if (detailCache.size > 40) {
    const oldest = [...detailCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (oldest) detailCache.delete(oldest[0]);
  }
  return data;
}
async function loadAlbumDetail(id, fallbackTitle, seq, opts) {
  try {
    const d = await detailData("album:" + id, "/api/album?id=" + encodeURIComponent(id), 12000);
    if (seq !== detailSeq) return;
    const al = d.album || {};
    const tracks = indexDetailTracks(d.items || [], al.artwork || opts.cover);
    detailTracks = tracks;
    const name = al.title || fallbackTitle;
    $("dsTitle").textContent = name;
    $("dsCount").textContent = tracks.length + " 首" + (al.worksNum ? " · 全辑 " + al.worksNum + " 首" : "");
    $("dsPlay").disabled = !tracks.length;
    const hero = dsHero({
      image: al.artwork || opts.cover,
      kicker: "ALBUM",
      name,
      artist: al.artist,
      artistId: al.artistId,
      subExtra: [al.date, al.company, al.subType].filter(Boolean).join(" · "),
      stats: [[tracks.length, "首曲目"], [al.worksNum || tracks.length, "专辑收录"]],
      description: al.description
    });
    $("dsBody").innerHTML = "";
    $("dsBody").append(hero, dsSection("专辑曲目", al.company || "网易云音源", dsTrackList(tracks)));
    if (!d.isEnd) {
      const note = document.createElement("div");
      note.className = "ds-note";
      note.textContent = "专辑曲目较多，当前显示前 " + tracks.length + " 首。";
      $("dsBody").append(note);
    }
    markPlayingRows();
    finishDetailRender();
  } catch (e) {
    if (seq !== detailSeq) return;
    showDetailError(fallbackTitle, "专辑资料读取失败：" + e.message);
  }
}
async function loadArtistDetail(id, fallbackName, seq, opts) {
  try {
    const d = await detailData("artist:" + id, "/api/artist?id=" + encodeURIComponent(id), 15000);
    if (seq !== detailSeq) return;
    const a = d.artist || {};
    const name = a.name || fallbackName;
    const tracks = indexDetailTracks(d.songs || [], a.avatar || opts.cover);
    detailTracks = tracks;
    const albums = (d.albums || []).filter(x => x && x.id);
    $("dsTitle").textContent = name;
    $("dsCount").textContent = tracks.length + " 首热歌" + (a.albumSize ? " · 共 " + a.albumSize + " 张专辑" : "");
    $("dsPlay").disabled = !tracks.length;
    const stats = [];
    if (a.musicSize) stats.push([a.musicSize, "首作品"]);
    if (a.albumSize) stats.push([a.albumSize, "张专辑"]);
    if (a.fans) stats.push([fmtCount(a.fans), "粉丝"]);
    const hero = dsHero({
      round: true,
      image: a.avatar || opts.cover,
      kicker: "ARTIST · 网易云",
      name,
      sub: [a.trans, a.alias].filter(Boolean).join(" · ") || "网易云音乐人",
      stats,
      description: a.description
    });
    $("dsBody").innerHTML = "";
    $("dsBody").append(hero);
    if (albums.length) {
      $("dsBody").append(dsSection("专辑", d.albumsMore ? "近期 " + albums.length + " 张" : "全部 " + albums.length + " 张", dsAlbumGrid(albums)));
    }
    $("dsBody").append(dsSection("热门歌曲", d.songsMore ? "前 50 首" : "全部", dsTrackList(tracks)));
    markPlayingRows();
    finishDetailRender();
  } catch (e) {
    if (seq !== detailSeq) return;
    showDetailError(fallbackName, "歌手资料读取失败：" + e.message);
  }
}

/* ---------- rows ---------- */
function makeRow(rec, opts) {
  opts = opts || {};
  const el = document.createElement("div");
  el.className = "trow";
  el.dataset.cat = rec.cat;
  const liked = isFav(rec.cat);
  el.innerHTML = `<span class="trow-idx">${String(opts.index || 0).padStart(2, "0")}</span><img src="${escHtml(rec.cover || fallbackCover(0))}" alt="" data-act="album" title="查看专辑"><div class="trow-main"><b></b><em data-act="artist" title="查看歌手"></em></div><span class="trow-artist" data-act="album" title="查看专辑"></span><span class="trow-dur">${fmt(rec.dur)}</span><div class="trow-actions"><button data-act="play" title="播放">▶</button><button data-act="next" title="下一首播放">次</button><button data-act="queue" title="加入队列">＋</button><button data-act="like" title="喜欢" class="${liked ? "liked" : ""}">♥</button><button data-act="more" title="更多">⋯</button>${opts.removeFrom ? '<button data-act="remove" title="移出歌单">×</button>' : ""}</div>`;
  el.querySelector(".trow-main b").textContent = rec.title;
  el.querySelector(".trow-main em").textContent = rec.short || rec.artist;
  el.querySelector(".trow-artist").textContent = metaOf(rec).album;
  el.addEventListener("click", e => {
    const act = e.target.dataset ? e.target.dataset.act : null;
    if (act) {
      e.stopPropagation();
      if (act === "play") playRecord(rec);
      else if (act === "next") queueAdd(rec, true);
      else if (act === "queue") queueAdd(rec, false);
      else if (act === "like") toggleFavorite(rec);
      else if (act === "remove" && opts.removeFrom) removeFromPlaylist(opts.removeFrom, rec.cat);
      else if (act === "more") { const r = e.target.getBoundingClientRect(); openCtx(rec, r.left, r.bottom + 4); }
      else if (act === "artist") openDetail("artist", metaOf(rec).artist, { id: rec.artistId, cover: rec.cover });
      else if (act === "album") openDetail("album", metaOf(rec).album, { id: rec.albumId, cover: rec.cover, artist: metaOf(rec).artist });
      return;
    }
    playRecord(rec);
  });
  makeButtonLike(el, rec.title + " · " + rec.short + "，点击播放", () => playRecord(rec), node => {
    const rect = node.getBoundingClientRect();
    openCtx(rec, rect.left, rect.bottom + 4);
  });
  return el;
}

/* ---------- context menu ---------- */
let ctxReturnFocus = null;
function closeCtxMenu(restoreFocus) {
  const menu = $("ctxMenu");
  if (!menu.classList.contains("open")) return;
  menu.classList.remove("open");
  const target = ctxReturnFocus;
  ctxReturnFocus = null;
  if (restoreFocus && target && target.isConnected && typeof target.focus === "function") {
    try { target.focus(); } catch (e) {}
  }
}
function openCtxMenu(items, x, y) {
  const menu = $("ctxMenu");
  menu.innerHTML = "";
  menu.setAttribute("role", "menu");
  ctxReturnFocus = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  const focusables = [];
  items.forEach(it => {
    if (it.sep) { const d = document.createElement("div"); d.className = "ctx-sep"; d.setAttribute("role", "separator"); menu.append(d); return; }
    if (it.header) { const d = document.createElement("div"); d.className = "ctx-label"; d.setAttribute("role", "presentation"); d.textContent = it.header; menu.append(d); return; }
    const el = document.createElement("div");
    el.className = "ctx-item";
    el.setAttribute("role", "menuitem");
    el.tabIndex = -1;
    el.textContent = it.label;
    el.addEventListener("click", () => { closeCtxMenu(false); it.fn(); });
    menu.append(el);
    focusables.push(el);
  });
  menu.classList.add("open");
  menu.style.left = Math.min(x, window.innerWidth - 230) + "px";
  menu.style.top = Math.max(8, Math.min(y, window.innerHeight - menu.offsetHeight - 10)) + "px";
  if (focusables.length) { try { focusables[0].focus(); } catch (e) {} }
}
$("ctxMenu").addEventListener("keydown", e => {
  const items = Array.from($("ctxMenu").querySelectorAll(".ctx-item"));
  if (!items.length) return;
  const idx = items.indexOf(document.activeElement);
  if (e.key === "ArrowDown") { e.preventDefault(); items[(idx + 1 + items.length) % items.length].focus(); }
  else if (e.key === "ArrowUp") { e.preventDefault(); items[(idx - 1 + items.length) % items.length].focus(); }
  else if (e.key === "Home") { e.preventDefault(); items[0].focus(); }
  else if (e.key === "End") { e.preventDefault(); items[items.length - 1].focus(); }
  else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (items[idx]) items[idx].click(); }
  else if (e.key === "Tab") { e.preventDefault(); closeCtxMenu(true); }
});
function openCtx(rec, x, y) {
  const items = [
    { label: "播放", fn: () => playRecord(rec) },
    { label: "下一首播放", fn: () => queueAdd(rec, true) },
    { label: "加入队列", fn: () => queueAdd(rec, false) },
    { sep: true },
    { label: "查看歌手 · " + metaOf(rec).artist, fn: () => openDetail("artist", metaOf(rec).artist, { id: rec.artistId, cover: rec.cover }) },
    { label: "查看专辑 · " + metaOf(rec).album, fn: () => openDetail("album", metaOf(rec).album, { id: rec.albumId, cover: rec.cover, artist: metaOf(rec).artist }) },
    { sep: true },
    { label: isFav(rec.cat) ? "取消喜欢" : "喜欢", fn: () => toggleFavorite(rec) },
    { sep: true },
    { header: "加入歌单" }
  ];
  state.playlists.forEach(pl => items.push({ label: pl.name, fn: () => addToPlaylist(pl.id, rec.cat) }));
  items.push({ label: "＋ 新建歌单并加入…", fn: () => openPlaylistModal("新建歌单", "", v => createPlaylist(v, rec.cat)) });
  openCtxMenu(items, x, y);
}
document.addEventListener("click", e => { if (!$("ctxMenu").contains(e.target)) closeCtxMenu(false); });

/* ---------- modal ---------- */
function openPlaylistModal(title, value, cb) {
  $("modalTitle").textContent = title;
  $("modalInput").value = value || "";
  modalCallback = cb;
  openDialog("modalMask", () => $("modalInput"));
}
function closeModal() { closeDialog("modalMask"); modalCallback = null; }
$("modalOk").addEventListener("click", () => { const v = $("modalInput").value; const cb = modalCallback; closeModal(); if (cb) cb(v); });
$("modalCancel").addEventListener("click", closeModal);
$("modalMask").addEventListener("click", e => { if (e.target === $("modalMask")) closeModal(); });
$("modalInput").addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.isComposing || e.keyCode === 229) return;
  $("modalOk").click();
});

/* ---------- wall / crate ---------- */
function renderWall() {
  const wall = $("wall");
  wall.innerHTML = "";
  for (let row = 0; row < 3; row++) {
    const rowEl = document.createElement("div");
    rowEl.className = "wall-row";
    const pack = document.createElement("div");
    pack.className = "wall-sleeves";
    for (let c = 0; c < 6; c++) {
      const i = row * 6 + c;
      const r = RECORDS[i] || CURATED_RECORDS[i % CURATED_RECORDS.length];
      const el = document.createElement("article");
      el.className = "sleeve";
      el.dataset.cat = r.cat;
      el.innerHTML = `<i class="peek"></i><div class="catalog">${escHtml(catLabel(r))}</div><img src="${escHtml(r.cover || fallbackCover(i))}" alt="" data-cover-index="${i}"><div class="label"><b></b><span></span></div><span class="tip">拖到唱机 · 点击播放 · 右键更多</span>`;
      el.querySelector(".label b").textContent = r.title;
      el.querySelector(".label span").textContent = r.short;
      attachDrag(el, () => recByCat(r.cat));
      el.addEventListener("contextmenu", e => { e.preventDefault(); openCtx(r, e.clientX, e.clientY); });
      makeButtonLike(el, r.title + " · " + r.short + "，点击播放", () => playRecord(r), node => {
        const rect = node.getBoundingClientRect();
        openCtx(r, rect.left, rect.bottom + 4);
      });
      pack.append(el);
    }
    const rule = document.createElement("div");
    rule.className = "shelf-rule";
    rowEl.append(pack, rule);
    wall.append(rowEl);
  }
}
function renderBSide() {
  const box = $("bSideCols");
  if (!box) return;
  const picks = RECORDS.slice(0, 10);
  if (!picks.length) { box.innerHTML = '<span class="lyric-note">暂无曲目</span>'; return; }
  const half = Math.ceil(picks.length / 2);
  const col = (title, items) => `<div><b>${title}</b><ol>${items.map(r => `<li data-cat="${escHtml(r.cat)}"><span class="bs-name">${escHtml(r.title)}</span><span class="bs-dur">${fmt(r.dur)}</span></li>`).join("")}</ol></div>`;
  box.innerHTML = col(currentChartName() + " A 面", picks.slice(0, half)) + col(currentChartName() + " B 面", picks.slice(half));
  box.querySelectorAll("li").forEach(li => {
    const r = recByCat(li.dataset.cat);
    if (r) {
      li.tabIndex = 0;
      li.setAttribute("role", "button");
      li.setAttribute("aria-label", r.title + "，播放");
      li.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); li.click(); }
      });
    }
    li.addEventListener("click", () => {
      if (!r) return;
      playRecord(r);
      paperLabel.classList.remove("flipped");
    });
  });
}
function playFromCrate(rec) {
  const qi = state.queue.indexOf(rec.cat);
  if (qi >= 0) state.queue.splice(qi, 1);
  save(); renderQueue();
  playRecord(rec);
}
function renderCrateQueue(list) {
  const box = $("crateQueueList");
  if (!box) return;
  const count = $("cqCount");
  if (count) count.textContent = list.length + " 首";
  box.innerHTML = "";
  if (!list.length) {
    box.innerHTML = '<div class="cq-empty">待播箱是空的。<br>从货架把唱片加入队列。</div>';
    bindQueueReorder(box, ".cq-row", ".cq-grip");
    return;
  }
  list.forEach((r, i) => {
    const row = document.createElement("div");
    row.className = "cq-row" + (i === idx ? " on" : "");
    row.dataset.qi = i;
    row.innerHTML = `<span class="cq-grip" title="拖动排序">⠿</span><span class="cq-idx">${String(i + 1).padStart(2, "0")}</span><img src="${escHtml(r.cover || fallbackCover(i))}" alt=""><div class="cq-main"><b></b><em></em></div><span class="cq-dur">${fmt(r.dur)}</span><button class="cq-play" title="播放" aria-label="播放 ${escHtml(r.title)}">▶</button><button class="cq-del" title="移出待播箱" aria-label="移出 ${escHtml(r.title)}">×</button>`;
    row.querySelector(".cq-main b").textContent = r.title;
    row.querySelector(".cq-main em").textContent = r.short || r.artist;
    row.addEventListener("click", e => {
      if (e.target.closest(".cq-grip")) return;
      if (e.target.closest(".cq-play")) { playFromCrate(r); return; }
      if (e.target.closest(".cq-del")) {
        const at = state.queue.indexOf(r.cat);
        if (at >= 0) state.queue.splice(at, 1);
        if (idx >= state.queue.length) idx = Math.max(0, state.queue.length - 1);
        save();
        renderQueue();
        return;
      }
      idx = i;
      renderCrate();
    });
    box.append(row);
  });
  bindQueueReorder(box, ".cq-row", ".cq-grip");
  const on = box.querySelector(".cq-row.on");
  if (on) on.scrollIntoView({ block: "nearest" });
}
function renderCrate() {
  const list = state.queue.map(recByCat).filter(Boolean);
  const crateRecords = $("crateRecords");
  crateRecords.innerHTML = "";
  if (!list.length) {
    idx = 0;
    crateRecords.innerHTML = '<div class="crate-empty">待播箱是空的<br><span>从货架把唱片「加入队列」</span></div>';
    $("crateTitle").textContent = "待播箱是空的";
    $("crateArtist").textContent = "从货架挑几张唱片";
    $("crateCat").textContent = "0 / 0";
    renderCrateQueue(list);
    return;
  }
  idx = ((idx % list.length) + list.length) % list.length;
  for (let o = -2; o <= 2; o++) {
    const n = idx + o;
    if (n < 0 || n >= list.length) continue;
    const r = list[n];
    const card = document.createElement("div");
    card.className = "crate-card" + (o === 0 ? " center" : "");
    card.style.transform = `translateX(${o * 58}px) rotate(${o * 4.5}deg) scale(${1 - Math.abs(o) * 0.09})`;
    card.style.zIndex = String(10 - Math.abs(o));
    card.style.opacity = String(1 - Math.abs(o) * 0.12);
    card.innerHTML = `<i class="peek"></i><img src="${escHtml(r.cover || fallbackCover(n))}" alt=""><span>${escHtml(catLabel(r))}</span>`;
    if (o === 0) {
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", r.title + "，抽出播放");
      card.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pullCurrent(); }
      });
      attachDrag(card, () => list[idx], "disc", playFromCrate);
      card.addEventListener("contextmenu", e => { e.preventDefault(); openCtx(list[idx], e.clientX, e.clientY); });
    }
    crateRecords.append(card);
  }
  const r = list[idx];
  $("crateTitle").textContent = r.title;
  $("crateArtist").textContent = r.artist;
  $("crateCat").textContent = catLabel(r) + " · 待播 " + (idx + 1) + " / " + list.length;
  renderCrateQueue(list);
}
function pullCurrent() {
  const list = state.queue.map(recByCat).filter(Boolean);
  if (!list.length) { toast("待播箱是空的"); return; }
  idx = Math.min(idx, list.length - 1);
  const card = document.querySelector(".crate-card.center");
  const r = list[idx];
  if (!card) { playFromCrate(r); return; }
  const peek = card.querySelector(".peek");
  card.classList.add("pulling");
  setTimeout(() => {
    const rect = (peek || card).getBoundingClientRect();
    card.classList.remove("pulling");
    if (peek) peek.style.opacity = "0";
    const g = spawnDiscGhost(rect, r);
    requestAnimationFrame(() => requestAnimationFrame(() => flyGhostToDeck(g, r, playFromCrate)));
    setTimeout(() => { if (peek) peek.style.opacity = ""; }, 750);
  }, 330);
}

/* ---------- drag ---------- */
function over(el, ev) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
}
function spawnGhost(rect, cover) {
  const g = document.createElement("div");
  g.className = "drag-ghost";
  g.innerHTML = `<img src="${escHtml(cover)}" alt="">`;
  g.style.left = (rect.left + rect.width / 2 - 75) + "px";
  g.style.top = (rect.top + rect.height / 2 - 75) + "px";
  document.body.append(g);
  return g;
}
function spawnDiscGhost(rect, r) {
  const g = document.createElement("div");
  g.className = "flying-disc";
  g.innerHTML = `<span>${escHtml(r.cat)}</span>`;
  g.style.left = (rect.left + rect.width / 2 - 75) + "px";
  g.style.top = (rect.top + rect.height / 2 - 75) + "px";
  document.body.append(g);
  return g;
}
function flyGhostToDeck(ghost, r, onDone) {
  const from = ghost.getBoundingClientRect();
  const to = platter.getBoundingClientRect();
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const s = (to.width / from.width) * 0.9;
  ghost.style.transform = `translate(${dx}px, ${dy}px) scale(${s}) rotate(0deg)`;
  ghost.style.opacity = ".1";
  setTimeout(() => {
    ghost.remove();
    platter.classList.add("landed");
    setTimeout(() => platter.classList.remove("landed"), 400);
    if (onDone) onDone(r); else playRecord(r);
  }, 470);
}
function attachDrag(el, getRecord, kind, onPlay) {
  el.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault();
    const r = getRecord();
    const sx = e.clientX, sy = e.clientY;
    const deck = document.querySelector(".deck-wrap");
    const queueZone = document.querySelector(".drop-queue");
    let ghost = null, dragging = false;
    function move(ev) {
      if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) {
        dragging = true;
        document.body.classList.add("dragging");
        ghost = kind === "disc" ? spawnDiscGhost(el.getBoundingClientRect(), r) : spawnGhost(el.getBoundingClientRect(), r.cover);
      }
      if (!dragging) return;
      ghost.style.left = (ev.clientX - 75) + "px";
      ghost.style.top = (ev.clientY - 75) + "px";
      deck.classList.toggle("drop-active", over(deck, ev));
      queueZone.classList.toggle("queue-active", over(queueZone, ev));
    }
    function up(ev) {
      const onDeck = over(deck, ev);
      const onQueue = over(queueZone, ev);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.classList.remove("dragging");
      deck.classList.remove("drop-active");
      queueZone.classList.remove("queue-active");
      if (!dragging) { if (onPlay) onPlay(r); else playRecord(r); return; }
      if (onDeck) { flyGhostToDeck(ghost, r, onPlay); }
      else if (onQueue) { ghost.remove(); if (kind === "disc") toast("这张已在待播箱里"); else queueAdd(r, false); }
      else { ghost.style.opacity = "0"; setTimeout(() => ghost.remove(), 250); }
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  });
}

/* ---------- views / tabs ---------- */
function setView(name, opts) {
  // The artist/album sheet lives above the views; close it before navigating,
  // otherwise the destination renders underneath and the tab looks dead.
  if ($("detailSheet").classList.contains("open")) closeDetail({ noRestore: true });
  state.view = name;
  if (name === "playlists" && !(opts && opts.keepPlaylist)) state.playlistOpen = null;
  save();
  document.querySelectorAll(".tab").forEach(t => {
    const on = t.dataset.view === name;
    t.classList.toggle("on", on);
    t.setAttribute("aria-selected", on ? "true" : "false");
    t.tabIndex = on ? 0 : -1;
  });
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.classList.contains("view-" + name)));
  if (name === "search") renderSearch();
  else if (name === "playlists") { renderPlaylists(); ensureDaily(); }
  else if (name === "liked") renderLiked();
  else if (name === "recent") renderRecent();
  else if (name === "settings") renderSettings();
  if (name === "shelf") { renderDailyStrip(); ensureDaily(); }
  if (name === "shelf" || name === "crate") markPlayingRows();
}
document.querySelectorAll(".tab").forEach((tab, i, tabs) => {
  tab.setAttribute("role", "tab");
  tab.id = "tab-" + tab.dataset.view;
  tab.setAttribute("aria-controls", "view-" + tab.dataset.view);
  tab.tabIndex = tab.classList.contains("on") ? 0 : -1;
  tab.setAttribute("aria-selected", tab.classList.contains("on") ? "true" : "false");
  tab.addEventListener("click", () => setView(tab.dataset.view));
  tab.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setView(tab.dataset.view);
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      let n = i;
      if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
      else if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") n = 0;
      else if (e.key === "End") n = tabs.length - 1;
      tabs[n].focus();
      setView(tabs[n].dataset.view);
    }
  });
});
const queueChipEl = document.querySelector(".queue-chip");
queueChipEl.addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleQueue(); }
});

/* ---------- queue entry points (crate is the only queue view) ---------- */
function toggleQueue() {
  if (state.view !== "crate") {
    setView("crate");
    requestAnimationFrame(focusCrateQueue);
  } else {
    focusCrateQueue();
  }
}

/* ---------- immersive ---------- */
function openImmersive() { document.body.classList.add("immersive-open"); openDialog("immersive", () => $("immClose")); }
function closeImmersive() { document.body.classList.remove("immersive-open"); closeDialog("immersive"); }
$("immOpen").addEventListener("click", openImmersive);
$("immClose").addEventListener("click", closeImmersive);
$("dsBack").addEventListener("click", detailBack);
$("dsClose").addEventListener("click", closeDetail);
$("dsPlay").addEventListener("click", () => playAll(detailTracks));
platter.addEventListener("click", openImmersive);
$("immersive").addEventListener("click", e => { if (e.target === $("immersive")) closeImmersive(); });

/* ---------- floating lyrics / mini player ---------- */
let lyricLines = [];
let lyricTransLines = [];
let lyricTransMap = new Map();
let lyricStatus = "idle";
let lyricTrack = "";
let lastLyricIndex = -2;

function parseLrc(raw) {
  const out = [];
  const stamp = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const credit = /^\s*(作词|作曲|编曲|制作人|混音|母带|录音|和声|吉他|贝斯|鼓|弦乐|监制|出品|发行|OP|SP)\s*[:：]/i;
  String(raw || "").split(/\r?\n/).forEach(line => {
    const times = [...line.matchAll(stamp)];
    if (!times.length) return;
    const text = line.replace(/\[[^\]]*\]/g, "").trim();
    if (!text || credit.test(text)) return;
    times.forEach(m => {
      const frac = m[3] ? Number("0." + m[3]) : 0;
      out.push({ t: (+m[1]) * 60 + (+m[2]) + frac, text });
    });
  });
  out.sort((a, b) => a.t - b.t);
  return out.filter((l, i) => i === 0 || l.text !== out[i - 1].text);
}
function petLyricLine(rec) {
  try {
    if (!window.PetLyric || lyricStatus !== "ready" || !lyricLines.length) return "";
    if (rec && lyricTrack !== rec.cat) return "";
    return window.PetLyric.pick(lyricLines, lyricTransLines) || "";
  } catch (e) { return ""; }
}
async function loadLyrics(rec) {
  lyricTrack = rec.cat;
  lyricLines = [];
  lyricTransLines = [];
  lyricTransMap = new Map();
  lastLyricIndex = -2;
  lyricStatus = rec.songId ? "loading" : "none";
  renderLyrics();
  renderLyricsPanel(true);
  if (!rec.songId) return;
  try {
    const d = await apiFetchTimeout("/api/lyric?id=" + encodeURIComponent(rec.songId), 12000);
    if (lyricTrack !== rec.cat) return;
    lyricLines = parseLrc(d.lrc || "");
    lyricTransLines = parseLrc(d.translation || "");
    lyricTransMap = new Map(lyricTransLines.map(l => [Math.round(l.t * 10) / 10, l.text]));
    lyricStatus = lyricLines.length ? "ready" : "none";
  } catch (e) {
    if (lyricTrack !== rec.cat) return;
    lyricStatus = "error";
  }
  lastLyricIndex = -2;
  renderLyrics();
  renderLyricsPanel(true);
  if (lyricStatus === "ready") {
    broadcastPetState();
    const line = petLyricLine(rec);
    if (line) petEvent("lyric", {
      title: rec.title,
      artist: rec.short || metaOf(rec).artist || "",
      album: metaOf(rec).album || "",
      line: line
    });
  }
}
function translationAt(t) {
  if (!state.lyricTranslation || !lyricTransLines.length) return "";
  const exact = lyricTransMap.get(Math.round(t * 10) / 10);
  if (exact) return exact;
  let best = "";
  let bestDelta = 0.35;
  for (const line of lyricTransLines) {
    const delta = Math.abs(line.t - t);
    if (delta < bestDelta) { bestDelta = delta; best = line.text; }
  }
  return best;
}
function appendLyricText(parent, line) {
  parent.textContent = line.text;
  const trans = translationAt(line.t);
  if (trans) {
    const em = document.createElement("em");
    em.className = "ly-trans";
    em.textContent = trans;
    parent.append(em);
  }
}
function currentLyricIndex() {
  if (!lyricLines.length) return -1;
  let idx = -1;
  for (let i = 0; i < lyricLines.length; i++) {
    if (lyricLines[i].t <= progressSec + 0.2) idx = i;
    else break;
  }
  return idx;
}
function lyricWindow(idx) {
  const start = Math.max(0, Math.min(Math.max(0, idx - 1), Math.max(0, lyricLines.length - 5)));
  return lyricLines.slice(start, start + 5).map((line, i) => ({ line, index: start + i }));
}
function renderLyrics() {
  const fl = $("flLines");
  const imm = $("immLines");
  if (!fl || !imm) return;
  if (lyricStatus === "loading") {
    fl.innerHTML = '<p class="lyric-note">正在加载歌词…</p>';
    imm.innerHTML = '<span class="lyric-note">正在加载歌词…</span>';
    return;
  }
  if (lyricStatus === "none") {
    fl.innerHTML = '<p class="lyric-note">暂无歌词</p>';
    imm.innerHTML = '<span class="lyric-note">暂无歌词</span>';
    return;
  }
  if (lyricStatus === "error") {
    fl.innerHTML = '<p class="lyric-note">歌词加载失败</p>';
    imm.innerHTML = '<span class="lyric-note">歌词加载失败</span>';
    return;
  }
  const idx = currentLyricIndex();
  const rows = lyricWindow(idx);
  fl.innerHTML = "";
  rows.forEach(({ line, index }) => {
    const p = document.createElement("p");
    appendLyricText(p, line);
    p.classList.toggle("on", index === idx);
    fl.append(p);
  });
  imm.innerHTML = "";
  rows.forEach(({ line, index }) => {
    const p = document.createElement("p");
    appendLyricText(p, line);
    p.classList.toggle("on", index === idx);
    imm.append(p);
  });
}
function updateLyrics() {
  if (lyricStatus !== "ready" || !lyricLines.length) return;
  const idx = currentLyricIndex();
  if (idx === lastLyricIndex) return;
  lastLyricIndex = idx;
  renderLyrics();
  highlightLyricsPanel(idx);
}
function lyricsPanelOpen() {
  return document.querySelector(".deck-wrap").classList.contains("lyrics-open");
}
function setLyricsOpen(on) {
  const wrap = document.querySelector(".deck-wrap");
  wrap.classList.toggle("lyrics-open", on);
  if (on) {
    renderLyricsPanel(true);
    requestAnimationFrame(() => highlightLyricsPanel(currentLyricIndex(), true));
    $("lyricsClose").focus();
  } else {
    $("floatLyricsBtn").focus();
  }
}
function renderLyricsPanel(force) {
  const list = $("lyricsList");
  if (!list) return;
  const key = lyricTrack + "|" + lyricStatus + "|" + lyricLines.length + "|" + (lyricLines[0] ? lyricLines[0].text : "") + "|" + (state.lyricTranslation ? "t" : "n") + lyricTransLines.length;
  if (!force && list.dataset.key === key) { highlightLyricsPanel(currentLyricIndex()); return; }
  list.dataset.key = key;
  list.innerHTML = "";
  if (lyricStatus === "loading" || lyricStatus === "none" || lyricStatus === "error") {
    const msg = lyricStatus === "loading" ? "正在加载歌词…" : lyricStatus === "none" ? "暂无歌词" : "歌词加载失败";
    const empty = document.createElement("div");
    empty.className = "lyrics-empty";
    empty.textContent = msg;
    list.append(empty);
    return;
  }
  lyricLines.forEach((line, i) => {
    const p = document.createElement("p");
    p.className = "ly-line";
    p.tabIndex = 0;
    p.setAttribute("role", "button");
    p.dataset.i = i;
    p.dataset.t = line.t;
    appendLyricText(p, line);
    const trans = translationAt(line.t);
    p.setAttribute("aria-label", line.text + (trans ? "，" + trans : "") + "，点击跳转");
    p.addEventListener("click", () => seekToLyric(line.t));
    p.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); seekToLyric(line.t); }
    });
    list.append(p);
  });
  highlightLyricsPanel(currentLyricIndex(), true);
}
function highlightLyricsPanel(idx, forceScroll) {
  const list = $("lyricsList");
  if (!list) return;
  const lines = list.querySelectorAll(".ly-line");
  if (!lines.length) return;
  lines.forEach(p => p.classList.toggle("on", Number(p.dataset.i) === idx));
  if (!lyricsPanelOpen() && !forceScroll) return;
  const box = $("lyricsScroll");
  if (!box) return;
  const active = idx >= 0 ? list.querySelector(`.ly-line[data-i="${idx}"]`) : null;
  if (!active) { if (forceScroll) box.scrollTop = 0; return; }
  const target = active.offsetTop - box.clientHeight / 2 + active.offsetHeight / 2;
  box.scrollTo({ top: Math.max(0, target), behavior: forceScroll ? "auto" : "smooth" });
}
function seekToLyric(t) {
  if (realStream && isFinite(audio.duration) && audio.duration > 0) {
    audio.currentTime = Math.min(audio.duration - 0.15, Math.max(0, t));
    progressSec = audio.currentTime;
    updateProgress();
    if (!playing) togglePlay();
  } else {
    toast("先播放这首歌，再点歌词跳转");
  }
}
function setFloatLyrics(on) {
  state.floatLyrics = on;
  $("floatLyrics").classList.toggle("open", on);
  $("lyricsFloat").classList.toggle("on", on);
  $("lyricsFloat").setAttribute("aria-pressed", on ? "true" : "false");
  save();
}
function applyLyricTranslation() {
  const b = $("lyricsTrans");
  if (!b) return;
  b.classList.toggle("on", !!state.lyricTranslation);
  b.setAttribute("aria-pressed", state.lyricTranslation ? "true" : "false");
  renderLyrics();
  renderLyricsPanel(true);
}
function applyLyricSize() {
  state.lyricSize = Math.max(12, Math.min(30, Number(state.lyricSize) || 16));
  $("floatLyrics").style.setProperty("--lyric-size", state.lyricSize + "px");
  $("flSize").textContent = state.lyricSize;
}
function changeLyricSize(delta) {
  state.lyricSize = Math.max(12, Math.min(30, (state.lyricSize || 16) + delta));
  applyLyricSize();
  save();
}
function tauriCore() {
  return window.__TAURI__ && window.__TAURI__.core ? window.__TAURI__.core : null;
}
/* ---------- desktop pet window ---------- */
const PET_SIZES = [
  { id: "mini", label: "迷你", w: 200, h: 280 },
  { id: "small", label: "小", w: 260, h: 360 },
  { id: "medium", label: "中", w: 340, h: 470 },
  { id: "large", label: "大", w: 460, h: 640 }
];
const PET_DIALOGUE_KEY = "al-pet-dialogue";
function petMemorySummary() {
  try {
    const raw = JSON.parse(localStorage.getItem(PET_DIALOGUE_KEY) || "null");
    const cutoff = Date.now() - 30 * 86400000;
    const h = (raw && Array.isArray(raw.history) ? raw.history : []).filter(x => x && Number(x.t) >= cutoff);
    const tally = field => {
      const m = {};
      h.forEach(x => { if (x[field]) m[x[field]] = (m[x[field]] || 0) + 1; });
      return Object.keys(m).map(name => ({ name, count: m[name] })).sort((a, b) => b.count - a.count);
    };
    return {
      plays: h.length,
      likes: h.filter(x => x.liked).length,
      artists: tally("artist").slice(0, 3),
      albums: tally("album").slice(0, 3)
    };
  } catch (e) { return { plays: 0, likes: 0, artists: [], albums: [] }; }
}
function petMemoryHtml() {
  const m = petMemorySummary();
  if (!m.plays) return '<p class="set-note">还没有足够的播放记录。人偶只记得最近 30 天你放过的唱片。</p>';
  const fmt = arr => arr.length ? arr.map(x => `${escHtml(x.name)} ×${x.count}`).join("、") : "—";
  return `<p>最近 30 天 · ${m.plays} 次播放 · ${m.likes} 次收藏</p>
    <p>最常听：${fmt(m.artists)}</p>
    <p>最常翻：${fmt(m.albums)}</p>`;
}
function petSizeSpec() {
  return PET_SIZES.find(s => s.id === state.petSize) || PET_SIZES[1];
}
function setPetSize(id) {
  if (!PET_SIZES.some(s => s.id === id)) return;
  state.petSize = id;
  save();
  const spec = petSizeSpec();
  const core = tauriCore();
  if (core && state.pet) core.invoke("pet_set_size", { width: spec.w, height: spec.h }).catch(() => {});
  broadcastPetState();
}
function cyclePetSize() {
  const i = PET_SIZES.findIndex(s => s.id === state.petSize);
  const next = PET_SIZES[(i + 1 + PET_SIZES.length) % PET_SIZES.length];
  setPetSize(next.id);
  return next;
}
function petSnapshot() {
  const r = currentRec || RECORDS[0];
  const meta = metaOf(r);
  return {
    title: r.title || "AL Music",
    artist: r.short || meta.artist || "",
    album: meta.album || "",
    playing: !!playing,
    liked: isFav(state.currentCat),
    loop: !!state.repeat,
    shuffle: !!state.shuffle,
    cat: r.cat || "",
    lyric: petLyricLine(r),
    size: state.petSize
  };
}
function broadcastPetState() {
  const ev = window.__TAURI__ && window.__TAURI__.event;
  if (!ev || typeof ev.emit !== "function") return;
  ev.emit("pet-state", petSnapshot()).catch(() => {});
}
function petEvent(type, extra) {
  const ev = window.__TAURI__ && window.__TAURI__.event;
  if (!ev || typeof ev.emit !== "function") return;
  ev.emit("pet-event", Object.assign({ type, at: Date.now() }, extra || {})).catch(() => {});
}
async function openPetWindow() {
  const core = tauriCore();
  if (!core) { toast("桌面人偶仅桌面版可用"); return; }
  const spec = petSizeSpec();
  try {
    await core.invoke("pet_open", { width: spec.w, height: spec.h });
    state.pet = true;
    save();
    setTimeout(broadcastPetState, 700);
    setTimeout(broadcastPetState, 2200);
  } catch (e) { toast("打开桌面人偶失败：" + (e.message || e)); }
}
async function closePetWindow() {
  state.pet = false;
  save();
  const core = tauriCore();
  if (core) { try { await core.invoke("pet_close"); } catch (e) {} }
}
function togglePet() { return state.pet ? closePetWindow() : openPetWindow(); }
function bindTrayEvents() {
  const ev = window.__TAURI__ && window.__TAURI__.event;
  if (!ev || typeof ev.listen !== "function") return;
  ev.listen("tray-media", e => {
    const action = e && e.payload;
    if (action === "play_pause") togglePlay();
    else if (action === "prev") prevTrack();
    else if (action === "next") nextTrack();
  }).catch(() => {});
  ev.listen("tray-pet", () => { togglePet(); }).catch(() => {});
  ev.listen("pet-control", e => {
    const action = e && e.payload;
    if (action === "play_pause") togglePlay();
    else if (action === "prev") prevTrack();
    else if (action === "next") nextTrack();
    else if (action === "like") toggleFavorite(currentRecord());
    else if (action === "size") cyclePetSize();
    else if (action === "request-state") broadcastPetState();
    else if (action === "hidden") { state.pet = false; save(); }
  }).catch(() => {});
  ev.listen("pet-hidden", () => { state.pet = false; save(); }).catch(() => {});
}
async function setMini(on, opts) {
  state.mini = !!on;
  save();
  const store = document.querySelector(".store");
  const core = tauriCore();
  if (state.mini && core) {
    try {
      await core.invoke("set_mini_mode", { enabled: true });
      document.documentElement.dataset.window = "mini";
      store.classList.remove("mini");
      return;
    } catch (e) { console.warn("compact window unavailable:", e); }
  }
  if (!state.mini && core && document.documentElement.dataset.window === "mini") {
    try { await core.invoke("set_mini_mode", { enabled: false }); }
    catch (e) { console.warn("restore window failed:", e); }
    document.documentElement.removeAttribute("data-window");
  }
  store.classList.toggle("mini", state.mini);
}
(function bindLyricsDrag() {
  const el = $("floatLyrics");
  let sx = 0, sy = 0, ox = 0, oy = 0, dragging = false;
  el.addEventListener("pointerdown", e => {
    if (e.target.closest("button")) return;
    const r = el.getBoundingClientRect();
    dragging = true; sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
    el.style.transform = "none"; el.style.left = r.left + "px"; el.style.top = r.top + "px"; el.style.bottom = "auto";
    e.preventDefault();
  });
  window.addEventListener("pointermove", e => {
    if (!dragging) return;
    const x = Math.max(8, Math.min(window.innerWidth - el.offsetWidth - 8, ox + e.clientX - sx));
    const y = Math.max(8, Math.min(window.innerHeight - el.offsetHeight - 8, oy + e.clientY - sy));
    el.style.left = x + "px"; el.style.top = y + "px";
  });
  window.addEventListener("pointerup", () => { dragging = false; });
})();

/* ---------- bindings ---------- */
$("trPlay").addEventListener("click", () => togglePlay());
$("trNext").addEventListener("click", () => nextTrack());
$("trPrev").addEventListener("click", prevTrack);
$("immPlay").addEventListener("click", () => togglePlay());
$("immNext").addEventListener("click", () => nextTrack());
$("immPrev").addEventListener("click", prevTrack);
$("favBtn").addEventListener("click", () => toggleFavorite(currentRecord()));
$("queueBtn").addEventListener("click", toggleQueue);
document.querySelector(".queue-chip").addEventListener("click", toggleQueue);
$("crateListBtn").addEventListener("click", focusCrateQueue);
$("cqClear").addEventListener("click", () => { state.queue = []; save(); renderQueue(); toast("待播箱已清空"); });
$("cqShuffle").addEventListener("click", () => {
  state.shuffle = !state.shuffle;
  save(); syncQueueModes();
  petEvent("shuffle", { on: state.shuffle });
  toast(state.shuffle ? "随机播放已开启" : "随机播放已关闭");
});
$("cqRepeat").addEventListener("click", () => {
  state.repeat = !state.repeat;
  save(); syncQueueModes();
  petEvent("repeat", { on: state.repeat });
  toast(state.repeat ? "单曲循环已开启" : "单曲循环已关闭");
});
$("volume").addEventListener("input", () => { state.volume = Number($("volume").value); state.muted = false; $("volVal").textContent = state.volume; audio.volume = state.volume / 100; save(); applyMute(); });
$("miniMute").addEventListener("click", toggleMute);
$("flipBtn").addEventListener("click", () => paperLabel.classList.add("flipped"));
$("flipBack").addEventListener("click", () => paperLabel.classList.remove("flipped"));
$("qualityBtn").addEventListener("click", e => {
  e.stopPropagation();
  const pop = $("qualityPop");
  if (!pop) return;
  if (pop.hidden) openQualityPop();
  else pop.hidden = true;
});
document.querySelectorAll("#qualityPop [data-q]").forEach(b => b.addEventListener("click", e => {
  e.stopPropagation();
  setQuality(b.dataset.q);
}));
document.addEventListener("click", e => {
  const pop = $("qualityPop");
  if (pop && !pop.hidden && !pop.contains(e.target) && e.target !== $("qualityBtn")) pop.hidden = true;
});
$("prevBtn").addEventListener("click", () => {
  const len = state.queue.length; if (!len) return;
  idx = (idx - 1 + len) % len; renderCrate();
});
$("nextBtn").addEventListener("click", () => {
  const len = state.queue.length; if (!len) return;
  idx = (idx + 1) % len; renderCrate();
});
$("crateStage").addEventListener("wheel", e => {
  e.preventDefault();
  const len = state.queue.length; if (!len) return;
  idx = (idx + (e.deltaY > 0 ? 1 : -1) + len) % len;
  renderCrate();
}, { passive: false });
$("pullBtn").addEventListener("click", pullCurrent);
$("nextPlayBtn").addEventListener("click", () => {
  if (!state.queue.length) { toast("待播箱是空的"); return; }
  idx = Math.min(idx, state.queue.length - 1);
  const cat = state.queue.splice(idx, 1)[0];
  state.queue.unshift(cat);
  idx = 0;
  save(); renderQueue();
  toast("已置顶 · " + recByCat(cat).title);
});
$("queueAddBtn").addEventListener("click", () => {
  if (!state.queue.length) { toast("待播箱是空的"); return; }
  idx = Math.min(idx, state.queue.length - 1);
  const cat = state.queue.splice(idx, 1)[0];
  save(); renderQueue();
  toast("已移出待播箱 · " + recByCat(cat).title);
});
function handleSearchInput() {
  renderSearch();
  clearTimeout(searchTimer);
  const q = $("searchInput").value.trim();
  if (!q) { searchSeq++; remoteResults = []; remoteAlbums = []; remoteArtists = []; remoteQuery = ""; remotePage = 0; remoteEnds = { songs: true, albums: true, artists: true }; remoteLoadingMore = false; remoteState = "idle"; renderSearch(); return; }
  searchTimer = setTimeout(() => runRemoteSearch(q), 300);
}
$("searchInput").addEventListener("input", e => { if (e && e.isComposing) return; handleSearchInput(); });
$("searchInput").addEventListener("compositionend", handleSearchInput);
$("searchInput").addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.isComposing || e.keyCode === 229) return;
  clearTimeout(searchTimer);
  runRemoteSearch($("searchInput").value.trim());
});
document.querySelectorAll(".search-tab").forEach((b, i, all) => {
  b.addEventListener("click", () => setSearchTab(b.dataset.searchTab));
  b.addEventListener("keydown", e => {
    let target = null;
    if (e.key === "ArrowRight") target = all[(i + 1) % all.length];
    else if (e.key === "ArrowLeft") target = all[(i - 1 + all.length) % all.length];
    else if (e.key === "Home") target = all[0];
    else if (e.key === "End") target = all[all.length - 1];
    if (!target) return;
    e.preventDefault();
    target.focus();
    setSearchTab(target.dataset.searchTab);
  });
});
$("searchClear").addEventListener("click", () => {
  $("searchInput").value = "";
  clearTimeout(searchTimer);
  searchSeq++;
  remoteResults = [];
  remoteAlbums = [];
  remoteArtists = [];
  remoteQuery = "";
  remotePage = 0;
  remoteEnds = { songs: true, albums: true, artists: true };
  remoteLoadingMore = false;
  remoteState = "idle";
  searchTab = "all";
  renderSearch();
  $("searchInput").focus();
});
$("searchResults").addEventListener("click", e => {
  if (e.target.closest("#clearSearchHistory")) {
    searchHistory = [];
    saveSearchHistory();
    renderSearch();
    return;
  }
  const chip = e.target.closest("[data-suggest],[data-history]");
  if (!chip) return;
  const q = chip.dataset.suggest || chip.dataset.history;
  $("searchInput").value = q;
  clearTimeout(searchTimer);
  runRemoteSearch(q);
});
$("floatLyricsBtn").addEventListener("click", () => setLyricsOpen(!lyricsPanelOpen()));
$("lyricsClose").addEventListener("click", () => setLyricsOpen(false));
$("lyricsFloat").addEventListener("click", () => setFloatLyrics(!state.floatLyrics));
$("lyricsTrans").addEventListener("click", () => {
  state.lyricTranslation = !state.lyricTranslation;
  save();
  applyLyricTranslation();
});
$("lyricsPlay").addEventListener("click", togglePlay);
$("lyricsPrev").addEventListener("click", prevTrack);
$("lyricsNext").addEventListener("click", () => nextTrack());
$("flClose").addEventListener("click", () => setFloatLyrics(false));
$("flMinus").addEventListener("click", () => changeLyricSize(-2));
$("flPlus").addEventListener("click", () => changeLyricSize(2));
$("miniToggle").addEventListener("click", () => setMini(true));
  $("petToggle").addEventListener("click", () => togglePet());
$("miniExpand").addEventListener("click", () => setMini(false));
$("miniClose").addEventListener("click", () => {
  const core = tauriCore();
  if (core) core.invoke("window_close").catch(() => {});
  else setMini(false);
});
$("miniPlay").addEventListener("click", () => togglePlay());
$("miniPrev").addEventListener("click", prevTrack);
$("miniNext").addEventListener("click", () => nextTrack());
$("miniQueue").addEventListener("click", toggleQueue);
$("miniLike").addEventListener("click", () => toggleFavorite(currentRecord()));
$("miniCover").addEventListener("click", openImmersive);
$("helpBtn").addEventListener("click", () => openDialog("helpMask", () => $("helpClose")));
$("helpClose").addEventListener("click", () => closeDialog("helpMask"));
$("helpMask").addEventListener("click", e => { if (e.target === $("helpMask")) closeDialog("helpMask"); });
$("playlistsRoot").addEventListener("click", e => {
  if (e.target.id === "exportBackup") exportBackup();
  else if (e.target.id === "importBackup") $("importFile").click();
  else if (e.target.id === "neOpen") openNetease();
});
$("importFile").addEventListener("change", e => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => { try { importBackup(String(reader.result)); } catch (err) { toast("导入失败：备份格式无效"); } };
  reader.readAsText(f);
  e.target.value = "";
});
$("neClose").addEventListener("click", () => {
  stopNeQrPolling();
  closeDialog("neMask");
});
$("neMask").addEventListener("click", e => {
  if (e.target !== $("neMask")) return;
  stopNeQrPolling();
  closeDialog("neMask");
});
$("neLoginBtn").addEventListener("click", startNeQr);
$("neCookieBtn").addEventListener("click", loginWithCookie);
$("neOpenWeb").addEventListener("click", openNeteaseWeb);
$("nePasteCookie").addEventListener("click", pasteCookieFromClipboard);
$("neExpiredBtn").addEventListener("click", startNeQr);
$("neLogout").addEventListener("click", async () => {
  try { await apiFetch("/api/netease/logout", { method: "POST" }); } catch (e) {}
  stopNeQrPolling();
  clearNeteaseExpired();
  resetDaily();
  neShow(false);
  $("neHint").textContent = NE_HINT_DEFAULT;
  toast("已退出网易云账号");
});
$("neImport").addEventListener("click", importSelectedNetease);
$("neSelectAll").addEventListener("click", () => {
  const boxes = document.querySelectorAll("#nePlaylists input");
  const anyUnchecked = Array.from(boxes).some(b => !b.checked);
  boxes.forEach(b => { b.checked = anyUnchecked; });
});

const toastEl = $("toast");
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastEl._h);
  toastEl._h = setTimeout(() => toastEl.classList.remove("show"), 1600);
}

/* ---------- dialog manager: focus trap, inert background, return focus ---------- */
const dialogStack = [];
const dialogReturnFocus = new Map();
function focusableIn(root) {
  return Array.from(root.querySelectorAll('button:not([disabled]):not([hidden]),[href],input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'))
    .filter(el => el.getClientRects().length > 0);
}
function applyDialogInert() {
  const top = dialogStack[dialogStack.length - 1] || null;
  const store = document.querySelector(".store");
  if (!store) return;
  const setInert = (els, on) => els.forEach(el => { if (!el) return; if (on) el.setAttribute("inert", ""); else el.removeAttribute("inert"); });
  if (!top) {
    store.removeAttribute("inert");
    setInert([...document.querySelectorAll(".view")], false);
    setInert([document.querySelector(".band"), document.querySelector(".mini-bar"), document.querySelector(".deck-wrap")], false);
    return;
  }
  if (top === "detailSheet") {
    store.removeAttribute("inert");
    setInert([...document.querySelectorAll(".view")], true);
    setInert([document.querySelector(".band"), document.querySelector(".mini-bar"), document.querySelector(".deck-wrap")], true);
  } else {
    store.setAttribute("inert", "");
  }
}
function openDialog(id, focusTarget) {
  const mask = $(id);
  if (!mask) return;
  if (!dialogStack.includes(id)) {
    let active = document.activeElement;
    if (active && active.closest && active.closest("#ctxMenu")) active = ctxReturnFocus;
    dialogReturnFocus.set(id, active && active !== document.body ? active : null);
    dialogStack.push(id);
  }
  mask.classList.add("open");
  if (id === "closeMask") mask.hidden = false;
  applyDialogInert();
  setTimeout(() => {
    if (dialogStack[dialogStack.length - 1] !== id) return;
    let target = typeof focusTarget === "function" ? focusTarget() : (focusTarget && $(focusTarget));
    if (!target) target = focusableIn(mask)[0];
    if (target) {
      if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      try { target.focus(); } catch (e) {}
    }
  }, 30);
}
function closeDialog(id, opts) {
  opts = opts || {};
  const mask = $(id);
  if (mask) { mask.classList.remove("open"); if (id === "closeMask") mask.hidden = true; }
  const at = dialogStack.indexOf(id);
  if (at >= 0) dialogStack.splice(at, 1);
  applyDialogInert();
  const prev = dialogReturnFocus.get(id);
  dialogReturnFocus.delete(id);
  if (!opts.noRestore && prev && prev.isConnected && typeof prev.focus === "function") {
    try { prev.focus(); } catch (e) {}
  }
}
function openDialogId() { return dialogStack[dialogStack.length - 1] || ""; }
document.addEventListener("keydown", e => {
  if (e.key !== "Tab") return;
  const id = openDialogId();
  if (!id) return;
  const mask = $(id);
  if (!mask) return;
  const list = focusableIn(mask);
  if (!list.length) { e.preventDefault(); return; }
  const first = list[0], last = list[list.length - 1];
  const active = document.activeElement;
  if (!mask.contains(active)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
  if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
}, true);

/* ---------- keyboard ---------- */
function shortcutContextBlocked(e) {
  if (document.body.classList.contains("license-locked")) return true;
  if (dialogStack.some(id => id !== "immersive")) return true;
  const t = e.target;
  if (!t || !t.closest) return false;
  if (t.closest("input,textarea,select,button,a,[role=button],[role=tab],[role=slider],[role=menuitem],[contenteditable='true']")) return true;
  return false;
}
document.addEventListener("keydown", e => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === "Escape") {
    const top = openDialogId();
    if (top) {
      e.preventDefault();
      if (top === "detailSheet") {
        if (detailStack.length) detailBack(); else closeDetail();
        return;
      }
      if (top === "immersive") { closeImmersive(); return; }
      if (top === "modalMask") { closeModal(); return; }
      if (top === "neMask") stopNeQrPolling();
      closeDialog(top);
      return;
    }
    if (state.view === "playlists" && state.playlistOpen) {
      e.preventDefault();
      state.playlistOpen = null;
      renderPlaylists();
      return;
    }
    if ($("ctxMenu").classList.contains("open")) { e.preventDefault(); closeCtxMenu(true); return; }
    if (lyricsPanelOpen()) { e.preventDefault(); setLyricsOpen(false); return; }
    return;
  }
  if (e.defaultPrevented) return;
  if (e.key === "Backspace" && $("detailSheet").classList.contains("open") && detailStack.length) {
    e.preventDefault();
    detailBack();
    return;
  }
  if (e.key === "Backspace" && state.view === "playlists" && state.playlistOpen) {
    e.preventDefault();
    state.playlistOpen = null;
    renderPlaylists();
    return;
  }
  if (shortcutContextBlocked(e)) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === "Space") { e.preventDefault(); togglePlay(); }
  else if (e.code === "ArrowRight") nextTrack();
  else if (e.code === "ArrowLeft") prevTrack();
  else if (e.key.toLowerCase() === "l") toggleFavorite(currentRecord());
  else if (e.key.toLowerCase() === "q") toggleQueue();
  else if (e.key.toLowerCase() === "m") setMini(!state.mini);
  else if (e.key.toLowerCase() === "p") togglePet();
  else if (e.key.toLowerCase() === "y") setFloatLyrics(!state.floatLyrics);
  else if (e.key === "?") { if ($("helpMask").classList.contains("open")) closeDialog("helpMask"); else openDialog("helpMask", () => $("helpClose")); }
  else if (e.key === "/") { e.preventDefault(); setView("search"); $("searchInput").focus(); }
});

/* ---------- init / offline license ---------- */
let appInitialized = false;
let licenseCheckTimer = null;
function init() {
  if (appInitialized) return;
  appInitialized = true;
  currentRec = recByCat(state.currentCat) || RECORDS[0];
  applySpeed();
  updateQualityBadge(null);
  checkServer();
  renderChartPicker();
  loadCharts();
  if (shelfCache && RECORDS.length >= 18) {
    $("shelfMeta").textContent = currentChartName() + " · 18 张 · 悬停翻看 · 右键更多";
    $("shelfFootNote").textContent = currentChartName() + " · 真实音源 · 点击即播";
  }
  if (state.mini) setMini(true, { silent: true });
  $("floatLyrics").classList.toggle("open", !!state.floatLyrics);
  $("lyricsFloat").classList.toggle("on", !!state.floatLyrics);
  $("lyricsFloat").setAttribute("aria-pressed", state.floatLyrics ? "true" : "false");
  applyLyricSize();
  applyLyricTranslation();
  applyMute();
  syncQualityUI();
  bindTrayEvents();
  $("volume").value = state.volume;
  $("volVal").textContent = state.volume;
  syncQueueModes();
  updateNowPlaying(currentRecord());
  if (state.pet) openPetWindow();
  updateProgress();
  renderWall();
  renderBSide();
  renderCrate();
  renderQueue();
  renderLiked();
  renderRecent();
  renderPlaylists();
  renderSearch();
  setView(state.view || "shelf");
  markPlayingRows();
  document.querySelectorAll("button[title]").forEach(b => {
    if (!b.getAttribute("aria-label")) b.setAttribute("aria-label", b.title);
  });
  if ("mediaSession" in navigator) {
    const ms = navigator.mediaSession;
    const setAction = (name, fn) => { try { ms.setActionHandler(name, fn); } catch (e) {} };
    setAction("play", () => { if (!playing) togglePlay(); });
    setAction("pause", () => { if (playing) togglePlay(); });
    setAction("previoustrack", prevTrack);
    setAction("nexttrack", () => nextTrack());
    setAction("seekto", d => {
      if (!realStream || !d || !Number.isFinite(d.seekTime)) return;
      const dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : liveDuration();
      audio.currentTime = Math.min(dur - 0.15, Math.max(0, d.seekTime));
      progressSec = audio.currentTime;
      updateProgress();
    });
  }
  clearInterval(licenseCheckTimer);
  licenseCheckTimer = setInterval(async () => {
    try {
      const st = await apiFetch("/api/license/status");
      if (!st.valid) {
        showLicenseMask(st);
        setLicenseMsg(st.reason || "许可证已失效", "error");
      }
    } catch (e) {}
  }, 6 * 60 * 60 * 1000);
  refreshShelf();
  setTimeout(() => {
    if (state.updateAutoCheck === false) return;
    checkUpdate(false);
  }, 4000);
}
function setLicenseMsg(text, cls) {
  const el = $("licenseStatus");
  if (!el) return;
  el.textContent = text;
  el.className = "license-status" + (cls ? " " + cls : "");
}
function showLicenseMask(status) {
  document.body.classList.remove("booting");
  document.body.classList.add("license-locked");
  $("licenseMask").classList.add("open");
  if (status && status.device) $("licenseDevice").textContent = status.device;
}
function unlockApp() {
  document.body.classList.remove("booting");
  document.body.classList.remove("license-locked");
  $("licenseMask").classList.remove("open");
  init();
}
async function fetchLicenseStatus() {
  let lastError = null;
  for (let i = 0; i < 4; i++) {
    try { return await apiFetch("/api/license/status"); }
    catch (e) {
      lastError = e;
      await new Promise(resolve => setTimeout(resolve, 700));
    }
  }
  throw lastError || new Error("license status unavailable");
}
async function boot() {
  $("licenseDevice").textContent = "读取中…";
  setLicenseMsg("正在检测授权…");
  try {
    const st = await fetchLicenseStatus();
    if (st.valid) {
      const exp = st.license && st.license.expires_at
        ? new Date(st.license.expires_at * 1000).toLocaleDateString()
        : "";
      setLicenseMsg("授权有效" + (exp ? " · 到期 " + exp : ""), "ok");
      setTimeout(unlockApp, 120);
    } else {
      showLicenseMask(st);
      setLicenseMsg(st.reason || "未激活，请粘贴许可证", "error");
    }
  } catch (e) {
    document.body.classList.remove("booting");
    showLicenseMask(null);
    $("licenseDevice").textContent = "—";
    setLicenseMsg("音源服务未启动，请点「重新检测」", "error");
  }
}
async function activateLicense() {
  const text = $("licenseInput").value.trim();
  if (!text) { setLicenseMsg("请先粘贴许可证 JSON", "error"); return; }
  let license;
  try { license = JSON.parse(text); }
  catch (e) { setLicenseMsg("许可证 JSON 格式错误", "error"); return; }
  setLicenseMsg("正在校验许可证…");
  try {
    const st = await apiFetch("/api/license/activate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ license })
    });
    if (st.valid) {
      const exp = st.license && st.license.expires_at
        ? new Date(st.license.expires_at * 1000).toLocaleDateString()
        : "";
      setLicenseMsg("激活成功" + (exp ? " · 到期 " + exp : ""), "ok");
      $("licenseInput").value = "";
      setTimeout(unlockApp, 350);
    } else {
      setLicenseMsg(st.reason || "许可证无效", "error");
    }
  } catch (e) {
    setLicenseMsg(e.message || "激活失败", "error");
  }
}
async function copyDeviceCode() {
  const device = $("licenseDevice").textContent.trim();
  if (!device || device === "—") return;
  try {
    await navigator.clipboard.writeText(device);
    setLicenseMsg("设备码已复制", "ok");
  } catch (e) {
    try {
      const range = document.createRange();
      range.selectNodeContents($("licenseDevice"));
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand("copy");
      setLicenseMsg("设备码已选中，请手动复制", "ok");
    } catch (err) {
      setLicenseMsg("复制失败，请手动选中设备码", "error");
    }
  }
}
$("licenseActivate").addEventListener("click", activateLicense);
$("licenseRetry").addEventListener("click", boot);
$("licenseCopy").addEventListener("click", copyDeviceCode);
/* ---------- close behaviour (tray / quit / ask) ---------- */
function closeBehaviorPref() {
  return ["ask", "tray", "exit"].includes(state.closeBehavior) ? state.closeBehavior : "ask";
}
function setCloseBehavior(v) {
  state.closeBehavior = ["ask", "tray", "exit"].includes(v) ? v : "ask";
  save();
  const sel = $("setCloseBehavior");
  if (sel) sel.value = state.closeBehavior;
}
function showClosePrompt() {
  const mask = $("closeMask");
  if (!mask) return;
  $("closeRemember").checked = false;
  openDialog("closeMask", () => $("closeTray"));
}
function hideClosePrompt() {
  closeDialog("closeMask");
}
function hideToTray() {
  const core = tauriCore();
  if (core) core.invoke("window_close").catch(() => {});
  else toast("已模拟：隐藏到系统托盘");
}
function quitApp() {
  const core = tauriCore();
  if (core) core.invoke("window_quit").catch(() => {});
  else toast("已模拟：退出程序");
}
function requestClose() {
  const mask = $("closeMask");
  if (mask && !mask.hidden) return;
  const pref = closeBehaviorPref();
  if (pref === "tray") { hideToTray(); return; }
  if (pref === "exit") { quitApp(); return; }
  showClosePrompt();
}
$("closeCancel").addEventListener("click", hideClosePrompt);
$("closeTray").addEventListener("click", () => {
  if ($("closeRemember").checked) setCloseBehavior("tray");
  hideClosePrompt();
  hideToTray();
});
$("closeExit").addEventListener("click", () => {
  if ($("closeRemember").checked) setCloseBehavior("exit");
  hideClosePrompt();
  quitApp();
});
$("closeMask").addEventListener("click", e => { if (e.target === $("closeMask")) hideClosePrompt(); });
document.addEventListener("keydown", e => {
  if (!$("closeMask").hidden && e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    hideClosePrompt();
  }
}, true);
/* ---------- window chrome (Tauri only) ---------- */
function setupWindowChrome() {
  const core = tauriCore();
  const ctrl = $("winCtrl");
  if (!core || !ctrl) return;
  const invoke = (cmd, args) => {
    try { return Promise.resolve(core.invoke(cmd, args)); }
    catch (e) { return Promise.reject(e); }
  };
  document.documentElement.dataset.shell = "tauri";
  ctrl.hidden = false;
  if (window.__TAURI__.window && window.__TAURI__.window.getCurrentWindow) {
    const tauriWindow = window.__TAURI__.window.getCurrentWindow();
    document.querySelectorAll(".rz").forEach(handle => {
      handle.addEventListener("pointerdown", e => {
        e.preventDefault();
        try { tauriWindow.startResizeDragging(handle.dataset.dir).catch(() => {}); } catch (err) {}
      });
    });
  }
  const maxBtn = $("winMax");
  const maxIco = maxBtn.querySelector(".ico-max");
  const restoreIco = maxBtn.querySelector(".ico-restore");
  let refreshTimer = null;
  async function refreshWindowState() {
    try {
      const maximized = await invoke("window_is_maximized");
      maxIco.hidden = !!maximized;
      restoreIco.hidden = !maximized;
      maxBtn.title = maximized ? "还原" : "最大化";
      maxBtn.setAttribute("aria-label", maxBtn.title);
    } catch (e) {}
  }
  $("winMin").addEventListener("click", () => invoke("window_minimize").catch(() => {}));
  maxBtn.addEventListener("click", async () => {
    try { await invoke("window_toggle_maximize"); } catch (e) {}
    refreshWindowState();
  });
  $("winClose").addEventListener("click", () => requestClose());
  const tauriEvents = window.__TAURI__ && window.__TAURI__.event;
  if (tauriEvents && typeof tauriEvents.listen === "function") {
    tauriEvents.listen("close-requested", () => requestClose()).catch(() => {});
  }
  const band = document.querySelector(".band");
  band.addEventListener("dblclick", e => {
    if (e.target.closest("button,.tab,.queue-chip,.help-chip,.stamp-open,a,input")) return;
    invoke("window_toggle_maximize").then(refreshWindowState).catch(() => {});
  });
  window.addEventListener("resize", () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refreshWindowState, 120);
  });
  refreshWindowState();
}
setupWindowChrome();
boot();