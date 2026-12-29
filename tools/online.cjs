// Two separate browsers join by room code, start a match and play one turn.
//   node tools/online.cjs [direct|relay|both|old] [page address] [relay address]
// direct: relays switched off. relay: direct lines blocked, as on some networks.
// old: the second player has another version and must be told so. Needs Playwright.
const { chromium } = require('playwright');
const [, , mode = 'both', page = 'http://localhost:8080/', relay] = process.argv;
(async () => {
  const b = await chromium.launch({ args: mode === 'relay' || mode === 'old' ? ['--force-webrtc-ip-handling-policy=disable_non_proxied_udp'] : [] });
  const open = async (old) => {
    const c = await b.newContext({ viewport: { width: 1180, height: 820 } });
    const relays = mode === 'direct' ? [] : relay ? [relay] : null;
    await c.addInitScript((r) => { if (r) window.HH_RELAYS = r; }, relays);
    if (old) await c.route('**/js/sim/rules.js', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace(/version: \d+/, 'version: 1') }); });
    const p = await c.newPage(); p.on('pageerror', (e) => { console.log('page error', e.message); process.exitCode = 1; });
    await p.goto(page); return p;
  };
  try {
    const A = await open(); const B = await open(mode === 'old');
    await A.click('#b-create'); const code = await A.textContent('#net b');
    const t = Date.now(); await B.fill('#code', code); await B.click('#join button');
    const net = (p, re) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById('net').textContent), re, { timeout: 25000 });
    if (mode === 'old') { await Promise.all([net(A, 'other tablet has an older'), net(B, 'This tablet has an older')]); console.log('old: OK, both told'); return; }
    await Promise.all([net(A, 'choosing'), net(B, 'choosing')]); const joined = Date.now() - t;
    await B.click('#b-start'); await net(A, 'is ready'); await A.click('#b-start');
    const banner = (p, re) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById('banner').textContent), re, { timeout: 20000 });
    await Promise.all([banner(A, 'turn!|is playing'), banner(B, 'turn!|is playing')]);
    const first = /Your/.test(await A.textContent('#banner')) ? A : B; const second = first === A ? B : A;
    await first.click('#b-menu'); await first.click('text=End my turn');
    await Promise.all([banner(second, 'Your turn'), banner(first, 'is playing')]);
    await A.waitForTimeout(4000);
    for (const p of [A, B]) if (await p.isVisible('#notice')) throw new Error(await p.textContent('#notice'));
    console.log(`${mode}: OK, joined in ${joined} ms, match started and the turn passed on both`);
  } catch (e) { console.log(`${mode}: FAILED`, e.message.split('\n')[0]); process.exitCode = 1; } finally { await b.close(); }
})();
