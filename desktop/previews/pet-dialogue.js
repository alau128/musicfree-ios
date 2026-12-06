/* AL Music desktop pet — dialogue scheduler (template first, model-agnostic).
 *
 * Scope agreed with the owner:
 *   A  track-change comments
 *   B  time-of-day greetings / welcome back
 *   D  loop / skip / like reactions
 *   C  idle chatter is intentionally NOT implemented.
 *
 * The page supplies:
 *   speak(text, ms, meta)  puts a line in the pet bubble
 *   getState()             latest pet-state snapshot (title/artist/album/...)
 *
 * Persistence lives in localStorage. No Live2D parameter ID appears here.
 */
(function (root) {
  'use strict';

  const MINUTE = 60000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;

  /* ---------- line banks (short, deadpan record-shop owner) ---------- */
  const GREET = {
    morning: [
      '早，老板。今天的唱片已经摆好了。',
      '早。先放一张，醒醒耳朵？',
      '早上好。唱机预热好了。'
    ],
    noon: [
      '中午了。来点轻的，别吃太快。',
      '老板，午休时间归唱片管。',
      '这个点，放张不吵的。'
    ],
    afternoon: [
      '下午好。阳光正好，适合翻 B 面。',
      '这个点适合慢一点的。',
      '老板，下午的唱片我挑好了。'
    ],
    evening: [
      '晚上好。今天最后一张，想听什么？',
      '天黑了，灯和唱机都开着。',
      '晚上了，放点暖的？'
    ],
    night: [
      '这个点还醒着？我陪你听一会儿。',
      '老板，深夜档要小点声。',
      '夜里的唱片，转得慢一点。'
    ],
    return: [
      '回来了？水还没凉。',
      '刚还在想你会不会来。',
      '忙完了？唱针还等着呢。'
    ]
  };

  const TRACK = {
    first: [
      '第一张，《{title}》。今天从这首开始。',
      '开场是《{title}》，不错。',
      '《{title}》——今天的第一张。'
    ],
    auto: [
      '这张放完了，换《{title}》。',
      '下一张，《{title}》。',
      '唱针自己走到了《{title}》。'
    ],
    pick: [
      '《{title}》，好眼光。',
      '行，就听《{title}》。',
      '《{title}》——这张我熟。',
      '好，唱针落下了。'
    ],
    sameArtist: [
      '又是 {artist}，老板今天很专一。',
      '{artist} 连播？我不拦着。',
      '还是 {artist}。行，听你的。'
    ],
    album: [
      '《{album}》里的《{title}》。',
      '这张专辑的味儿对了。',
      '翻到《{album}》这一面了。'
    ],
    memory: [
      '这个月第 {count} 次听 {artist} 了。',
      '{artist} 又来了。老板这个月很念旧。',
      '又是 {artist}，货架都快被你翻包浆了。'
    ]
  };

  const LYRIC = [
    '《{title}》里那句「{line}」，今天听着正好。',
    '「{line}」——这张的词写得不错。',
    '听到「{line}」，唱针都慢半拍。',
    '「{line}」。老板，这句你听进去了吗？',
    '这张的词有味道：「{line}」。'
  ];

  const SKIP = {
    next: [
      '不合胃口？换一张。',
      '行，跳过这首。',
      '这首先放回架上。',
      '下一张，看看合不合意。'
    ],
    prev: [
      '回到《{title}》？',
      '上一张就上一张。',
      '还是这首对味？'
    ]
  };

  const REPEAT = {
    on: ['单曲循环？老板今天很专一。', '这首值得再转一圈。', '好，就让它一直转。'],
    off: ['舍得放下了？', '循环关了，继续往下走。', '行，不绕圈了。'],
    loop: ['再转一圈。', '还是这首。', '唱针舍不得走。']
  };

  const SHUFFLE = {
    on: ['随机？那今天听天由命。', '好，唱针自己挑。', '打乱了，看看能撞见什么。'],
    off: ['按顺序来，踏实。', '不随机了，一张张听。']
  };

  const LIKE = {
    on: ['记下了，《{title}》。', '这张进你的喜欢箱了。', '品味不错，老板。'],
    off: ['哦，又不喜欢了。', '行，拿出来。', '善变也是品味的一部分。']
  };

  const COOLDOWN = { track: 45 * 1000, skip: 8 * 1000, like: 6 * 1000, repeat: 10 * 1000, shuffle: 12 * 1000 };
  const PRIORITY = { greet: 3, skip: 2, like: 2, repeat: 2, shuffle: 2, track: 1 };

  const pad = n => (n < 10 ? '0' + n : '' + n);
  const dayKey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

  function period(h) {
    if (h >= 5 && h < 11) return 'morning';
    if (h >= 11 && h < 14) return 'noon';
    if (h >= 14 && h < 18) return 'afternoon';
    if (h >= 18 && h < 23) return 'evening';
    return 'night';
  }

  function fill(text, vars) {
    return String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k]) || '');
  }

  function create(opts) {
    opts = opts || {};
    const speak = opts.speak || function () {};
    const getState = opts.getState || function () { return {}; };
    const storageKey = opts.storageKey || 'al-pet-dialogue';
    const nowFn = opts.now || function () { return Date.now(); };
    const random = opts.random || Math.random;

    let mem = loadMem();
    let busyUntil = 0;
    let lastSpokeAt = 0;
    let lastTrackAt = 0;
    let lastKey = '';
    let lyricLine = '';
    let pendingTrack = null;
    let greeted = false;
    let lastState = {};

    function loadMem() {
      try {
        const raw = JSON.parse(localStorage.getItem(storageKey) || 'null');
        if (raw && typeof raw === 'object') {
          const cutoff = nowFn() - 30 * DAY;
          return {
            recent: Array.isArray(raw.recent) ? raw.recent.slice(-14) : [],
            lastGreetDay: raw.lastGreetDay || '',
            lastSeen: Number(raw.lastSeen) || 0,
            lastArtist: raw.lastArtist || '',
            lastTrackSay: Number(raw.lastTrackSay) || 0,
            lastSkipSay: Number(raw.lastSkipSay) || 0,
            lastLikeSay: Number(raw.lastLikeSay) || 0,
            lastRepeatSay: Number(raw.lastRepeatSay) || 0,
            lastShuffleSay: Number(raw.lastShuffleSay) || 0,
            lastMemorySay: Number(raw.lastMemorySay) || 0,
            everTrack: !!raw.everTrack,
            history: (Array.isArray(raw.history) ? raw.history : [])
              .filter(x => x && Number(x.t) >= cutoff)
              .slice(-900),
            counts: raw.counts && typeof raw.counts === 'object' ? raw.counts : { day: '', n: 0 }
          };
        }
      } catch (e) {}
      return {
        recent: [], lastGreetDay: '', lastSeen: 0, lastArtist: '',
        lastTrackSay: 0, lastSkipSay: 0, lastLikeSay: 0, lastRepeatSay: 0, lastShuffleSay: 0,
        lastMemorySay: 0, everTrack: false, history: [], counts: { day: '', n: 0 }
      };
    }

    function saveMem() {
      try {
        mem.lastSeen = nowFn();
        localStorage.setItem(storageKey, JSON.stringify(mem));
      } catch (e) {}
    }

    function countToday() {
      const d = dayKey(new Date(nowFn()));
      if (!mem.counts || mem.counts.day !== d) mem.counts = { day: d, n: 0 };
      return mem.counts.n;
    }

    function choose(pool, prefix, vars) {
      if (!pool || !pool.length) return '';
      const items = pool.map((text, i) => ({ id: prefix + ':' + i, text: text }));
      const recent = {};
      (mem.recent || []).forEach(id => { recent[id] = 1; });
      let avail = items.filter(it => !recent[it.id]);
      if (!avail.length) avail = items;
      const item = avail[Math.floor(random() * avail.length)] || items[0];
      mem.recent = (mem.recent || []).concat(item.id).slice(-14);
      return fill(item.text, vars);
    }

    function canSpeak(kind, priority) {
      const t = nowFn();
      if (priority < PRIORITY.greet && t < busyUntil) return false;
      if (priority < PRIORITY.greet && t - lastSpokeAt < 6000) return false;
      if (kind === 'track' && t - mem.lastTrackSay < COOLDOWN.track) return false;
      if (kind === 'skip' && t - mem.lastSkipSay < COOLDOWN.skip) return false;
      if (kind === 'like' && t - mem.lastLikeSay < COOLDOWN.like) return false;
      if (kind === 'repeat' && t - mem.lastRepeatSay < COOLDOWN.repeat) return false;
      if (kind === 'shuffle' && t - mem.lastShuffleSay < COOLDOWN.shuffle) return false;
      if (kind === 'greet' && greeted) return false;
      if (countToday() >= 80) return false;
      return true;
    }

    function say(kind, text, ms) {
      if (!text) return false;
      const duration = ms || Math.max(2200, Math.min(6500, 1600 + text.length * 85));
      speak(text, duration, { kind: kind });
      busyUntil = nowFn() + duration + 700;
      lastSpokeAt = nowFn();
      mem.counts.n = countToday() + 1;
      if (kind === 'greet') { mem.lastGreetDay = dayKey(new Date(nowFn())); greeted = true; }
      if (kind === 'track') mem.lastTrackSay = nowFn();
      if (kind === 'skip') mem.lastSkipSay = nowFn();
      if (kind === 'like') mem.lastLikeSay = nowFn();
      if (kind === 'repeat') mem.lastRepeatSay = nowFn();
      if (kind === 'shuffle') mem.lastShuffleSay = nowFn();
      saveMem();
      return true;
    }

    function enqueuePool(kind, pool, prefix, priority, vars) {
      if (!canSpeak(kind, priority)) return false;
      return say(kind, choose(pool, prefix, vars), 0);
    }

    function clearPending() {
      if (pendingTrack) { clearTimeout(pendingTrack); pendingTrack = null; }
    }

    function trackVars(ev) {
      const st = Object.assign({}, lastState, ev || {});
      return {
        title: st.title || '这首',
        artist: st.artist || '这位',
        album: st.album || ''
      };
    }

    function recordPlay(ev) {
      const t = nowFn();
      const cutoff = t - 30 * DAY;
      mem.history = (mem.history || []).filter(x => x && x.t >= cutoff);
      const last = mem.history[mem.history.length - 1];
      if (last && last.title === (ev.title || '') && last.artist === (ev.artist || '') && t - last.t < 3000) {
        return;
      }
      mem.history.push({
        t: t,
        title: ev.title || '',
        artist: ev.artist || '',
        album: ev.album || '',
        cat: ev.cat || ''
      });
      if (mem.history.length > 900) mem.history = mem.history.slice(-900);
    }

    function topOf(field) {
      const cutoff = nowFn() - 30 * DAY;
      const map = {};
      (mem.history || []).forEach(x => {
        if (x.t >= cutoff && x[field]) map[x[field]] = (map[x[field]] || 0) + 1;
      });
      return Object.keys(map)
        .map(name => ({ name: name, count: map[name] }))
        .sort((a, b) => b.count - a.count);
    }

    function summary() {
      const cutoff = nowFn() - 30 * DAY;
      const h = (mem.history || []).filter(x => x.t >= cutoff);
      return {
        days: 30,
        plays: h.length,
        likes: h.filter(x => x.liked).length,
        topArtists: topOf('artist').slice(0, 3),
        topAlbums: topOf('album').slice(0, 3),
        topCats: topOf('cat').slice(0, 3)
      };
    }

    function markLike(ev) {
      const h = mem.history || [];
      for (let i = h.length - 1; i >= 0; i--) {
        if (h[i].title === (ev.title || '') && (!ev.artist || h[i].artist === ev.artist)) {
          h[i].liked = ev.on !== false;
          break;
        }
      }
    }

    function clearMemory() {
      mem.history = [];
      mem.recent = [];
      mem.lastMemorySay = 0;
      saveMem();
    }

    function onTrack(ev) {
      ev = ev || {};
      const t = nowFn();
      lastTrackAt = t;
      const key = (ev.title || '') + '|' + (ev.artist || '');
      lastKey = key;
      lyricLine = String(ev.lyric || '').trim();
      recordPlay(ev);
      clearPending();
      const reason = ev.reason || 'pick';

      if (reason === 'next' || reason === 'prev') {
        mem.everTrack = true;
        saveMem();
        enqueuePool('skip', SKIP[reason], 'skip:' + reason, PRIORITY.skip, trackVars(ev));
        return;
      }

      if (reason === 'repeat') {
        mem.everTrack = true;
        if (t - mem.lastRepeatSay > 12 * MINUTE) {
          say('repeat', choose(REPEAT.loop, 'repeat:loop', trackVars(ev)), 0);
        }
        return;
      }

      const hour = new Date(t).getHours();
      if (hour < 6 && reason !== 'pick') return;

      pendingTrack = setTimeout(function () {
        pendingTrack = null;
        if (lastKey !== key) return;
        const st = Object.assign({}, lastState, ev);
        const now = nowFn();
        const top = topOf('artist')[0];
        const line = String(ev.lyric || lyricLine || '').trim();
        let pool, prefix;
        if (!mem.everTrack) {
          pool = TRACK.first; prefix = 'track:first';
          mem.everTrack = true;
        } else if (line) {
          pool = LYRIC; prefix = 'track:lyric';
        } else if (reason !== 'auto' && st.artist && top && top.name === st.artist && top.count >= 4 && now - mem.lastMemorySay > 6 * HOUR) {
          pool = TRACK.memory; prefix = 'track:memory';
          mem.lastMemorySay = now;
        } else if (reason === 'auto') {
          pool = TRACK.auto; prefix = 'track:auto';
        } else if (st.artist && st.artist === mem.lastArtist) {
          pool = TRACK.sameArtist; prefix = 'track:sameArtist';
        } else if (st.album) {
          pool = TRACK.album; prefix = 'track:album';
        } else {
          pool = TRACK.pick; prefix = 'track:pick';
        }
        mem.lastArtist = st.artist || mem.lastArtist;
        saveMem();
        enqueuePool('track', pool, prefix, PRIORITY.track, Object.assign(trackVars(ev), { line: line }, top ? { count: top.count } : {}));
      }, 1400);
    }

    function onLyric(ev) {
      ev = ev || {};
      const key = (ev.title || '') + '|' + (ev.artist || '');
      if (key !== lastKey) return;
      const line = String(ev.line || '').trim();
      if (!line) return;
      lyricLine = line;
      lastState = Object.assign({}, lastState, { lyric: line });
    }

    function onLike(ev) {
      ev = ev || {};
      const on = ev.on !== false;
      markLike(ev);
      saveMem();
      enqueuePool('like', on ? LIKE.on : LIKE.off, on ? 'like:on' : 'like:off', PRIORITY.like, trackVars(ev));
    }

    function onRepeat(ev) {
      const on = !!(ev && ev.on);
      enqueuePool('repeat', on ? REPEAT.on : REPEAT.off, on ? 'repeat:on' : 'repeat:off', PRIORITY.repeat, trackVars(ev));
    }

    function onShuffle(ev) {
      const on = !!(ev && ev.on);
      enqueuePool('shuffle', on ? SHUFFLE.on : SHUFFLE.off, on ? 'shuffle:on' : 'shuffle:off', PRIORITY.shuffle, trackVars(ev));
    }

    function onEvent(ev) {
      if (!ev || !ev.type) return;
      if (ev.type === 'track') onTrack(ev);
      else if (ev.type === 'lyric') onLyric(ev);
      else if (ev.type === 'like') onLike(ev);
      else if (ev.type === 'repeat') onRepeat(ev);
      else if (ev.type === 'shuffle') onShuffle(ev);
    }

    function onState(s) {
      if (!s) return;
      lastState = s;
      const key = (s.title || '') + '|' + (s.artist || '');
      if (!key) return;
      if (key === lastKey && s.lyric) lyricLine = String(s.lyric).trim();
      if (key !== lastKey) {
        // Fallback for an older main window that only broadcasts pet-state.
        if (nowFn() - lastTrackAt > 2000) onTrack(Object.assign({}, s, { reason: 'pick' }));
        else lastKey = key;
      }
    }

    function greet(force) {
      const t = nowFn();
      const gap = mem.lastSeen ? t - mem.lastSeen : Infinity;
      const today = dayKey(new Date(t));
      if (!force) {
        if (gap < 2 * HOUR && mem.lastGreetDay === today) return false;
        if (t - lastTrackAt < 5000) return false; // a song just started; let the track line speak
      }
      const isReturn = gap > 3 * HOUR && mem.lastSeen > 0;
      const p = period(new Date(t).getHours());
      const pool = isReturn ? GREET.return : GREET[p];
      const prefix = isReturn ? 'greet:return' : 'greet:' + p;
      const ok = enqueuePool('greet', pool, prefix, PRIORITY.greet, {});
      if (ok) { mem.lastGreetDay = today; saveMem(); }
      return ok;
    }

    const tick = setInterval(saveMem, 60000);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('beforeunload', saveMem);
      window.addEventListener('pagehide', saveMem);
    }

    return {
      onEvent: onEvent,
      onState: onState,
      greet: greet,
      memorySummary: summary,
      clearMemory: clearMemory,
      stop: function () { clearInterval(tick); clearPending(); },
      debug: function () {
        return {
          mem: JSON.parse(JSON.stringify(mem)),
          summary: summary(),
          busyUntil: busyUntil,
          lastSpokeAt: lastSpokeAt,
          lastTrackAt: lastTrackAt,
          lastKey: lastKey
        };
      }
    };
  }

  const API = { create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.PetDialogue = API;
})(typeof window !== 'undefined' ? window : globalThis);