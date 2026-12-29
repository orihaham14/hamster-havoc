// node tools/weapon.cjs <weapon> [angle 0-3599] [power 0-100] [dx dy]   Fires it on Big Kitchen's floor in the real game and saves a strip of pictures.
// For 'target' weapons dx dy is the tapped spot, measured from the hamster. JOY="m,v" holds the stick while it runs. MAP=<id> and TICKS=<n> also work.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const [w, a = '300', pow = '70', dx = '260', dy = '0'] = process.argv.slice(2); const root = path.join(__dirname, '..');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
srv.listen(0, async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 640 } });
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await p.goto(`http://localhost:${srv.address().port}/next/?debug`); await p.waitForTimeout(600);
  await p.click('#b-local'); await p.waitForTimeout(300); if (process.env.MAP) await p.click(`[data-map="${process.env.MAP}"]`); await p.click('#b-start'); await p.waitForTimeout(1200);
  const dir = `/tmp/weapon-${w}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const start = await p.evaluate(([w, a, pow, dx, dy, joy]) => {
    const m = HH.match; const s = m.s; const h = m.sim.active; s.props = []; s.crates = []; s.round = 9;
    if (!m.sim.map.sides && m.sim.cfg.map === 'bigkitchen') { h.x = 2250; h.y = 1528; const foes = s.hams.filter((o) => o.team !== h.team); foes.forEach((o, i) => { o.x = 2250 + [260, 330, 420, -300][i % 4]; o.y = 1528; }); }
    h.face = 1; h.items.push(w); s.weapon = w; const before = JSON.stringify(s.hams.map((o) => [o.id, o.team, o.hp, Math.round(o.x), Math.round(o.y)]));
    m.input('w', w); m.input('f', a, pow, 3, h.x + dx, h.y + dy); if (joy) { const [q, v] = joy.split(',').map(Number); setTimeout(() => { m.input('m', q); m.input('v', v); }, 60); }
    return before;
  }, [w, +a, +pow, +dx, +dy, process.env.JOY]);
  console.log('before', start); const n = 8; const gap = (+(process.env.TICKS || 320) * 1000) / 60 / n;
  for (let i = 0; i < n; i++) { await p.waitForTimeout(i ? gap : 120); await p.screenshot({ path: `${dir}/${i}.png` }); }
  console.log('after ', await p.evaluate(() => JSON.stringify(HH.match.s.hams.map((o) => [o.id, o.team, o.hp, Math.round(o.x), Math.round(o.y)]))));
  const q = await b.newPage({ viewport: { width: 1600, height: 2048 } }); const pics = [...Array(n)].map((_, i) => `<img width=800 src="data:image/png;base64,${fs.readFileSync(`${dir}/${i}.png`).toString('base64')}">`);
  await q.setContent(`<body style="margin:0;font-size:0">${pics.join('')}`); await q.screenshot({ path: `${dir}/strip.png` }); console.log(`${dir}/strip.png`); await b.close(); srv.close();
});
