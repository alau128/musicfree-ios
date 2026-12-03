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
        updatedAt: raw.updatedAt || 0
      };
    }
  } catch (e) {}
  return null;
}
const shelfCache = loadShelfCache();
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
    save();
  }
}
const catLabel = r => (r && (r.catalog || r.cat)) || "";
const fallbackCover = i => "assets/covers/cover" + ((Number(i || 0) % 8) + 1) + ".jpg";
const recByCat = cat => RECORDS.find(r => r.cat === cat) || KNOWN_RECORDS[cat] || REMOTE_INDEX[cat] || (state && state.importedTracks ? state.importedTracks[cat] : undefined);
function metaOf(r) {
  if (r.album) return { artist: r.short || r.artist, album: r.album };
  const parts = r.artist.split(" · ");
  return { artist: parts[0] || r.short, album: parts.slice(1).join(" · ") || "单曲" };
}
const $ = id => document.getElementById(id);
const SAVE_KEY = "alrecords-demo-v1";

function defaultState() {
  return { favorites: [], playlists: [], queue: [], history: [], volume: 72, shuffle: false, repeat: false, currentCat: RECORDS[0].cat, view: "shelf", mini: false, floatLyrics: false, lyricSize: 16, importedTracks: {}, speed: 33, quality: "auto", cacheLimit: 512 };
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
    s.playlists = (s.playlists || []).filter(p => p && p.id && p.name).map(p => ({ id: p.id, name: p.name, cats: (p.cats || []).filter(valid) }));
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
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {} }

let currentRec = recByCat(state.currentCat) || RECORDS[0];
const API = "http://127.0.0.1:41234";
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
let queueDragIndex = null;
let modalCallback = null;

