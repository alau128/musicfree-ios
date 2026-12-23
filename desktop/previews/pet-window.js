(() => {
  const MODEL = 'assets/live2d/small/model/small.model3.json';
  let W = window.innerWidth || 340, H = window.innerHeight || 470;
  const STAGE = document.getElementById('stage');
  const NOW_TITLE = document.getElementById('nowTitle');
  const NOW_ARTIST = document.getElementById('nowArtist');
  const SAY = document.getElementById('say');
  const q = new URLSearchParams(location.search);
  const DEMO = !(window.__TAURI__ && window.__TAURI__.core);
  const TAURI_EV = window.__TAURI__ && window.__TAURI__.event;
  const ta = window.__TAURI__ || {};
  const invoke = (cmd, args) => ta.core ? ta.core.invoke(cmd, args) : Promise.resolve();
  const emit = (name, payload) => TAURI_EV ? TAURI_EV.emit(name, payload) : Promise.resolve();

  let pet = null;
  let mind = null;
  let dialogue = null;
  let lastState = null;
  let lastLiked = false;
  let demoTrack = { title: '深海电台', artist: '鲸鱼娘 · 今日推荐', playing: q.get('state') === 'playing', liked: false };
  if (DEMO) {
    demoTrack.title = q.get('title') || '深海电台';
    demoTrack.artist = q.get('artist') || '鲸鱼娘 · 今日推荐';
  }
  let heard = false;

  function setBubble(title, artist) {
    NOW_TITLE.textContent = title || 'AL Music';
    NOW_ARTIST.textContent = artist || '';
  }

  function setPlaying(on) {
    const next = !!on;
    STAGE.classList.toggle('playing', next);
    if (mind) mind.setPlaying(next);
    if (!pet || pet.groove === next) return;
    pet.groove = next;
    if (next) {
      try { pet.model.internalModel.motionManager.stopAllMotions(); } catch (e) {}
    } else {
      try { pet.model.motion('Idle'); } catch (e) {}
    }
  }

  function setLiked(on, animate) {
    const heart = document.querySelector('.ctrl .heart');
    heart.classList.toggle('liked', !!on);
    heart.title = on ? '取消喜欢' : '喜欢';
    heart.setAttribute('aria-label', heart.title);
    if (on && animate && !lastLiked && pet) {
      if (mind) mind.interact('like');
      STAGE.classList.add('loved');
      try { pet.model.expression('love_eyes'); } catch (e) {}
      setTimeout(() => {
        STAGE.classList.remove('loved');
        try { pet.model.expression('reset_all'); } catch (e) {}
      }, 1600);
    }
    lastLiked = !!on;
  }

  function applyState(s) {
    if (!s) return;
    lastState = s;
    if (dialogue) dialogue.onState(s);
    const title = s.title || 'AL Music';
    const artist = [s.artist, s.album].filter(Boolean).join(' · ');
    setBubble(title, artist);
    setPlaying(!!s.playing);
    setLiked(!!s.liked, heard);
    heard = true;
  }

  async function boot() {
    const app = new PIXI.Application({
      width: W, height: H, backgroundAlpha: 0, antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true
    });
    app.view.style.position = 'absolute';
    app.view.style.inset = '0';
    app.view.style.zIndex = '3';
    document.getElementById('pet').appendChild(app.view);

    const model = await PIXI.live2d.Live2DModel.from(MODEL, { autoInteract: true, autoUpdate: true });
    app.stage.addChild(model);

    const bw = model.width, bh = model.height;
    model.anchor.set(0.5, 1);

    const core = model.internalModel.coreModel;
    const set = (id, v) => { try { core.setParameterValueById(id, v); } catch (e) {} };
    pet = { app, model, core, bw, bh, baseX: W / 2, baseY: H - 36, groove: false };
    window.__pet = pet;

    const layout = () => {
      W = window.innerWidth || W;
      H = window.innerHeight || H;
      if (!pet) return;
      pet.app.renderer.resize(W, H);
      const s = Math.min(W / pet.bw, H * 0.82 / pet.bh);
      pet.model.scale.set(s);
      pet.baseX = W / 2;
      pet.baseY = H - 36;
      if (!pet.groove) { pet.model.x = pet.baseX; pet.model.y = pet.baseY; }
    };
    layout();
    window.addEventListener('resize', layout);

    try { model.motion('Idle'); } catch (e) {}

    /* ---------- behaviour core (model-agnostic) -------------------------
       Only this adapter knows the placeholder model's parameter IDs. */
    const PARAM = {
      headX: 'ParamAngleX2', headY: 'ParamAngleY2', headZ: 'ParamAngleZ2',
      bodyX: 'ParamBodyAngleX', bodyRoll: 'ParamBodyAngleXX', bodyZ: 'ParamBodyAngleZ',
      hairX: 'ParamAngleX4', hairZ: 'ParamAngleZ4',
      hair2X: 'ParamAngleX5', hair2Z: 'ParamAngleZ5',
      breath: 'ParamBreath',
      eyeX: 'ParamEyeBallX', eyeY: 'ParamEyeBallY',
      mouthForm: 'ParamMouthForm', mouthOpen: 'ParamMouthOpenY'
    };
    mind = window.PetBehavior.create({
      write(name, v) {
        if (name === 'eyeOpen') { set('ParamEyeLOpen', v); set('ParamEyeROpen', v); return; }
        const id = PARAM[name];
        if (id) set(id, v);
      },
      offset(dx, dy) {
        if (!pet) return;
        pet.model.x = pet.baseX + dx;
        pet.model.y = pet.baseY - dy;
      },
      onMood(name) { STAGE.dataset.mood = name; },
      storageKey: 'al-pet-memory'
    });
    window.__petMind = mind;
    if (pet.groove) mind.setPlaying(true);

    app.ticker.add(() => mind.update(performance.now()), PIXI.UPDATE_PRIORITY.LOW);

    /* In the app the cursor is polled globally from Rust; in a plain browser
       the pointer position over the stage stands in for it. */
    if (!DEMO) {
      const pollGaze = async () => {
        if (document.hidden) return;
        try {
          const g = await invoke('pet_gaze');
          if (Array.isArray(g) && g.length >= 4) mind.setGaze(g[0], g[1], !!g[2], g[3]);
        } catch (e) {}
      };
      setInterval(pollGaze, 90);
      pollGaze();
    } else {
      STAGE.addEventListener('pointermove', e => {
        const r = STAGE.getBoundingClientRect();
        const nx = (e.clientX - r.left - r.width * 0.5) / (r.width * 0.55);
        const ny = (e.clientY - r.top - r.height * 0.28) / (r.height * 0.45);
        mind.setGaze(Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny)), true, 0);
      });
      STAGE.addEventListener('pointerleave', () => mind.setGaze(0, 0, false, 9999));
    }

    if (TAURI_EV) {
      TAURI_EV.listen('pet-state', e => applyState(e && e.payload)).catch(() => {});
      TAURI_EV.listen('pet-event', e => {
        if (dialogue) dialogue.onEvent(e && e.payload);
      }).catch(() => {});
      TAURI_EV.listen('pet-memory', e => {
        if (dialogue && e && e.payload && e.payload.clear) dialogue.clearMemory();
      }).catch(() => {});
    }
    if (dialogue) dialogue.greet();
    if (DEMO) {
      applyState(demoTrack);
    } else {
      await emit('pet-control', 'request-state');
      try { await invoke('pet_ready'); } catch (e) {}
    }

    setTimeout(() => STAGE.classList.remove('show-ui'), 3200);
    document.title = 'READY';
  }

  /* ---------- interactions: drag, tap head, tap body ---------- */
  let sayTimer = null;
  function say(text, ms = 1800) {
    SAY.textContent = text;
    SAY.classList.add('on');
    STAGE.classList.add('saying');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => {
      SAY.classList.remove('on');
      STAGE.classList.remove('saying');
    }, ms);
  }
  const BODY_LINES = ['在呢～', '这首歌真好听', '今天也要开心', '别戳啦，痒…', '陪你听一会儿', '要不要换一首？', '嗯…我在听', '转盘还在转'];
  const HEAD_LINES = ['嘿嘿…', '再摸一下', '喜欢这首', '耳朵会痒啦', '头发要乱啦'];
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  dialogue = window.PetDialogue.create({
    speak(text, ms) {
      say(text, ms);
      if (mind) mind.setTalking(ms);
    },
    getState() { return lastState || {}; },
    storageKey: 'al-pet-dialogue'
  });
  window.__petDialogue = dialogue;

  function react(kind) {
    if (!pet) return;
    if (mind) mind.interact(kind === 'head' ? 'head' : 'poke');
    if (kind === 'head') {
      say(pick(HEAD_LINES));
      STAGE.classList.add('loved');
      try { pet.model.expression('love_eyes'); } catch (e) {}
      setTimeout(() => {
        STAGE.classList.remove('loved');
        try { pet.model.expression('reset_all'); } catch (e) {}
      }, 1500);
    } else {
      say(pick(BODY_LINES));
      STAGE.classList.add('poked');
      setTimeout(() => STAGE.classList.remove('poked'), 600);
      try { pet.model.expression('star_eyes'); } catch (e) {}
      setTimeout(() => { try { pet.model.expression('reset_all'); } catch (e) {} }, 1500);
    }
  }

  const PET = document.getElementById('pet');
  let downX = 0, downY = 0, downAt = 0, dragging = false;
  PET.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    downX = e.clientX; downY = e.clientY; downAt = Date.now(); dragging = false;
  }, true);
  window.addEventListener('pointermove', e => {
    if (!downAt) return;
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (!dragging && dist > 6) {
      const win = window.__TAURI__ && window.__TAURI__.window && window.__TAURI__.window.getCurrentWindow();
      if (win && win.startDragging) {
        dragging = true;
        downAt = 0;
        if (mind) mind.interact('drag');
        try { win.startDragging().catch(() => {}); } catch (err) {}
      }
    }
  }, true);
  window.addEventListener('pointerup', e => {
    if (!downAt) return;
    const quick = Date.now() - downAt < 520;
    const wasDrag = dragging;
    downAt = 0; dragging = false;
    if (wasDrag || !quick) return;
    react(e.clientY < window.innerHeight * 0.42 ? 'head' : 'body');
  }, true);

  const act = async action => {
    if (DEMO) {
      if (action === 'play_pause') { demoTrack.playing = !demoTrack.playing; applyState(demoTrack); }
      if (action === 'like') {
        demoTrack.liked = !demoTrack.liked;
        applyState(demoTrack);
        if (dialogue) dialogue.onEvent({ type: 'like', on: demoTrack.liked, title: demoTrack.title, artist: demoTrack.artist });
      }
      if (action === 'next') {
        demoTrack.title = '下一首 · ' + (Math.floor(Math.random() * 90) + 10);
        applyState(demoTrack);
        if (dialogue) dialogue.onEvent({ type: 'track', reason: 'next', title: demoTrack.title, artist: demoTrack.artist });
      }
      if (action === 'prev') {
        demoTrack.title = '上一首 · ' + (Math.floor(Math.random() * 90) + 10);
        applyState(demoTrack);
        if (dialogue) dialogue.onEvent({ type: 'track', reason: 'prev', title: demoTrack.title, artist: demoTrack.artist });
      }
      return;
    }
    await emit('pet-control', action);
  };
  document.querySelector('.ctrl .prev').addEventListener('click', () => act('prev'));
  document.querySelector('.ctrl .play').addEventListener('click', () => act('play_pause'));
  document.querySelector('.ctrl .next').addEventListener('click', () => act('next'));
  document.querySelector('.ctrl .heart').addEventListener('click', () => act('like'));
  document.querySelector('.ctrl .size').addEventListener('click', () => act('size'));

  async function hideSelf(expand) {
    await emit('pet-control', 'hidden');
    try { await invoke(expand ? 'pet_expand' : 'pet_close'); } catch (e) {}
  }
  document.querySelector('.ctrl .expand').addEventListener('click', () => hideSelf(true));
  document.querySelector('.ctrl .close').addEventListener('click', () => hideSelf(false));

  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('dragstart', e => e.preventDefault());

  boot().catch(e => {
    console.error(e);
    document.title = 'ERR ' + e.message;
    if (!DEMO) { try { invoke('pet_ready'); } catch (err) {} }
  });
})();
