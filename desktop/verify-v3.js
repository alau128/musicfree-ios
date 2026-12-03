const { chromium } = require("C:\\MusicFree\\node_modules\\playwright-core");

(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await page.goto("file:///C:/MusicFree/desktop/previews/record-store.html");
  await page.waitForTimeout(800);

  const metrics = await page.evaluate(() => {
    const rect = el => { const r = el.getBoundingClientRect(); return { y: Math.round(r.y), h: Math.round(r.height), bottom: Math.round(r.bottom) }; };
    const wrap = document.querySelector(".deck-wrap");
    const plinth = document.querySelector(".plinth");
    const label = document.querySelector(".paper-label");
    const face = document.querySelector(".face.front");
    const play = document.getElementById("trPlay");
    const prev = document.getElementById("trPrev");
    const vol = document.querySelector(".vol-row");
    const util = document.querySelector(".util-row");
    return {
      wrap: { clientH: wrap.clientHeight, scrollH: wrap.scrollHeight, bottom: Math.round(wrap.getBoundingClientRect().bottom) },
      plinth: rect(plinth), label: rect(label),
      face: { clientH: face.clientHeight, scrollH: face.scrollHeight, bottom: Math.round(face.getBoundingClientRect().bottom) },
      play: rect(play), prev: rect(prev), util: rect(util), vol: rect(vol),
      titleFont: getComputedStyle(document.getElementById("nowTitle")).fontSize,
      kickerFont: getComputedStyle(document.querySelector(".pl-top")).fontSize,
      rowFont: getComputedStyle(document.querySelector(".trow-main b")).fontSize,
      rowBtn: rect(document.querySelector(".trow-actions button")),
      footHidden: getComputedStyle(document.querySelector(".deck-foot")).display === "none"
    };
  });

  await page.click(".wall .sleeve");
  await page.waitForTimeout(900);
  const playback = await page.evaluate(() => ({
    playing: document.getElementById("vinyl").classList.contains("playing"),
    badge: document.getElementById("qualityBadge").textContent
  }));

  console.log(JSON.stringify({ metrics, playback, errors }, null, 2));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });