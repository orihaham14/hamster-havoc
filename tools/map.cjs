// node tools/map.cjs <map> [seed] [out.png] [x y w h]   Draws a whole map (or a part of it) and marks problems.
// Red dots: places a hamster cannot walk to. Blue and orange dots: where the two teams start.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const [id, seed = '7', out = `/tmp/map-${id}.png`, ...view] = process.argv.slice(2); const root = path.join(__dirname, '..');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
srv.listen(0, async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && console.log(m.text()));
  await p.goto(`http://localhost:${srv.address().port}/next/css/style.css`);
  const info = await p.evaluate(async ([id, seed, view]) => {
    const { MAPS } = await import('/next/js/sim/maps/index.js'); const { Sim } = await import('/next/js/sim/sim.js'); const { Land, paintSky, THEMES } = await import('/next/js/art.js');
    const { GEAR } = await import('/next/js/sim/gear/index.js'); const { unreached } = await import('/test/reach.js');
    const M = MAPS[id]; const mk = () => new Sim({ map: id, seed, size: 8, time: 30, teams: [0, 1].map(() => ({ name: 'x', roles: Array(8).fill('gunner') })) });
    const sim = mk(); const s = sim.s; const [vx, vy, vw, vh] = view.length === 4 ? view : [0, 0, M.w, M.h];
    const k = 1600 / vw; const H = Math.round(vh * k); document.documentElement.innerHTML = '<body style="margin:0"></body>';
    const c = document.createElement('canvas'); c.width = 1600; c.height = H; document.body.append(c); const x = c.getContext('2d');
    for (const l of paintSky(M.theme, 1280, 720)) x.drawImage(l, 0, 0, 1600, H);
    x.scale(k, k); x.translate(-vx, -vy); const fake = { sim, time: 1, puff() {}, c: x };
    M.back?.(x, fake); new Land(sim.T, M.theme).draw(x, vx, vy, vw, vh);
    for (const g of s.gear) { x.save(); x.translate(g.x, g.y); GEAR[g.kind].draw(x, g, fake); x.restore(); }
    M.front?.(x, fake); x.fillStyle = (THEMES[M.theme] || {}).water; x.globalAlpha = 0.7; x.fillRect(0, s.water, M.w, 60); x.globalAlpha = 1;
    const dot = (a, d, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(a, d, r, 0, 7); x.fill(); };
    for (const h of s.hams) dot(h.x, h.y, 11, h.team ? '#26f' : '#f70');
    const lost = unreached(mk()); for (const [a, d] of lost) dot(a, d, 4, '#f00');
    return { size: `${M.w}x${M.h}`, big: !!M.big, unreachable: lost.length, height: H, gear: s.gear.length };
  }, [id, +seed, view.map(Number)]);
  console.log(info); await p.setViewportSize({ width: 1600, height: info.height }); await p.screenshot({ path: out }); console.log(out); await b.close(); srv.close();
});
