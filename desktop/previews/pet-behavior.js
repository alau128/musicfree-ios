/* AL Music desktop pet — behaviour core (model-agnostic).
 *
 * The page supplies:
 *   write(name, value)  maps semantic parameters onto the current Live2D rig
 *   offset(dx, dy)      whole-model pixel offset (hop / weight shift)
 *   onMood(name)        optional, for debug / future UI
 *   storageKey          localStorage key for long-term affection memory
 *
 * No Cubism parameter ID appears in this file. Swapping the model later means
 * changing only the adapter in pet-window.html.
 */
(function (global) {
  'use strict';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---------- groove loop (plays while music is on) ---------- */
  const GROOVE = [
    { t: 0.0, hx: 0, hy: 0, hz: 0, bx: 0, bz: 0, bp: 0, bob: 0, dx: 0 },
    { t: 0.8, hx: -10, hy: -1, hz: 4, bx: -6, bz: 3, bp: 1.2, bob: 1.5, dx: -3 },
    { t: 1.5, hx: -13, hy: 1, hz: 6, bx: -8, bz: 4.5, bp: 1.6, bob: 0, dx: -4 },
    { t: 2.2, hx: -4, hy: -3, hz: 0, bx: -3, bz: 1, bp: 0.4, bob: 2, dx: -1 },
    { t: 2.9, hx: 6, hy: 0, hz: -3, bx: 4, bz: -2, bp: 0.8, bob: 0.5, dx: 3 },
    { t: 3.8, hx: 13, hy: -2, hz: -6, bx: 8, bz: -4.5, bp: 1.2, bob: 0, dx: 5 },
    { t: 4.6, hx: 9, hy: 2, hz: -4, bx: 5, bz: -2.5, bp: 0.6, bob: 1.8, dx: 3 },
    { t: 5.3, hx: 0, hy: -4, hz: 0, bx: 0, bz: 0, bp: -0.4, bob: 3.5, dx: 0 },
    { t: 6.1, hx: -8, hy: 1, hz: 5, bx: -5, bz: 3.5, bp: 1.4, bob: 0.5, dx: -3 },
    { t: 7.0, hx: -11, hy: -2, hz: 7, bx: -7, bz: 4, bp: 1.0, bob: 0, dx: -3.5 },
    { t: 8.0, hx: 0, hy: 0, hz: 0, bx: 0, bz: 0, bp: 0, bob: 0, dx: 0 }
  ];
  const GROOVE_END = GROOVE[GROOVE.length - 1].t;

  function groovePose(tt) {
    const time = ((tt % GROOVE_END) + GROOVE_END) % GROOVE_END;
    let i = 0;
    while (i < GROOVE.length - 1 && GROOVE[i + 1].t <= time) i++;
    const a = GROOVE[i];
    const b = GROOVE[(i + 1) % GROOVE.length];
    let f = (time - a.t) / (b.t - a.t);
    f = smooth(clamp(f, 0, 1));
    const mix = k => a[k] + (b[k] - a[k]) * f;
    return { hx: mix('hx'), hy: mix('hy'), hz: mix('hz'), bx: mix('bx'), bz: mix('bz'), bp: mix('bp'), bob: mix('bob'), dx: mix('dx') };
  }

  function grooveAt(t) {
    const p = groovePose(t);
    const lag = groovePose(t - 0.22);
    const lag2 = groovePose(t - 0.45);
    return {
      hx: p.hx + 0.7 * Math.sin(t * 2.1 + 1.1) + 0.4 * Math.sin(t * 3.7),
      hy: p.hy + 0.5 * Math.sin(t * 2.7 + 0.4),
      hz: p.hz + 0.5 * Math.sin(t * 1.6 + 2.4),
      bodyX: p.bp,
      bodyRoll: p.bx,
      bodyZ: p.bz,
      bob: p.bob,
      dx: p.dx,
      hairX: 2.4 * lag.bx,
      hairZ: 1.8 * lag.bz,
      hair2X: 1.2 * lag2.bx,
      hair2Z: 0.9 * lag2.bz
    };
  }

  /* ---------- idle micro-actions (every 3–6 min, less at night) ---------- */
  const ACTIONS = {
    glance: { dur: 2.6, apply(k, o, dir) {
      const e = Math.sin(Math.PI * k);
      o.headX += 16 * e * dir;
      o.headZ += -4 * e * dir;
      o.eyeX += 0.35 * e * dir;
    } },
    stretch: { dur: 3.4, apply(k, o) {
      const e = Math.sin(Math.PI * k);
      o.headY += 5 * e;
      o.headZ += 3 * e;
      o.bodyRoll -= 3 * e;
      o.breath += 0.18 * e;
      o.mouth += 0.08 * e;
      o.bob += 1.5 * e;
    } },
    doze: { dur: 4.6, apply(k, o) {
      const e = Math.sin(Math.PI * k);
      o.eyeClose = Math.max(o.eyeClose, 0.85 * e);
      o.headY -= 4 * e;
      o.headZ += 5 * e;
      o.breath -= 0.12 * e;
    } },
    perk: { dur: 1.9, apply(k, o) {
      const e = Math.sin(Math.PI * k);
      o.headY += 6 * e;
      o.mouth += 0.12 * e;
      o.bob += 1 * e;
    } },
    hum: { dur: 4.2, apply(k, o) {
      const e = Math.sin(Math.PI * k);
      o.headZ += 2.5 * Math.sin(k * Math.PI * 6) * e;
      o.mouthOpen = Math.max(o.mouthOpen, (0.08 + 0.10 * Math.max(0, Math.sin(k * Math.PI * 8))) * e);
    } },
    shift: { dur: 2.8, apply(k, o) {
      const e = Math.sin(Math.PI * k);
      o.bodyRoll += 4 * e;
      o.headX += 4 * e;
      o.dx += 2 * e;
    } }
  };
  const ACTIONS_NIGHT = ['doze', 'shift', 'glance', 'hum'];

  function isNight() {
    const h = new Date().getHours();
    return h >= 0 && h < 6;
  }

  function create(opts) {
    opts = opts || {};
    const write = opts.write || (() => {});
    const offset = opts.offset || (() => {});
    const onMood = opts.onMood || (() => {});
    const storageKey = opts.storageKey || 'al-pet-memory';

    let mood = 'idle';
    let moodUntil = 0;
    let playing = false;
    let energy = 0.6;
    let affection = 0.5;
    let irritation = 0;
    let lastInteract = performance.now();
    let pokes = [];
    let nextIdle = performance.now() + rand(180, 360) * 1000;
    let action = null;
    let actionDir = 1;
    let gaze = { x: 0, y: 0, tx: 0, ty: 0, inside: false, dist: 1e9, seenAt: 0 };
    let grooveMix = 0;
    let blinkAt = -1;
    let blinkDur = 0.16;
    let nextBlink = performance.now() / 1000 + rand(2, 5);
    let t = 0;
    let lastT = performance.now();
    let talkUntil = 0;

    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (saved) affection = clamp(Number(saved.affection) || 0.5, 0, 1);
    } catch (e) {}

    function setMood(next, ms) {
      if (mood === next && !ms) return;
      mood = next;
      moodUntil = ms ? performance.now() + ms : 0;
      onMood(next);
    }

    function setGaze(x, y, inside, dist) {
      gaze.tx = clamp(Number(x) || 0, -1, 1);
      gaze.ty = clamp(Number(y) || 0, -1, 1);
      gaze.inside = !!inside;
      gaze.dist = typeof dist === 'number' ? dist : (gaze.inside ? 0 : 1e9);
      const near = gaze.inside || gaze.dist < 220;
      if (near) {
        if (!gaze.seenAt) gaze.seenAt = performance.now();
        if (mood === 'dozing') setMood(playing ? 'grooving' : 'curious');
      } else {
        gaze.seenAt = 0;
      }
    }

    function interact(kind) {
      const now = performance.now();
      lastInteract = now;
      energy = clamp(energy + 0.05, 0, 1);

      if (kind === 'head' || kind === 'like') {
        affection = clamp(affection + 0.015, 0, 1);
        irritation = Math.max(0, irritation - 0.4);
        if (mood === 'dozing') setMood('happy', 16000);
        else if (mood !== 'annoyed') setMood('happy', 16000);
      } else if (kind === 'body' || kind === 'poke') {
        irritation = clamp(irritation + 0.28, 0, 1.2);
        pokes.push(now);
        pokes = pokes.filter(v => now - v < 8000);
        if (pokes.length >= 5 || irritation >= 1) {
          setMood('annoyed', 22000);
          pokes.length = 0;
          irritation = 0.6;
        } else if (mood === 'dozing') {
          setMood('curious');
        }
      } else if (kind === 'drag') {
        if (mood === 'dozing') setMood('curious');
      }
    }

    function setPlaying(on) {
      playing = !!on;
      if (playing) {
        action = null;
        if (mood === 'dozing' || mood === 'idle') setMood('grooving');
      } else if (mood === 'grooving') {
        setMood('idle');
        nextIdle = performance.now() + rand(180, 360) * 1000;
      }
    }

    function triggerIdle(force) {
      const names = isNight() ? ACTIONS_NIGHT : Object.keys(ACTIONS);
      const name = force && ACTIONS[force] ? force : names[Math.floor(Math.random() * names.length)];
      action = { name, start: performance.now() / 1000, dur: ACTIONS[name].dur };
      actionDir = Math.random() < 0.5 ? -1 : 1;
      return name;
    }

    function update(now) {
      const nowMs = typeof now === 'number' ? now : performance.now();
      const dt = clamp((nowMs - lastT) / 1000, 0, 0.1);
      lastT = nowMs;
      t += dt;

      /* ---------- mood machine ---------- */
      if (moodUntil && nowMs > moodUntil) {
        setMood(playing ? 'grooving' : 'idle');
      }
      if (mood === 'idle' && playing) setMood('grooving');
      if (mood === 'grooving' && !playing) setMood('idle');
      if (mood === 'idle' && !playing && nowMs - lastInteract > 180000) setMood('dozing');
      if (mood === 'dozing' && playing) setMood('grooving');
      if (mood === 'idle') {
        if (gaze.seenAt && nowMs - gaze.seenAt > 900) setMood('curious');
      } else if (mood === 'curious' && !gaze.inside && gaze.dist > 300) {
        setMood(playing ? 'grooving' : 'idle');
      }

      energy = clamp(energy + (playing ? 0.01 : -0.006) * dt, 0.25, 1);
      irritation = Math.max(0, irritation - 0.03 * dt);

      /* ---------- idle action scheduling ---------- */
      if (!action && !playing && (mood === 'idle' || mood === 'dozing') && nowMs >= nextIdle) {
        triggerIdle();
        nextIdle = nowMs + rand(isNight() ? 360 : 180, isNight() ? 720 : 360) * 1000;
      }
      if (action && performance.now() / 1000 - action.start >= action.dur) action = null;

      /* ---------- gaze smoothing ---------- */
      const k = 1 - Math.exp(-dt * 7);
      gaze.x = lerp(gaze.x, gaze.tx, k);
      gaze.y = lerp(gaze.y, gaze.ty, k);

      const o = {
        headX: 0, headY: 0, headZ: 0,
        bodyX: 0, bodyRoll: 0, bodyZ: 0,
        eyeX: 0, eyeY: 0, eyeClose: 0,
        mouth: 0.28 + (affection - 0.5) * 0.3, mouthOpen: 0,
        breath: 0, bob: 0, dx: 0,
        hairX: 0, hairZ: 0, hair2X: 0, hair2Z: 0
      };

      const gazeGain = mood === 'curious' ? 1.25 : mood === 'dozing' ? 0 : mood === 'annoyed' ? 0.35 : 0.85;
      const headGaze = mood === 'curious' ? 20 : 12;
      o.headX += gaze.x * headGaze * gazeGain;
      o.headY += gaze.y * -8 * gazeGain;
      o.headZ += -gaze.x * 5 * gazeGain;
      o.bodyX += gaze.x * 4.5 * gazeGain;      // torso twist follows the look
      o.bodyRoll += gaze.x * 3.5 * gazeGain;   // weight leans with it
      o.bodyZ += -gaze.x * 1.5 * gazeGain;
      const eyeGain = mood === 'dozing' ? 0 : 1;
      o.eyeX += gaze.x * eyeGain;
      o.eyeY += gaze.y * -0.85 * eyeGain;

      const swayAmp = (mood === 'dozing' ? 0.5 : mood === 'annoyed' ? 0.7 : 1.2) * (0.75 + energy * 0.3);
      o.headX += Math.sin(t * 0.5) * swayAmp;
      o.headZ += Math.sin(t * 0.37 + 1.4) * swayAmp * 0.9;
      o.headY += Math.sin(t * 0.43 + 0.6) * 0.7;
      o.breath = 0.5 + 0.32 * Math.sin(t * (mood === 'dozing' ? 1.2 : 1.75));

      if (mood === 'happy') { o.mouth += 0.22; o.headZ += 2.2; o.headY += 1.2; }
      if (mood === 'annoyed') { o.mouth -= 0.4; o.headZ -= 3.0; o.headX += (gaze.x > 0 ? -6 : 6); }
      if (mood === 'curious') { o.mouth += 0.1; o.headY += 2.0; }
      if (mood === 'dozing') { o.eyeClose = Math.max(o.eyeClose, 0.62); o.headY -= 3.2; o.headZ += 4.0; }
      if (mood === 'grooving') o.mouth += 0.14;

      /* ---------- groove blend ---------- */
      const wantGroove = playing && mood !== 'annoyed' && mood !== 'dozing';
      grooveMix = clamp(grooveMix + (wantGroove ? dt / 0.9 : -dt / 0.9), 0, 1);
      if (grooveMix > 0.001) {
        const gp = grooveAt(t);
        const b = smooth(grooveMix);
        o.headX = lerp(o.headX, gp.hx + gaze.x * 5, b);
        o.headY = lerp(o.headY, gp.hy, b);
        o.headZ = lerp(o.headZ, gp.hz - gaze.x * 2, b);
        o.bodyX = lerp(o.bodyX, gp.bodyX + gaze.x * 2.5, b);
        o.bodyRoll = lerp(o.bodyRoll, gp.bodyRoll + gaze.x * 2.5, b);
        o.bodyZ = lerp(o.bodyZ, gp.bodyZ - gaze.x, b);
        o.bob += gp.bob * b;
        o.dx += gp.dx * b;
        o.hairX += gp.hairX * b;
        o.hairZ += gp.hairZ * b;
        o.hair2X += gp.hair2X * b;
        o.hair2Z += gp.hair2Z * b;
        o.breath = lerp(o.breath, 0.5 + 0.38 * Math.sin(t * Math.PI * 2 / 1.7), b);
        o.mouth = lerp(o.mouth, 0.3 + 0.12 * Math.sin(t * 0.9), b);
      }

      /* ---------- idle action layer ---------- */
      if (action) {
        const act = ACTIONS[action.name];
        const kk = (performance.now() / 1000 - action.start) / action.dur;
        if (kk >= 1) action = null;
        else act.apply(clamp(kk, 0, 1), o, actionDir);
      }

      /* ---------- blink ---------- */
      const at = performance.now() / 1000;
      let open = 1;
      if (blinkAt < 0 && at >= nextBlink) { blinkAt = at; blinkDur = rand(0.13, 0.2); }
      if (blinkAt >= 0) {
        const kk = (at - blinkAt) / blinkDur;
        if (kk < 0.45) open = 1 - kk / 0.45;
        else if (kk < 0.78) open = 0;
        else if (kk < 1) open = (kk - 0.78) / 0.22;
        if (kk >= 1) {
          blinkAt = -1;
          nextBlink = at + (mood === 'dozing' ? rand(5, 9) : rand(2.2, 5.2));
        }
      }
      if (mood === 'dozing' && blinkAt < 0) {
        o.eyeClose = Math.max(o.eyeClose, 0.55 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.9)));
      }
      open = Math.min(open, 1 - o.eyeClose);

      /* ---------- talking (driven by the dialogue layer) ---------- */
      if (nowMs < talkUntil) {
        const amp = 0.14 + 0.16 * Math.abs(Math.sin(t * 11.5));
        o.mouthOpen = Math.max(o.mouthOpen, amp);
        o.mouth += 0.05;
        o.headY += Math.sin(t * 7.1) * 0.55;
      }

      /* ---------- write ---------- */
      write('headX', clamp(o.headX, -30, 30));
      write('headY', clamp(o.headY, -30, 30));
      write('headZ', clamp(o.headZ, -30, 30));
      write('bodyX', clamp(o.bodyX, -12, 12));
      write('bodyRoll', clamp(o.bodyRoll, -18, 18));
      write('bodyZ', clamp(o.bodyZ, -18, 18));
      write('eyeX', clamp(o.eyeX, -1, 1));
      write('eyeY', clamp(o.eyeY, -1, 1));
      write('eyeOpen', clamp(open, 0, 1));
      write('mouthForm', clamp(o.mouth, -1, 1));
      write('mouthOpen', clamp(o.mouthOpen, 0, 1));
      write('breath', clamp(o.breath, 0, 1));
      write('hairX', clamp(o.hairX, -30, 30));
      write('hairZ', clamp(o.hairZ, -30, 30));
      write('hair2X', clamp(o.hair2X, -30, 30));
      write('hair2Z', clamp(o.hair2Z, -30, 30));
      offset(clamp(o.dx, -12, 12), clamp(o.bob, -2, 10));
    }

    setInterval(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ affection, lastSeen: Date.now() }));
      } catch (e) {}
    }, 30000);

    return {
      update,
      setGaze,
      interact,
      setPlaying,
      setMood,
      setTalking(ms) { talkUntil = performance.now() + (ms || 2000); },
      triggerIdle,
      get mood() { return mood; },
      debug: () => ({
        mood, energy, affection, irritation,
        gaze: { x: gaze.x, y: gaze.y, inside: gaze.inside, dist: gaze.dist },
        grooveMix, action: action && action.name
      })
    };
  }

  global.PetBehavior = { create };
})(window);