const vinyl = $("vinyl"), tonearm = $("tonearm"), lamp = $("lamp"), platter = $("platter"), paperLabel = $("paperLabel");
const currentRecord = () => currentRec;
function fmt(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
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
function updateQualityBadge(q) {
  const el = $("qualityBadge");
  if (!el) return;
  el.textContent = q ? (QUALITY_LABEL[q] || q) : "无音源";
  el.classList.toggle("q-master", q === "master");
}
function liveDuration() {
  if (realStream && isFinite(audio.duration) && audio.duration > 0) return audio.duration;
  return currentRec.dur || 1;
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
  if (progressSec >= liveDuration()) { progressSec = 0; nextTrack(); return; }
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
}
function togglePlay() {
  if (resolving) return;
  if (!playing && currentRec.songId && !realStream) { startRealSource(currentRec); return; }
  setPlaying(!playing);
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
}
function markPlayingRows() {
  document.querySelectorAll(".trow").forEach(el => el.classList.toggle("playing", el.dataset.cat === state.currentCat));
  document.querySelectorAll(".search-rec").forEach(el => el.classList.toggle("playing", el.dataset.cat === state.currentCat));
}
function stopRealPlayback() {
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
async function startRealSource(rec) {
  if (resolving) return;
  if (!rec.songId) { updateQualityBadge(null); return; }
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
    const res = await fetch(API + "/api/resolve?" + params.toString());
    if (!res.ok) throw new Error("resolve " + res.status);
    const data = await res.json();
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
    if (currentRec.cat !== rec.cat) { stopRealPlayback(); return; }
    progressSec = 0;
    setPlaying(true);
    updateProgress();
    updateQualityBadge(data.quality);
    toast("已切到" + (QUALITY_LABEL[data.quality] || data.quality) + "音质");
  } catch (e) {
    if (currentRec.cat === rec.cat) {
      realStream = false;
      updateQualityBadge(null);
      setPlaying(false);
      toast("音源获取失败：" + (e.message || "不可用"));
    }
  } finally {
    resolving = false;
  }
}
audio.addEventListener("timeupdate", () => {
  if (!realStream) return;
  progressSec = audio.currentTime || 0;
  updateProgress();
});
audio.addEventListener("loadedmetadata", () => { if (realStream) updateProgress(); });
audio.addEventListener("ended", () => { if (realStream) nextTrack(); });
audio.addEventListener("error", () => {
  if (!realStream) return;
  realStream = false;
  updateQualityBadge(null);
  setPlaying(false);
  toast("播放中断，音源不可用");
});
function playRecord(rec) {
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
}
function nextTrack() {
  if (state.queue.length) {
    const cat = state.queue.shift();
    save(); renderQueue();
    const r = recByCat(cat);
    if (r) { playRecord(r); return; }
  }
  if (state.repeat) { playRecord(currentRec); return; }
  const ctx = contextFor(currentRec);
  if (state.shuffle) { playRecord(ctx[Math.floor(Math.random() * ctx.length)]); return; }
  const i = ctx.findIndex(r => r.cat === currentRec.cat);
  playRecord(ctx[(i + 1 + ctx.length) % ctx.length]);
}
function prevTrack() {
  const ctx = contextFor(currentRec);
  const i = ctx.findIndex(r => r.cat === currentRec.cat);
  playRecord(ctx[(i - 1 + ctx.length) % ctx.length]);
}
function seekEvent(e, el) {
  const rect = el.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  progressSec = ratio * liveDuration();
  if (realStream) { try { audio.currentTime = progressSec; } catch (err) {} }
  updateProgress();
}
$("seekBar").addEventListener("click", e => seekEvent(e, e.currentTarget));
$("immBar").addEventListener("click", e => seekEvent(e, e.currentTarget));

/* ---------- favorites ---------- */
function isFav(cat) { return state.favorites.includes(cat); }
function updateFav() {
  $("favBtn").classList.toggle("on", isFav(state.currentCat));
  $("miniLike").classList.toggle("liked", isFav(state.currentCat));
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
  $("qpCount").textContent = state.queue.length + " 首待播";
  renderLabelQueue();
  const list = $("qpList");
  list.innerHTML = "";
  if (!state.queue.length) {
    list.innerHTML = '<div class="qp-empty">队列是空的。<br>在货架 / 列表点「加入队列」，或把唱片拖到底部虚线框。</div>';
    renderCrate();
    return;
  }
  state.queue.forEach((cat, qi) => {
    const r = recByCat(cat);
    if (!r) return;
    const row = document.createElement("div");
    row.className = "qp-row";
    row.innerHTML = `<span class="qp-grip" title="拖动排序">⠿</span><span>${String(qi + 1).padStart(2, "0")}</span><div><b></b><em></em></div><div class="qp-ops"><button data-op="up">↑</button><button data-op="down">↓</button></div><button class="qp-del" data-op="del">×</button>`;
    row.draggable = true;
    row.querySelector("b").textContent = r.title;
    row.querySelector("em").textContent = r.short;
    row.addEventListener("dragstart", e => {
      queueDragIndex = qi;
      row.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      try { e.dataTransfer.setData("text/plain", String(qi)); } catch (err) {}
    });
    row.addEventListener("dragend", () => {
      queueDragIndex = null;
      row.classList.remove("dragging");
      document.querySelectorAll(".qp-row").forEach(x => x.classList.remove("drag-over"));
    });
    row.addEventListener("dragover", e => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; row.classList.add("drag-over"); });
    row.addEventListener("dragleave", () => row.classList.remove("drag-over"));
    row.addEventListener("drop", e => {
      e.preventDefault();
      const to = qi;
      if (queueDragIndex !== null && queueDragIndex !== to) {
        const moved = state.queue.splice(queueDragIndex, 1)[0];
        state.queue.splice(to, 0, moved);
        save(); renderQueue();
      }
      queueDragIndex = null;
    });
    row.addEventListener("click", e => {
      if (e.target.classList.contains("qp-grip")) return;
      const op = e.target.dataset.op;
      if (op === "up") { if (qi > 0) { [state.queue[qi - 1], state.queue[qi]] = [state.queue[qi], state.queue[qi - 1]]; save(); renderQueue(); } return; }
      if (op === "down") { if (qi < state.queue.length - 1) { [state.queue[qi + 1], state.queue[qi]] = [state.queue[qi], state.queue[qi + 1]]; save(); renderQueue(); } return; }
      if (op === "del") { state.queue.splice(qi, 1); save(); renderQueue(); return; }
      state.queue.splice(qi, 1);
      save(); renderQueue();
      playRecord(r);
    });
    makeButtonLike(row, r.title + "，播放并从队列移除", () => row.click());
    list.append(row);
  });
  renderCrate();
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

/* ---------- playlists ---------- */
function smartTracks(id) {
  if (id === "hot") return RECORDS.slice();
  if (id === "liked") return state.favorites.map(recByCat).filter(Boolean);
  if (id === "recent") return state.history.map(recByCat).filter(Boolean);
  const pl = state.playlists.find(p => p.id === id);
  return pl ? pl.cats.map(recByCat).filter(Boolean) : [];
}
function playPlaylistFrom(tracks, index) {
  if (!tracks.length) return;
  const rec = tracks[index];
  state.queue = tracks.slice(index + 1).concat(tracks.slice(0, index)).map(r => r.cat);
  save();
  renderQueue();
  playRecord(rec);
}
function playlistShelf(id, name, tracks, kind, index) {
  const section = document.createElement("section");
  section.className = "pl-shelf" + (tracks.length ? "" : " is-empty");
  const head = document.createElement("div");
  head.className = "pl-shelf-head";
  head.innerHTML = `<span class="pl-shelf-no">${String(index + 1).padStart(2, "0")}</span><span class="pl-plaque"></span><span class="pl-count"></span><span class="spacer"></span><button type="button" class="pbtn" data-act="play">播放全部</button><button type="button" class="pbtn primary" data-act="open">打开</button>`;
  head.querySelector(".pl-plaque").textContent = name;
  head.querySelector(".pl-plaque").title = name;
  head.querySelector(".pl-count").textContent = tracks.length + " 张";
  const row = document.createElement("div");
  row.className = "pl-shelf-row";
  const open = () => { state.playlistOpen = id; renderPlaylists(); };
  head.querySelector(".pl-plaque").addEventListener("click", open);
  head.querySelector('[data-act="open"]').addEventListener("click", open);
  head.querySelector('[data-act="play"]').addEventListener("click", () => playAll(tracks));
  const visible = tracks.length > 6 ? 5 : 6;
  tracks.slice(0, visible).forEach((r, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pl-sleeve";
    b.dataset.cat = r.cat;
    b.setAttribute("aria-label", r.title + " · " + r.short + "，点击播放");
    b.title = r.title + " · " + r.short;
    b.innerHTML = `<span class="pl-sleeve-cat">${escHtml(catLabel(r))}</span><img src="${escHtml(r.cover || fallbackCover(i))}" alt=""><span class="pl-sleeve-title"></span><span class="pl-sleeve-artist"></span>`;
    b.querySelector(".pl-sleeve-title").textContent = r.title;
    b.querySelector(".pl-sleeve-artist").textContent = r.short;
    b.addEventListener("click", () => playPlaylistFrom(tracks, i));
    b.addEventListener("contextmenu", e => { e.preventDefault(); openCtx(r, e.clientX, e.clientY); });
    row.append(b);
  });
  if (tracks.length > 6) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "pl-sleeve pl-more";
    more.innerHTML = `<b>+${tracks.length - visible}</b><span>查看全部</span>`;
    more.addEventListener("click", open);
    row.append(more);
  }
  if (!tracks.length) {
    const empty = document.createElement("div");
    empty.className = "pl-shelf-empty";
    empty.textContent = kind === "user" ? "空货架 · 在唱片上右键「加入歌单」" : "这个货架还空着";
    row.append(empty);
  }
  section.append(head, row);
  const rule = document.createElement("div");
  rule.className = "shelf-rule pl-shelf-rule";
  section.append(rule);
  return section;
}
function newPlaylistShelf() {
  const section = document.createElement("section");
  section.className = "pl-shelf pl-shelf-new";
  section.innerHTML = `<div class="pl-shelf-head"><span class="pl-shelf-no">＋</span><span class="pl-plaque">新货架</span><span class="pl-count">还没有名字</span></div><div class="pl-shelf-row"><button type="button" class="pl-sleeve pl-add" id="plNew"><b>＋</b><span>新建歌单</span><em>把喜欢的唱片摆上来</em></button></div><div class="shelf-rule pl-shelf-rule"></div>`;
  section.querySelector("#plNew").addEventListener("click", () => openPlaylistModal("新建歌单", "", v => createPlaylist(v, null)));
  return section;
}
function renderPlaylists() {
  const root = $("playlistsRoot");
  if (state.playlistOpen) {
    const id = state.playlistOpen;
    const smart = id === "liked" || id === "recent" || id === "hot";
    const user = smart ? null : state.playlists.find(p => p.id === id);
    const name = id === "liked" ? "我喜欢的音乐" : id === "recent" ? "最近播放" : id === "hot" ? "本周热歌" : user ? user.name : "歌单";
    const tracks = smartTracks(id);
    root.innerHTML = "";
    const detail = document.createElement("div");
    detail.className = "pl-detail";
    detail.innerHTML = `<div class="pl-head"><button class="pbtn" id="plBack">‹ 返回货架</button><h2></h2><span class="count"></span><span class="spacer"></span><button class="pbtn primary" id="plPlayAll">播放全部</button>${user ? '<button class="pbtn" id="plRename">重命名</button><button class="pbtn" id="plDelete">删除</button>' : ''}</div><div class="list" id="plList"></div>`;
    root.append(detail);
    detail.querySelector("h2").textContent = name;
    detail.querySelector(".count").textContent = tracks.length + " 张";
    const list = detail.querySelector("#plList");
    if (!tracks.length) list.innerHTML = '<div class="empty">这个歌单还是空的。<br>在唱片上右键「加入歌单」。</div>';
    else tracks.forEach((r, i) => list.append(makeRow(r, { index: i + 1, removeFrom: user ? user.id : null })));
    detail.querySelector("#plBack").onclick = () => { state.playlistOpen = null; renderPlaylists(); };
    detail.querySelector("#plPlayAll").onclick = () => playAll(tracks);
    if (user) {
      detail.querySelector("#plRename").onclick = () => openPlaylistModal("重命名歌单", user.name, v => {
        const n = v.trim(); if (!n) return;
        user.name = n; save(); renderPlaylists(); toast("已重命名");
      });
      detail.querySelector("#plDelete").onclick = () => {
        state.playlists = state.playlists.filter(p => p.id !== user.id);
        state.playlistOpen = null; save(); renderPlaylists(); toast("已删除歌单");
      };
    }
    markPlayingRows();
    return;
  }
  root.innerHTML = `<div class="shelf-head"><h2>MY SHELVES</h2><span>${3 + state.playlists.length} 个货架 · 点击唱片直接播放</span></div><div class="pl-tools"><button class="pbtn" id="neOpen">网易云账号</button><button class="pbtn" id="exportBackup">导出备份 JSON</button><button class="pbtn" id="importBackup">导入备份 JSON</button></div><div class="pl-shelves" id="plShelves"></div><div class="store-foot pl-foot"><span class="stamp-pick">AL PICK</span><span>右键唱片加入歌单 · 点击歌单牌打开</span><span class="sig-small">—— AL</span></div>`;
  const shelves = $("plShelves");
  shelves.append(playlistShelf("hot", "本周热歌", smartTracks("hot"), "smart", 0));
  shelves.append(playlistShelf("liked", "我喜欢的音乐", smartTracks("liked"), "smart", 1));
  shelves.append(playlistShelf("recent", "最近播放", smartTracks("recent"), "smart", 2));
  state.playlists.forEach((pl, i) => shelves.append(playlistShelf(pl.id, pl.name, smartTracks(pl.id), "user", i + 3)));
  shelves.append(newPlaylistShelf());
}
function createPlaylist(name, pendingCat) {
  name = (name || "").trim();
  if (!name) return;
  if (pendingCat) rememberRecord(recByCat(pendingCat));
  const pl = { id: "pl-" + Date.now() + "-" + Math.floor(Math.random() * 999), name, cats: pendingCat ? [pendingCat] : [] };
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
function playAll(tracks) {
  if (!tracks.length) { toast("歌单是空的"); return; }
  state.queue = tracks.slice(1).map(r => r.cat);
  save(); renderQueue();
  playRecord(tracks[0]);
}

/* ---------- backup (phone-compatible shape) ---------- */
function recToMusicItem(rec) {
  const m = metaOf(rec);
  return { id: rec.songId || rec.cat, platform: rec.platform || "alrecords", artist: m.artist, title: rec.title, duration: rec.dur, album: m.album, artwork: rec.cover, url: "" };
}
function makeBackupSheet(id, title, cats) {
  const items = cats.map(recByCat).filter(Boolean);
  return { id, title, platform: "local", artist: "AL Records", coverImg: items[0] ? items[0].cover : "", artwork: items[0] ? items[0].cover : "", worksNum: items.length, musicList: items.map(recToMusicItem) };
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
  a.download = "ALmusic-backup-" + new Date().toISOString().slice(0, 10) + ".json";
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
async function apiFetch(path, opts) {
  const res = await fetch(API + path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
  return data;
}
async function apiFetchTimeout(path, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms || 10000);
  try {
    const res = await fetch(API + path, { signal: ctrl.signal, cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
    return data;
  } finally {
    clearTimeout(timer);
  }
}
async function checkServer() {
  try {
    const res = await fetch(API + "/api/health", { cache: "no-store" });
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
    dur: Number(item.duration) || 0,
    cover: item.artwork || ""
  };
}
function saveShelfCache(name) {
  try {
    localStorage.setItem(SHELF_KEY, JSON.stringify({
      name: name || "热歌榜",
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
async function fetchChartWithRetry() {
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await apiFetchTimeout("/api/netease/playlist?id=3778678", 12000);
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
  if (meta) meta.textContent = "正在载入热歌榜…";
  try {
    const d = await fetchChartWithRetry();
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
    const mapped = items.map((item, i) => {
      const r = trackFromNetease(item);
      r.catalog = "HOT-" + String(i + 1).padStart(2, "0");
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
    migrateShelfState();
    saveShelfCache(d.name || "热歌榜");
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
    if (meta) meta.textContent = "热歌榜 · 18 张 · 悬停翻看 · 右键更多";
    const foot = $("shelfFootNote");
    if (foot) foot.textContent = "本周热歌榜 · 真实音源 · 点击即播";
    if (!shelfCache) toast("热歌榜已更新 · " + (d.name || "热歌榜"));
    return true;
  } catch (e) {
    const hasCache = !!(shelfCache && shelfCache.records && shelfCache.records.length >= 18);
    if (meta) meta.textContent = hasCache ? "热歌榜 · 离线缓存 · 音源未连接" : "离线陈列 · 18 张 · 音源未连接";
    const foot = $("shelfFootNote");
    if (foot) foot.textContent = hasCache ? "已载入上次的热歌榜缓存" : "音源服务未连接，当前为离线陈列";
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
  $("neMask").classList.add("open");
  $("neQrWrap").hidden = true;
  $("neQr").hidden = true;
  $("neQr").removeAttribute("src");
  $("neQrLoading").hidden = false;
  $("neLoginBtn").disabled = false;
  $("neLoginBtn").textContent = "生成登录二维码";
  try {
    const me = await apiFetch("/api/netease/me");
    if (me.account) { renderNeAccount(me.account); await loadNePlaylists(); }
    else { neShow(false); $("neQrWrap").hidden = true; }
  } catch (e) {
    neShow(false);
    $("neHint").textContent = "音源服务未启动，请先运行 desktop/server（npm start）。";
  }
}
async function startNeQr() {
  const wrap = $("neQrWrap"), img = $("neQr"), loading = $("neQrLoading"), status = $("neQrStatus"), btn = $("neLoginBtn");
  wrap.hidden = false;
  img.hidden = true;
  img.removeAttribute("src");
  loading.hidden = false;
  status.textContent = "正在生成二维码…";
  btn.disabled = true;
  clearInterval(neQrTimer);
  neQrTimer = null;
  try {
    const d = await apiFetch("/api/netease/qr/new");
    if (!d.qr) throw new Error("二维码为空");
    img.src = d.qr;
    img.hidden = false;
    loading.hidden = true;
    status.textContent = "请用网易云音乐 App 扫码";
    btn.textContent = "刷新二维码";
    let pollErrors = 0;
    neQrTimer = setInterval(async () => {
      try {
        const r = await apiFetch("/api/netease/qr/poll?key=" + encodeURIComponent(d.key));
        pollErrors = 0;
        if (r.code === 803) {
          clearInterval(neQrTimer); neQrTimer = null;
          let acc = r.account;
          if (!acc || !acc.uid) {
            try { const me = await apiFetch("/api/netease/me"); if (me.account) acc = me.account; } catch (e) {}
          }
          if (!acc) acc = { nickname: "网易云用户", uid: "" };
          $("neQrStatus").textContent = "登录成功";
          renderNeAccount(acc);
          await loadNePlaylists();
          toast("登录成功 · " + (acc.nickname || "网易云用户"));
        } else if (r.code === 800) {
          clearInterval(neQrTimer); neQrTimer = null;
          $("neQrStatus").textContent = "二维码已过期，请重新生成";
        } else if (r.code === 802) {
          $("neQrStatus").textContent = "已扫码，请在手机上确认";
        } else if (r.code === 801) {
          $("neQrStatus").textContent = "等待扫码…";
        }
      } catch (e) {
        pollErrors++;
        if (pollErrors >= 3) $("neQrStatus").textContent = "状态查询失败，正在重试…";
      }
    }, 2000);
  } catch (e) {
    loading.hidden = true;
    img.hidden = true;
    status.textContent = "二维码生成失败：" + e.message;
    $("neHint").textContent = "二维码生成失败：" + e.message;
  } finally {
    btn.disabled = false;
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

/* ---------- settings ---------- */
function renderSettings() {
  const root = $("settingsRoot");
  const qs = [["auto", "自动"], ["master", "母带"], ["super", "无损"], ["high", "320K"], ["standard", "128K"]];
  const windowGroup = tauriCore() ? `
    <div class="set-group"><h3>窗口</h3><p>关闭窗口默认隐藏到系统托盘；迷你播放器会缩成 420 × 148 的小窗并置顶。</p>
      <div class="cache-row"><span>窗口置顶</span><b id="topState">检测中…</b><button class="pbtn" id="setTop">切换</button></div>
      <div class="cache-row"><span>迷你播放器</span><b>420 × 148 · 置顶</b><button class="pbtn" id="setMiniMode">打开</button></div>
      <div class="cache-row"><span>关闭窗口</span><b>隐藏到系统托盘</b></div>
    </div>` : "";
  root.innerHTML = `
    <div class="shelf-head"><h2>SETTINGS</h2><span>v1.1 · 本地优先</span></div>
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
    <div class="set-group"><h3>播放</h3>
      <div class="cache-row"><span>唱速</span><b>${state.speed} RPM</b></div>
      <div class="cache-row"><span>悬浮歌词</span><b>${state.floatLyrics ? "开启" : "关闭"}</b><button class="pbtn" id="setFloat">${state.floatLyrics ? "关闭" : "开启"}</button></div>
    </div>
    ${windowGroup}
    <div class="set-about">AL Records Desktop · 2026-12-03</div>`;
  root.querySelectorAll(".qopt[data-q]").forEach(b => b.addEventListener("click", () => {
    state.quality = b.dataset.q;
    save();
    renderSettings();
    toast("音质偏好：" + b.textContent);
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
    try { await apiFetch("/api/cache/clear"); updateCacheStats(); toast("音频缓存已清理"); }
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
  refreshWindowSettings();
  updateCacheStats();
  loadServerState();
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
let remoteQuery = "";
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
function searchSection(title, sub, records, remote, offset) {
  const sec = document.createElement("section");
  sec.className = "search-section";
  const head = document.createElement("div");
  head.className = "search-sec-head";
  head.innerHTML = `<span>${title}</span><b>${records.length}</b><em>${sub}</em>`;
  const grid = document.createElement("div");
  grid.className = "search-grid";
  records.forEach((r, i) => grid.append(searchSleeve(r, { remote, index: offset + i })));
  sec.append(head, grid);
  return sec;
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
  const remoteCats = new Set(remote.map(r => r.cat));
  const localOnly = local.filter(r => !remoteCats.has(r.cat));
  const stateNow = remoteActive ? remoteState : "idle";
  if (meta) {
    if (!q) meta.textContent = `在架 ${local.length} 张 · 输入关键词也可以搜网易云`;
    else if (stateNow === "loading") meta.textContent = `本地 ${localOnly.length} · 正在搜索网易云…`;
    else if (stateNow === "error") meta.textContent = `本地 ${localOnly.length} · 网易云不可用`;
    else if (stateNow === "done") meta.textContent = `本地 ${localOnly.length} · 网易云 ${remote.length}`;
    else meta.textContent = `本地 ${localOnly.length}`;
  }
  if (!q) {
    const sug = document.createElement("div");
    sug.className = "search-suggest";
    sug.innerHTML = `<span>试试</span>${SEARCH_SUGGESTIONS.map(s => `<button type="button" data-suggest="${s}">${s}</button>`).join("")}`;
    list.append(sug);
    if (local.length) list.append(searchSection("在架唱片", "本周货架 · 点击封面播放", local, false, 0));
    return;
  }
  if (localOnly.length) list.append(searchSection("货架上的唱片", "本地即时匹配", localOnly, false, 0));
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
  } else if (remote.length) {
    list.append(searchSection("仓库调货", "网易云 · 远程搜索", remote, true, localOnly.length));
  }
  if (!localOnly.length && !remote.length && stateNow !== "loading") {
    const empty = document.createElement("div");
    empty.className = "search-empty";
    empty.innerHTML = `没有找到「${escHtml(raw)}」相关的唱片。<div class="search-suggest">${SEARCH_SUGGESTIONS.map(s => `<button type="button" data-suggest="${s}">${s}</button>`).join("")}</div>`;
    list.append(empty);
  }
  markPlayingRows();
}
async function runRemoteSearch(rawQuery) {
  const q = (rawQuery || "").trim();
  const seq = ++searchSeq;
  if (!q) {
    remoteResults = [];
    remoteQuery = "";
    remoteState = "idle";
    renderSearch();
    return;
  }
  remoteQuery = q;
  remoteResults = [];
  remoteState = "loading";
  renderSearch();
  try {
    const d = await apiFetchTimeout("/api/search?q=" + encodeURIComponent(q), 8000);
    if (seq !== searchSeq) return;
    const seen = new Set();
    const mapped = [];
    for (const item of d.items || []) {
      if (!item || !item.id || !item.title) continue;
      const r = trackFromNetease(item);
      if (seen.has(r.cat)) continue;
      seen.add(r.cat);
      r.catalog = "WY-" + String(item.id).slice(-4).toUpperCase();
      if (!r.cover) r.cover = fallbackCover(mapped.length);
      REMOTE_INDEX[r.cat] = r;
      mapped.push(r);
      if (mapped.length >= 30) break;
    }
    remoteResults = mapped;
    remoteState = "done";
  } catch (e) {
    if (seq !== searchSeq) return;
    remoteResults = [];
    remoteState = "error";
  }
  renderSearch();
}

/* ---------- artist / album detail ---------- */
let detailTracks = [];
function openDetail(type, name) {
  detailTracks = searchPool().filter(r => type === "artist" ? metaOf(r).artist === name : metaOf(r).album === name);
  $("dsKicker").textContent = type === "artist" ? "ARTIST" : "ALBUM";
  $("dsTitle").textContent = name;
  $("dsCount").textContent = detailTracks.length + " 张";
  const list = $("dsList");
  list.innerHTML = "";
  if (!detailTracks.length) list.innerHTML = '<div class="empty">没有找到相关内容。</div>';
  else detailTracks.forEach((r, i) => list.append(makeRow(r, { index: i + 1 })));
  $("detailSheet").classList.add("open");
  markPlayingRows();
}

/* ---------- rows ---------- */
function makeRow(rec, opts) {
  opts = opts || {};
  const el = document.createElement("div");
  el.className = "trow";
  el.dataset.cat = rec.cat;
  const liked = isFav(rec.cat);
  el.innerHTML = `<span class="trow-idx">${String(opts.index || 0).padStart(2, "0")}</span><img src="${escHtml(rec.cover || fallbackCover(0))}" alt="" data-act="album" title="查看专辑"><div class="trow-main"><b></b><em></em></div><span class="trow-artist" data-act="album" title="查看专辑"></span><span class="trow-dur">${fmt(rec.dur)}</span><div class="trow-actions"><button data-act="play" title="播放">▶</button><button data-act="next" title="下一首播放">次</button><button data-act="queue" title="加入队列">＋</button><button data-act="like" title="喜欢" class="${liked ? "liked" : ""}">♥</button><button data-act="more" title="更多">⋯</button>${opts.removeFrom ? '<button data-act="remove" title="移出歌单">×</button>' : ""}</div>`;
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
      else if (act === "artist") openDetail("artist", metaOf(rec).artist);
      else if (act === "album") openDetail("album", metaOf(rec).album);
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
function openCtx(rec, x, y) {
  const menu = $("ctxMenu");
  menu.innerHTML = "";
  const add = (label, fn) => {
    const el = document.createElement("div");
    el.className = "ctx-item";
    el.textContent = label;
    el.onclick = () => { menu.classList.remove("open"); fn(); };
    menu.append(el);
  };
  const sep = () => { const d = document.createElement("div"); d.className = "ctx-sep"; menu.append(d); };
  const label = t => { const d = document.createElement("div"); d.className = "ctx-label"; d.textContent = t; menu.append(d); };
  add("播放", () => playRecord(rec));
  add("下一首播放", () => queueAdd(rec, true));
  add("加入队列", () => queueAdd(rec, false));
  sep();
  add("查看歌手 · " + metaOf(rec).artist, () => openDetail("artist", metaOf(rec).artist));
  add("查看专辑 · " + metaOf(rec).album, () => openDetail("album", metaOf(rec).album));
  sep();
  add(isFav(rec.cat) ? "取消喜欢" : "喜欢", () => toggleFavorite(rec));
  sep();
  label("加入歌单");
  state.playlists.forEach(pl => add(pl.name, () => addToPlaylist(pl.id, rec.cat)));
  add("＋ 新建歌单并加入…", () => openPlaylistModal("新建歌单", "", v => createPlaylist(v, rec.cat)));
  menu.classList.add("open");
  menu.style.left = Math.min(x, window.innerWidth - 210) + "px";
  menu.style.top = Math.max(8, Math.min(y, window.innerHeight - menu.offsetHeight - 10)) + "px";
}
document.addEventListener("click", e => { if (!$("ctxMenu").contains(e.target)) $("ctxMenu").classList.remove("open"); });

/* ---------- modal ---------- */
function openPlaylistModal(title, value, cb) {
  $("modalTitle").textContent = title;
  $("modalInput").value = value || "";
  $("modalMask").classList.add("open");
  modalCallback = cb;
  setTimeout(() => $("modalInput").focus(), 50);
}
function closeModal() { $("modalMask").classList.remove("open"); modalCallback = null; }
$("modalOk").addEventListener("click", () => { const v = $("modalInput").value; const cb = modalCallback; closeModal(); if (cb) cb(v); });
$("modalCancel").addEventListener("click", closeModal);
$("modalMask").addEventListener("click", e => { if (e.target === $("modalMask")) closeModal(); });
$("modalInput").addEventListener("keydown", e => { if (e.key === "Enter") $("modalOk").click(); });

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
  box.innerHTML = col("本周 A 面", picks.slice(0, half)) + col("本周 B 面", picks.slice(half));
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
  g.innerHTML = `<img src="${cover}" alt="">`;
  g.style.left = (rect.left + rect.width / 2 - 75) + "px";
  g.style.top = (rect.top + rect.height / 2 - 75) + "px";
  document.body.append(g);
  return g;
}
function spawnDiscGhost(rect, r) {
  const g = document.createElement("div");
  g.className = "flying-disc";
  g.innerHTML = `<span>${r.cat}</span>`;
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
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.classList.remove("dragging");
      deck.classList.remove("drop-active");
      queueZone.classList.remove("queue-active");
      if (!dragging) { if (onPlay) onPlay(r); else playRecord(r); return; }
      if (over(deck, ev)) { flyGhostToDeck(ghost, r, onPlay); }
      else if (over(queueZone, ev)) { ghost.remove(); if (kind === "disc") toast("这张已在待播箱里"); else queueAdd(r, false); }
      else { ghost.style.opacity = "0"; setTimeout(() => ghost.remove(), 250); }
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  });
}

/* ---------- views / tabs ---------- */
function setView(name) {
  state.view = name;
  save();
  $("queuePanel").classList.remove("open");
  document.querySelectorAll(".tab").forEach(t => {
    const on = t.dataset.view === name;
    t.classList.toggle("on", on);
    t.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.classList.contains("view-" + name)));
  if (name === "search") renderSearch();
  else if (name === "playlists") renderPlaylists();
  else if (name === "liked") renderLiked();
  else if (name === "recent") renderRecent();
  else if (name === "settings") renderSettings();
  if (name === "shelf" || name === "crate") markPlayingRows();
}
document.querySelectorAll(".tab").forEach((tab, i, tabs) => {
  tab.setAttribute("role", "tab");
  tab.tabIndex = 0;
  tab.setAttribute("aria-selected", tab.classList.contains("on") ? "true" : "false");
  tab.addEventListener("click", () => setView(tab.dataset.view));
  tab.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setView(tab.dataset.view);
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const dir = e.key === "ArrowRight" ? 1 : -1;
      tabs[(i + dir + tabs.length) % tabs.length].focus();
    }
  });
});
const queueChipEl = document.querySelector(".queue-chip");
queueChipEl.addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleQueue(); }
});

/* ---------- queue entry points (crate is the primary view) ---------- */
function openQueueList() {
  $("queuePanel").classList.add("open");
}
function toggleQueue() {
  if (state.view !== "crate") {
    $("queuePanel").classList.remove("open");
    setView("crate");
  } else {
    $("queuePanel").classList.toggle("open");
  }
}

/* ---------- immersive ---------- */
function openImmersive() { document.body.classList.add("immersive-open"); $("immersive").classList.add("open"); }
function closeImmersive() { document.body.classList.remove("immersive-open"); $("immersive").classList.remove("open"); }
$("immOpen").addEventListener("click", openImmersive);
$("immClose").addEventListener("click", closeImmersive);
$("dsClose").addEventListener("click", () => $("detailSheet").classList.remove("open"));
$("dsPlay").addEventListener("click", () => playAll(detailTracks));
platter.addEventListener("click", openImmersive);
$("immersive").addEventListener("click", e => { if (e.target === $("immersive")) closeImmersive(); });

/* ---------- floating lyrics / mini player ---------- */
let lyricLines = [];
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
async function loadLyrics(rec) {
  lyricTrack = rec.cat;
  lyricLines = [];
  lastLyricIndex = -2;
  lyricStatus = rec.songId ? "loading" : "none";
  renderLyrics();
  renderLyricsPanel(true);
  if (!rec.songId) return;
  try {
    const d = await apiFetchTimeout("/api/lyric?id=" + encodeURIComponent(rec.songId), 12000);
    if (lyricTrack !== rec.cat) return;
    lyricLines = parseLrc(d.lrc || "");
    lyricStatus = lyricLines.length ? "ready" : "none";
  } catch (e) {
    if (lyricTrack !== rec.cat) return;
    lyricStatus = "error";
  }
  lastLyricIndex = -2;
  renderLyrics();
  renderLyricsPanel(true);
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
    p.textContent = line.text;
    p.classList.toggle("on", index === idx);
    fl.append(p);
  });
  imm.innerHTML = "";
  rows.forEach(({ line, index }) => {
    const p = document.createElement("p");
    p.textContent = line.text;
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
  const key = lyricTrack + "|" + lyricStatus + "|" + lyricLines.length + "|" + (lyricLines[0] ? lyricLines[0].text : "");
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
    p.textContent = line.text;
    p.setAttribute("aria-label", line.text + "，点击跳转");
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
$("trNext").addEventListener("click", nextTrack);
$("trPrev").addEventListener("click", prevTrack);
$("immPlay").addEventListener("click", () => togglePlay());
$("immNext").addEventListener("click", nextTrack);
$("immPrev").addEventListener("click", prevTrack);
$("favBtn").addEventListener("click", () => toggleFavorite(currentRecord()));
$("queueBtn").addEventListener("click", toggleQueue);
document.querySelector(".queue-chip").addEventListener("click", toggleQueue);
$("crateListBtn").addEventListener("click", openQueueList);
$("qpClose").addEventListener("click", () => $("queuePanel").classList.remove("open"));
$("qpClear").addEventListener("click", () => { state.queue = []; save(); renderQueue(); });
$("shuffleBtn").addEventListener("click", () => { state.shuffle = !state.shuffle; $("shuffleBtn").classList.toggle("on", state.shuffle); save(); });
$("repeatBtn").addEventListener("click", () => { state.repeat = !state.repeat; $("repeatBtn").classList.toggle("on", state.repeat); save(); });
$("volume").addEventListener("input", () => { state.volume = Number($("volume").value); $("volVal").textContent = state.volume; audio.volume = state.volume / 100; save(); });
$("flipBtn").addEventListener("click", () => paperLabel.classList.add("flipped"));
$("flipBack").addEventListener("click", () => paperLabel.classList.remove("flipped"));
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
$("searchInput").addEventListener("input", () => {
  renderSearch();
  clearTimeout(searchTimer);
  const q = $("searchInput").value.trim();
  if (!q) { searchSeq++; remoteResults = []; remoteQuery = ""; remoteState = "idle"; renderSearch(); return; }
  searchTimer = setTimeout(() => runRemoteSearch(q), 300);
});
$("searchInput").addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  clearTimeout(searchTimer);
  runRemoteSearch($("searchInput").value.trim());
});
$("searchClear").addEventListener("click", () => {
  $("searchInput").value = "";
  clearTimeout(searchTimer);
  searchSeq++;
  remoteResults = [];
  remoteQuery = "";
  remoteState = "idle";
  renderSearch();
  $("searchInput").focus();
});
$("searchResults").addEventListener("click", e => {
  const chip = e.target.closest("[data-suggest]");
  if (!chip) return;
  const q = chip.dataset.suggest;
  $("searchInput").value = q;
  clearTimeout(searchTimer);
  runRemoteSearch(q);
});
$("floatLyricsBtn").addEventListener("click", () => setLyricsOpen(!lyricsPanelOpen()));
$("lyricsClose").addEventListener("click", () => setLyricsOpen(false));
$("lyricsFloat").addEventListener("click", () => setFloatLyrics(!state.floatLyrics));
$("lyricsPlay").addEventListener("click", togglePlay);
$("lyricsPrev").addEventListener("click", prevTrack);
$("lyricsNext").addEventListener("click", nextTrack);
$("flClose").addEventListener("click", () => setFloatLyrics(false));
$("flMinus").addEventListener("click", () => changeLyricSize(-2));
$("flPlus").addEventListener("click", () => changeLyricSize(2));
$("miniToggle").addEventListener("click", () => setMini(true));
$("miniExpand").addEventListener("click", () => setMini(false));
$("miniClose").addEventListener("click", () => {
  const core = tauriCore();
  if (core) core.invoke("window_close").catch(() => {});
  else setMini(false);
});
$("miniPlay").addEventListener("click", () => togglePlay());
$("miniPrev").addEventListener("click", prevTrack);
$("miniNext").addEventListener("click", nextTrack);
$("miniQueue").addEventListener("click", toggleQueue);
$("miniLike").addEventListener("click", () => toggleFavorite(currentRecord()));
$("miniCover").addEventListener("click", openImmersive);
$("helpBtn").addEventListener("click", () => $("helpMask").classList.add("open"));
$("helpClose").addEventListener("click", () => $("helpMask").classList.remove("open"));
$("helpMask").addEventListener("click", e => { if (e.target === $("helpMask")) $("helpMask").classList.remove("open"); });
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
  clearInterval(neQrTimer); neQrTimer = null;
  $("neMask").classList.remove("open");
});
$("neMask").addEventListener("click", e => {
  if (e.target !== $("neMask")) return;
  clearInterval(neQrTimer); neQrTimer = null;
  $("neMask").classList.remove("open");
});
$("neLoginBtn").addEventListener("click", startNeQr);
$("neLogout").addEventListener("click", async () => {
  try { await apiFetch("/api/netease/logout"); } catch (e) {}
  neShow(false);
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

/* ---------- keyboard ---------- */
document.addEventListener("keydown", e => {
  const typing = e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA");
  if (e.key === "Escape") {
    clearInterval(neQrTimer); neQrTimer = null;
    $("queuePanel").classList.remove("open");
    $("ctxMenu").classList.remove("open");
    $("modalMask").classList.remove("open");
    $("detailSheet").classList.remove("open");
    $("helpMask").classList.remove("open");
    $("neMask").classList.remove("open");
    if (lyricsPanelOpen()) setLyricsOpen(false);
    closeImmersive();
    return;
  }
  if (typing) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === "Space") { e.preventDefault(); togglePlay(); }
  else if (e.code === "ArrowRight") nextTrack();
  else if (e.code === "ArrowLeft") prevTrack();
  else if (e.key.toLowerCase() === "l") toggleFavorite(currentRecord());
  else if (e.key.toLowerCase() === "q") toggleQueue();
  else if (e.key.toLowerCase() === "m") setMini(!state.mini);
  else if (e.key.toLowerCase() === "y") setFloatLyrics(!state.floatLyrics);
  else if (e.key === "?") $("helpMask").classList.toggle("open");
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
  if (shelfCache && RECORDS.length >= 18) {
    $("shelfMeta").textContent = "热歌榜 · 18 张 · 悬停翻看 · 右键更多";
    $("shelfFootNote").textContent = "本周热歌榜 · 真实音源 · 点击即播";
  }
  if (state.mini) setMini(true, { silent: true });
  $("floatLyrics").classList.toggle("open", !!state.floatLyrics);
  $("lyricsFloat").classList.toggle("on", !!state.floatLyrics);
  $("lyricsFloat").setAttribute("aria-pressed", state.floatLyrics ? "true" : "false");
  applyLyricSize();
  $("volume").value = state.volume;
  $("volVal").textContent = state.volume;
  $("shuffleBtn").classList.toggle("on", state.shuffle);
  $("repeatBtn").classList.toggle("on", state.repeat);
  updateNowPlaying(currentRecord());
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
    setAction("nexttrack", nextTrack);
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
  $("winClose").addEventListener("click", () => invoke("window_close").catch(() => {}));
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