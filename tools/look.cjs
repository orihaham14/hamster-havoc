// node tools/look.cjs <map>[,<map>...] [out.png]   Pictures of a real match with the WebGL drawing, one row per map.
// AT=x,y      look at this spot (world units), several with ';'. Without it: the active hamster, then the water's edge.
// ZOOM=1      camera zoom (0.4 far, 2 near)     Q=high|medium|low|classic     SIZE=960x600     SEED=7     WAIT=1500 (ms before the picture)
// DO='...'    JavaScript run before each picture, with `v` (the View), `sim`, `s` (match state) and `m` (the Match), for example
//             DO="v.events([{t:'boom',x:v.cam.x,y:v.cam.y,r:60}])"   or   DO="sim.crater?.(v.cam.x,v.cam.y,50)"
// AFTER=150   ms between DO and the picture
// STATS=1     also prints the time a frame takes here (a slow software GPU: only compare numbers with each other)
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const [ids = 'bigkitchen', out = '/tmp/look.png'] = process.argv.slice(2); const root = path.join(__dirname, '..'); const E = process.env;
const [W, H] = (E.SIZE || '960x600').split('x').map(Number); const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const rows = [];
  await Promise.all(ids.split(',').map(async (id, i) => {
    const p = await b.newPage({ viewport: { width: W, height: H } }); const row = rows[i] = [];
    let seen = 0; p.on('pageerror', (e) => { if (seen++ < 3) console.log(id, 'PAGE ERROR', e.message); }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/404|fonts|ERR_|ReadPixels|GPU stall/.test(m.text()) && console.log(id, m.text().slice(0, 1200)));
    await p.route(/fonts\.g/, (r) => r.abort()); await p.addInitScript((g) => { localStorage.setItem('hh.graphics', g); }, E.Q || 'high');
    await p.goto(`http://localhost:${srv.address().port}/?debug`); await p.waitForFunction(() => window.HH);
    await p.click('#b-local'); await p.evaluate(([id, seed]) => { const r = Math.random; document.querySelector(`[data-map="${id}"]`).click(); Math.random = () => seed / 2 ** 30; document.querySelector('#b-start').click(); Math.random = r; }, [id, +(E.SEED || 7)]);
    await p.waitForFunction(() => window.HH.view); await p.addStyleTag({ content: '#hud,#banner{opacity:0}' });
    const spots = E.AT ? E.AT.split(';').map((q) => q.split(',').map(Number)) : [null, 'water'];
    for (const at of spots) {
      await p.evaluate(([at, z]) => { const v = HH.view; const s = HH.match.s; v.close = false; v.user = z; if (at === 'water') v.look(v.sim.T.w * 0.5, s.water - 120); else if (at) v.look(...at); else v.look(v.sim.active.x, v.sim.active.y - 30); }, [at, +(E.ZOOM || 1)]);
      await p.waitForTimeout(+(E.WAIT || 1500));
      if (E.DO) { await p.evaluate((code) => { const v = HH.view; const m = HH.match; new Function('v', 'sim', 's', 'm', code)(v, m.sim, m.s, m); }, E.DO); await p.waitForTimeout(+(E.AFTER || 150)); }
      row.push((await p.screenshot()).toString('base64'));
    }
    const info = await p.evaluate(async (stats) => { const v = HH.view; const gl = v.R?.gl; const r = { webgl: !!v.R, size: v.R && `${v.R.w}x${v.R.h}`, error: gl?.getError() }; if (stats && v.R) { const px = new Uint8Array(4); const t = performance.now(); for (let i = 0; i < 6; i++) { v.draw(0.016, HH.ui); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } r.ms = Math.round((performance.now() - t) / 6); } return r; }, !!E.STATS);
    console.log(id, JSON.stringify(info)); await p.close();
  }));
  const n = Math.max(...rows.map((r) => r.length)); const q = await b.newPage({ viewport: { width: W * n, height: H * rows.length } });
  await q.setContent(`<body style="margin:0;font-size:0">${rows.map((r) => `<div>${r.map((x) => `<img width=${W} src="data:image/png;base64,${x}">`).join('')}</div>`).join('')}`); await q.screenshot({ path: out }); console.log(out); await b.close(); srv.close();
});
