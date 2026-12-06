const http = require('http');
const expr = process.argv[2];
const timer = setTimeout(() => { console.error('TIMEOUT'); process.exit(2); }, 15000);
http.get('http://127.0.0.1:9222/json', res => {
  let b = '';
  res.on('data', d => b += d);
  res.on('end', () => {
    let pages;
    try { pages = JSON.parse(b); } catch (e) { console.error('BAD JSON', b.slice(0, 200)); process.exit(1); }
    const p = pages.find(x => x.url.includes('record-store.html')) || pages[0];
    if (!p) { console.error('NO PAGE'); process.exit(1); }
    const ws = new WebSocket(p.webSocketDebuggerUrl);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true } }));
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id === 1) { clearTimeout(timer); console.log(JSON.stringify(m.result, null, 2)); ws.close(); }
    };
    ws.onerror = e => { console.error('WS ERROR', e.message || e); };
    ws.onclose = e => { console.error('WS CLOSE', e.code, e.reason || ''); };
  });
}).on('error', e => { console.error('HTTP ERROR', e.message); process.exit(1); });