/* AL Music desktop pet — lyric snippet picker (pure, model-agnostic).
 *
 * The pet's "music understanding" is limited to metadata + lyrics; this file
 * turns a parsed LRC into one short line worth quoting. It prefers the line
 * that repeats most often (usually the chorus hook), falls back to a line
 * around the middle of the song, and uses the translated line when the
 * original is not Chinese.
 *
 * Input:
 *   lines       [{t: seconds, text: string}]  parsed original lyrics
 *   transLines  [{t: seconds, text: string}]  parsed translation (optional)
 * Output: a short string, or "" when nothing usable exists.
 */
(function (root) {
  'use strict';

  const MIN_LEN = 4;
  const MAX_LEN = 46;
  const OUT_LEN = 42;
  const CJK = /[㐀-鿿]/;
  const CREDIT = /^\s*(作词|作曲|编曲|制作人|制作|混音|母带|录音|和声|吉他|贝斯|鼓|弦乐|监制|出品|发行|OP|SP)\s*[:：]/i;

  function clean(text) {
    return String(text == null ? "" : text).replace(/\s+/g, " ").trim();
  }

  function usable(text) {
    if (text.length < MIN_LEN || text.length > MAX_LEN) return false;
    if (CREDIT.test(text)) return false;
    return /[A-Za-z0-9㐀-鿿]/.test(text);
  }

  function nearestTranslation(transLines, t) {
    let best = "";
    let bestDelta = 0.35;
    (transLines || []).forEach(line => {
      if (!line || !line.text) return;
      const delta = Math.abs((Number(line.t) || 0) - t);
      if (delta < bestDelta) {
        bestDelta = delta;
        best = clean(line.text);
      }
    });
    return best;
  }

  function pick(lines, transLines) {
    const rows = (lines || [])
      .map(line => ({ t: Number(line && line.t) || 0, text: clean(line && line.text) }))
      .filter(line => usable(line.text));
    if (!rows.length) return "";

    /* Chorus hook: the most repeated line makes the most recognizable quote. */
    const counts = new Map();
    rows.forEach(line => {
      const key = line.text.toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    let hookKey = "";
    let hookCount = 1;
    counts.forEach((count, key) => {
      if (count > hookCount) { hookCount = count; hookKey = key; }
    });

    const chosen = hookKey
      ? rows.find(line => line.text.toLowerCase() === hookKey)
      : rows[Math.min(rows.length - 1, Math.floor(rows.length * 0.55))];
    if (!chosen) return "";

    let text = chosen.text;
    if (!CJK.test(text)) {
      const translated = nearestTranslation(transLines, chosen.t);
      if (translated && usable(translated)) text = translated;
    }
    if (text.length > OUT_LEN) text = text.slice(0, OUT_LEN - 1).trim() + "…";
    return text;
  }

  const API = { pick: pick };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.PetLyric = API;
})(typeof window !== "undefined" ? window : globalThis);