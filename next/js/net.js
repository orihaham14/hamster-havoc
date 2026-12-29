// Two ways to reach the other tablet, behind the same three calls:
//   Claude room  - when the page is opened as a Claude artifact
//   PeerJS       - when the page is hosted anywhere else (direct tablet to tablet)
// A test transport joins two tabs of one browser: add ?net=tab to the address.

import { RULES } from './sim/rules.js';

const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');

async function roomTransport(code, on) {
  const room = window.claude?.use ? await window.claude.use('room') : null;
  if (!room) return null;
  // Everyone on the page shares one room, so messages are tagged with the code.
  const g = code.toUpperCase();
  const off = room.on('g', (m) => { if (!m.sameTab && m.data?.g === g) on(m.data.d); });
  return { send: (d) => { room.emit('g', { g, d }).catch(() => {}); }, close: off };
}

function tabTransport(code, on) {
  const ch = new BroadcastChannel(`hh${RULES.version}-${code}`);
  ch.onmessage = (e) => on(e.data);
  return { send: (o) => ch.postMessage(o), close: () => ch.close() };
}

function loadPeer() {
  if (window.Peer) return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('../vendor/peerjs.min.js', import.meta.url); s.onload = ok; s.onerror = () => no(new Error('Could not load the connection library')); document.head.append(s); });
}
/** The first one in claims the room's address; the second one calls it. If
 *  either drops out, the other goes back to claiming, so both can return. */
async function peerTransport(code, on, opts) {
  await loadPeer();
  const id = `hamster-havoc-${RULES.version}-${code.toLowerCase()}`;
  let peer; let conn; let closed = false; let timer;
  const use = (c) => { conn = c; c.on('data', on); const gone = () => { if (conn === c) { conn = null; retry(); } }; c.on('close', gone); c.on('error', gone); };
  const retry = (ms = 1200) => { clearTimeout(timer); if (!closed) timer = setTimeout(claim, ms); };
  const reset = () => { const p = peer; peer = null; if (p) p.destroy(); };
  function claim() {
    if (closed || (conn && conn.open)) return;
    reset();
    const p = new window.Peer(id, opts); peer = p;
    p.on('connection', (c) => { const old = conn; use(c); if (old) old.close(); });
    p.on('disconnected', () => { if (peer === p && !closed) setTimeout(() => { if (peer === p && !p.destroyed) p.reconnect(); }, 2000); });
    p.on('error', (e) => { if (peer !== p) return; if (e.type === 'unavailable-id') call(); else if (!(conn && conn.open)) retry(3000); });
  }
  function call() {
    reset();
    const p = new window.Peer(opts); peer = p;
    p.on('open', () => { const c = p.connect(id, { reliable: true }); use(c); setTimeout(() => { if (conn === c && !c.open) { conn = null; retry(400); } }, 9000); });
    p.on('error', () => { if (peer === p && !(conn && conn.open)) { conn = null; retry(2500); } });
  }
  claim();
  return { send: (o) => { if (conn && conn.open) conn.send(o); }, close: () => { closed = true; clearTimeout(timer); reset(); } };
}

/**
 * A reliable, ordered line to one other player on top of a transport that may
 * drop messages. Everything unacknowledged is sent again.
 */
export class Link {
  constructor({ code, host, onMessage, onPeer, onStatus }) {
    Object.assign(this, { code, host, onMessage, onPeer, onStatus });
    this.sid = uid(); this.peer = null; this.seen = 0; this.up = false; this.reset();
  }
  reset() { this.out = []; this.seq = 0; this.got = 0; this.early = new Map(); }

  async open() {
    const on = (m) => { if (!this.closed) this.receive(m); };
    const q = new URLSearchParams(location.search);
    if (q.get('net') === 'tab') this.tp = tabTransport(this.code, on);
    else this.tp = (await roomTransport(this.code, on)) || (await peerTransport(this.code, on, window.HH_PEER || {}));
    if (this.closed) { this.tp.close(); return; }
    this.timer = setInterval(() => this.beat(), 700);
    this.beat();
  }
  raw(o) { this.tp?.send({ s: this.sid, p: this.peer, a: this.got, h: this.host ? 1 : 0, ...o }); }
  beat() {
    const now = Date.now();
    if (this.up && now - this.seen > 5000) { this.up = false; this.onStatus(false); }
    const late = this.out.filter((m) => now - m.at > 650).slice(0, 6);
    if (late.length) for (const m of late) { m.at = now; this.raw({ n: m.n, d: m.d }); } else this.raw({});
  }
  send(d) { const m = { n: ++this.seq, d, at: Date.now() }; this.out.push(m); if (this.peer) this.raw({ n: m.n, d }); else m.at = 0; }

  receive(m) {
    if (!m || typeof m !== 'object' || typeof m.s !== 'string' || m.s === this.sid) return;
    if (m.p && m.p !== this.sid) { if (m.s === this.peer) this.taken = true; return; }
    if (m.s !== this.peer) {
      if (this.peer && Date.now() - this.seen < 4000) return; // a third person: the room is full
      this.reset(); this.peer = m.s; this.seen = Date.now(); this.up = true;
      this.peerHost = !!m.h; this.onStatus(true); this.onPeer();
      if (m.p !== this.sid) { this.raw({}); return; }
    }
    this.seen = Date.now();
    if (!this.up) { this.up = true; this.onStatus(true); }
    // They have not adopted us yet, so their counters belong to someone else.
    if (m.p !== this.sid) return;
    if (Number.isFinite(m.a)) this.out = this.out.filter((o) => o.n > m.a);
    if (!m.n || m.n <= this.got) { if (m.n) this.raw({}); return; }
    this.early.set(m.n, m.d);
    while (this.early.has(this.got + 1)) { const d = this.early.get(++this.got); this.early.delete(this.got); this.onMessage(d); }
  }
  close() { this.closed = true; clearInterval(this.timer); this.tp?.close(); }
}
