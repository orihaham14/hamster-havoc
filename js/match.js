import { Sim } from './sim/sim.js';

/**
 * Runs a simulation at 60 ticks a second. Online, both tablets run the same
 * match: whoever's turn it is decides the inputs and the other one replays them.
 */
export class Match {
  /** me: my team number online or against the bot, or -1 when both teams play on this tablet. bot: plays the other team here. */
  constructor({ cfg, saved, me = -1, send, epoch = 0, bot = null }) {
    this.sim = new Sim(cfg, saved); this.bot = bot; this.online = me >= 0 && !bot;
    this.me = me; this.send = send; this.epoch = epoch;
    this.queue = []; this.batch = []; this.inbox = new Map(); this.auth = this.sim.s.tick; this.sent = this.auth;
    this.acc = 0; this.hashes = new Map(); this.turn = this.sim.s.turn;
  }
  get s() { return this.sim.s; }
  /** May this tablet press buttons right now? */
  get mine() { const s = this.s; return (s.phase === 'play' || s.phase === 'retreat') && (this.me < 0 || s.team === this.me); }
  input(...c) { if (this.mine) this.queue.push(c); }

  tick() {
    const s = this.s; let cmds;
    if (s.phase !== 'settle') {
      if (this.mine) {
        cmds = this.queue; this.queue = [];
        if (cmds.length && this.online) this.batch.push([s.tick, cmds]);
      } else if (this.bot) cmds = this.bot.act(this.sim); else {
        if (s.tick >= this.auth) return false;
        cmds = this.inbox.get(s.tick); this.inbox.delete(s.tick);
      }
    }
    const was = s.phase; const author = this.online && s.team === this.me;
    this.sim.step(cmds);
    if (author && was !== 'settle' && (s.phase === 'settle' || s.tick - this.sent >= 9)) this.flush();
    if (s.turn !== this.turn) { this.turn = s.turn; this.queue = []; this.newTurn(); }
    return true;
  }
  flush() { this.send({ t: 'i', e: this.epoch, to: this.s.tick, c: this.batch }); this.batch = []; this.sent = this.s.tick; }

  newTurn() {
    this.sent = this.s.tick;
    this.onTurn?.();
    if (!this.online) return;
    const h = this.sim.hash();
    this.check(this.turn, h, 'a');
    this.send({ t: 'h', e: this.epoch, n: this.turn, h });
  }
  check(n, h, who) {
    const o = this.hashes.get(n) || {}; o[who] = h; this.hashes.set(n, o);
    if (o.a && o.b) { this.hashes.delete(n); if (o.a !== o.b) this.onDesync?.(n); }
  }
  receive(m) {
    if (m.e !== this.epoch) return;
    if (m.t === 'i' && Number.isFinite(m.to) && Array.isArray(m.c)) {
      this.auth = Math.max(this.auth, m.to);
      for (const x of m.c) if (Array.isArray(x) && Array.isArray(x[1])) this.inbox.set(x[0], x[1]);
    } else if (m.t === 'h') this.check(m.n, m.h, 'b');
  }

  /** Advances by real time. Returns true while waiting for the other tablet. */
  advance(dt) {
    this.acc = Math.min(this.acc + dt * 60, 8);
    let n = Math.floor(this.acc); this.acc -= n;
    const behind = this.auth - this.s.tick;
    if (this.online && !this.mine && this.s.phase !== 'settle' && behind > 26) n += behind > 150 ? 8 : 1;
    let stuck = false;
    while (n-- > 0) if (!this.tick()) { stuck = true; break; }
    return stuck && this.s.phase !== 'over';
  }
  snapshot(epoch) {
    this.epoch = epoch; this.inbox.clear(); this.batch = []; this.queue = []; this.hashes.clear();
    this.auth = this.sent = this.s.tick;
    return { cfg: this.sim.cfg, s: this.sim.save(), e: epoch };
  }
}
