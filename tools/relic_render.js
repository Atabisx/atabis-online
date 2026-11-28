const { spawn } = require('child_process'); const fs = require('fs');
const [url, outdir, wait = '12000'] = process.argv.slice(2);
const port = 9100 + Math.floor(Math.random() * 400);
const ch = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--no-proxy-server', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=700,700', `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  let ws; for (let i = 0; i < 40; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const pg = l.find((x) => x.type === 'page'); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); break; } } catch (e) {} await sleep(250); }
  await new Promise((r) => ws.onopen = r);
  let id = 0; const pend = {};
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d.result || d); delete pend[d.id]; }
    if (d.method === 'Runtime.exceptionThrown') console.log('HATA', JSON.stringify(d.params.exceptionDetails).slice(0, 500));
    if (d.method === 'Runtime.consoleAPICalled' && ['error','warning'].includes(d.params.type)) console.log('KONSOL', d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)); };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: 'http://localhost:8100' + url });
  for (let i = 0; i < +wait / 500; i++) { await sleep(500); const r = await send('Runtime.evaluate', { expression: 'window.done===1' }); if (r.result && r.result.value) break; }
  const r = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.OUT||{})', returnByValue: true });
  const O = JSON.parse((r.result && r.result.value) || '{}'); fs.mkdirSync(outdir, { recursive: true });
  for (const [k, v] of Object.entries(O)) { if (k.startsWith('glb_')) fs.writeFileSync(`${outdir}/${k.slice(4)}.glb`, Buffer.from(v, 'base64')); else fs.writeFileSync(`${outdir}/${k}.png`, Buffer.from(v.split(',')[1], 'base64')); }
  console.log(Object.keys(O).length, 'dosya'); ch.kill(); process.exit(0);
})();
