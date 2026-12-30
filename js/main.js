import { View, GRAPHICS, graphics, warm } from './view.js';
import { shakes, SHAKES } from './camera.js';
import { Match } from './match.js';
import { Link } from './net.js';
import { Bot, LEVELS, LEVEL_IDS } from './bot.js';
import { Sim } from './sim/sim.js';
import { MAPS, MAP_IDS, makeMap } from './sim/maps.js';
import { Terrain } from './sim/terrain.js';
import { WEAPONS, CORE, ROLES, ROLE_IDS, DEFAULT_TEAM, RULES } from './sim/data.js';
import { GEAR } from './sim/gear/index.js';
import { CARS } from './sim/vehicles/index.js';
import { iconURL, drawHamster, paintTerrain, paintSky, TEAM } from './art.js';
import { SFX, wake, muted, setMuted } from './sound.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
/** Matches from another version of the rules cannot be continued, so each version keeps its own saves. */
const SAVE = `hh${RULES.version}.`;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(SAVE + k)); } catch { return null; } },
  set(k, v) { try { if (v === null) localStorage.removeItem(SAVE + k); else localStorage.setItem(SAVE + k, JSON.stringify(v)); } catch { /* storage is optional */ } },
};
/** In the room settings only: the host's tablet picks a map when the match starts. */
const ANY = 'random';
const TIMES = [20, 30, 45, 60, 90];
const stage = $('stage');

// ---- shared state ----------------------------------------------------------------

const names = ['Red Cheeks', 'Blue Whiskers'];
const savedTeams = store.get('teams');
const cfg = { map: 'bigkitchen', size: 4, time: 45, seed: 1, close: true, level: 'normal', ...cleanOptions(store.get('cfg') || {}) };
const teams = [0, 1].map((t) => cleanTeam(savedTeams?.[t], t));
let versus = false; // choosing a match against the bot
let match = null; let view = null; let link = null; let online = null; // online: {host, me, ready, theirs, started}
const ui = { mine: false, power: 0, angle: 0, fuse: 3, charge: 0, steer: -9, aim: 300, key: '' };

function cleanTeam(v, t) {
  const roles = Array.isArray(v?.roles) ? v.roles.filter((r) => ROLE_IDS.includes(r)) : [];
  return { name: String(v?.name || names[t]).slice(0, 16), roles: DEFAULT_TEAM.map((d, i) => roles[i] || d) };
}
function cleanOptions(v) {
  const o = {};
  if (v?.map === ANY || MAP_IDS.includes(v?.map)) o.map = v.map;
  if (typeof v?.close === 'boolean') o.close = v.close;
  if (Number.isInteger(v?.size) && v.size >= 1 && v.size <= 8) o.size = v.size;
  if (TIMES.includes(v?.time)) o.time = v.time;
  if (Number.isInteger(v?.seed)) o.seed = v.seed;
  if (LEVEL_IDS.includes(v?.level)) o.level = v.level;
  return o;
}
const cleanCfg = (v) => { const c = { map: 'meadow', size: 4, time: 45, seed: 1, close: true, ...cleanOptions(v), teams: [0, 1].map((t) => cleanTeam(v?.teams?.[t], t)), ...(v?.bot === true && { bot: true }) }; if (c.map === ANY) c.map = 'meadow'; return c; };
/** The settings both tablets share. */
const options = () => ({ map: cfg.map, size: cfg.size, time: cfg.time, close: cfg.close });
/** Never the same map twice in a row. */
function anyMap() { const last = store.get('last'); const list = MAP_IDS.filter((id) => id !== last); return list[Math.floor(Math.random() * list.length)]; }

function show(name) {
  for (const s of ['home', 'setup', 'hud']) $(s).hidden = s !== name;
  document.body.classList.toggle('playing', name === 'hud');
  if (name === 'home') home();
}

// ---- pictures for buttons -----------------------------------------------------------

const faces = new Map();
function face(role, team) {
  const k = role + team;
  if (!faces.has(k)) {
    const c = el('canvas', { width: 120, height: 120 }); const x = c.getContext('2d');
    x.translate(60, 86); drawHamster(x, { role, team, scale: 2.75, items: 1, t: 0 }); faces.set(k, c.toDataURL());
  }
  return faces.get(k);
}
const thumbs = new Map();
function thumb(id) {
  const m = MAPS[id]; const sim = new Sim({ map: id, seed: 7, size: 1, time: 30, teams: [0, 1].map((t) => cleanTeam(null, t)) }); const T = sim.T; const land = paintTerrain(T, m.theme, m.big ? 10 : 6);
  const c = el('canvas', { width: 400, height: 200 }); const x = c.getContext('2d');
  paintSky(m.theme, 400, 200).forEach((l) => x.drawImage(l, 0, 0));
  const z = 400 / T.w; const y = 200 - T.h * z;
  if (m.back) { x.save(); x.translate(0, y); x.scale(z, z); m.back(x, { time: 0, sim }); x.restore(); }
  x.drawImage(land, 0, y, 400, T.h * z);
  thumbs.set(id, c.toDataURL('image/jpeg', 0.8));
}
function loadThumbs(i = 0) {
  if (i >= MAP_IDS.length) return;
  const id = MAP_IDS[i];
  if (!thumbs.has(id)) thumb(id);
  const slot = document.querySelector(`[data-map="${id}"] i`);
  if (slot) slot.replaceWith(el('img', { src: thumbs.get(id), alt: '' }));
  if (!$('setup').hidden) setTimeout(() => loadThumbs(i + 1), 0);
}

// ---- home ------------------------------------------------------------------------------

let scene = null;
function home() {
  const saved = store.get('save'); const room = store.get('room');
  $('b-resume').hidden = !saved;
  $('b-rejoin').hidden = !(room && Date.now() - room.at < 45 * 60e3);
  if (!$('b-rejoin').hidden) $('b-rejoin').textContent = `Rejoin room ${room.code}`;
  document.querySelector('#home nav').dataset.busy = '';
}
function drawHome(t) {
  const d = Math.min(devicePixelRatio || 1, 2); const w = innerWidth; const h = innerHeight; const c = stage.getContext('2d');
  if (stage.width !== Math.round(w * d) || stage.height !== Math.round(h * d)) { stage.width = Math.round(w * d); stage.height = Math.round(h * d); }
  if (!scene) { const T = new Terrain(1100, 900); for (let x = 0; x < T.w; x++) T.rect(x, 300 + Math.sin(x / 105) * 26 + Math.sin(x / 33) * 5, 1, 700); scene = { sky: paintSky('meadow', 1280, 720), land: paintTerrain(T, 'meadow') }; const top = (x) => { let y = 0; while (y < T.h && !T.solid(x, y)) y++; return y; }; scene.top = top; }
  c.setTransform(d, 0, 0, d, 0, 0);
  const k = Math.max(w / 1280, h / 720); for (const l of scene.sky) c.drawImage(l, w - 1280 * k, 0, 1280 * k, 720 * k);
  const z = Math.max(w / 760, 1.05); const x0 = 20; const y0 = 330 - (h * (w < h ? 0.52 : 0.8)) / z;
  c.save(); c.scale(z, z); c.translate(-x0, -y0); c.drawImage(scene.land, 0, 0);
  const cast = [['gunner', 0, 70, 'bazooka', 0.5], ['medic', 0, 160, null, 0], ['guard', 0, 250, 'bat', 0.3], ['scout', 1, 345, 'grenade', 2.6], ['engineer', 1, 435, 'shovel', 2.8]];
  cast.forEach(([role, team, x, weapon, aim], i) => { c.save(); c.translate(x, scene.top(x) - 21 - Math.max(0, Math.sin(t * 2.4 + i * 1.7)) * 7); drawHamster(c, { role, team, weapon, aim: team ? Math.PI - aim : aim, face: team ? -1 : 1, items: i % 4, t, k: i, scale: 2, blink: (t + i * 0.8) % 3.6 < 0.13 }); c.restore(); });
  c.restore();
}

// ---- setup and lobby ----------------------------------------------------------------------

function editable(t) { return !online || t === online.me; }
function openSetup() {
  show('setup'); setTimeout(warm, 400);
  const host = !online || online.host;
  $('setup-title').textContent = online ? 'Online game' : versus ? 'Against the bot' : 'One tablet';
  $('levels').hidden = !versus;
  $('level').replaceChildren(...LEVEL_IDS.map((id) => { const b = el('button', { className: 'small', textContent: LEVELS[id].name }); b.dataset.level = id; b.onclick = () => { cfg.level = id; SFX.tap(); changed(); }; return b; }));
  $('maps').replaceChildren(...MAP_IDS.map((id) => {
    const b = el('button', { className: 'map', disabled: !host }, thumbs.has(id) ? el('img', { src: thumbs.get(id), alt: '' }) : el('i'), el('span', { textContent: MAPS[id].name }), MAPS[id].big ? el('em', { textContent: 'Big map' }) : '');
    b.dataset.map = id; b.onclick = () => { cfg.map = id; SFX.tap(); changed(); };
    return b;
  }));
  const any = el('button', { className: 'map' }, el('div', { className: 'any', textContent: '?' }), el('span', { textContent: 'Random map' })); any.dataset.map = ANY; any.onclick = () => { cfg.map = ANY; SFX.tap(); changed(); };
  $('maps').prepend(any);
  setTimeout(loadThumbs, 60);
  refresh();
  document.querySelector(`[data-map="${cfg.map}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function changed() {
  store.set('cfg', { ...options(), level: cfg.level }); store.set('teams', teams);
  if (online) { online.ready = false; if (online.host) sendCfg(); sendMe(); }
  refresh();
}
function refresh() {
  if ($('setup').hidden) return;
  const host = !online || online.host;
  for (const b of document.querySelectorAll('[data-level]')) b.setAttribute('aria-pressed', b.dataset.level === cfg.level);
  $('level-text').textContent = LEVELS[cfg.level].text;
  $('b-close').textContent = cfg.close ? 'On' : 'Off'; $('b-close').setAttribute('aria-pressed', cfg.close); $('b-close').disabled = !host;
  $('size').textContent = cfg.size; $('time').textContent = cfg.time;
  for (const b of document.querySelectorAll('.step button')) b.disabled = !host;
  for (const b of document.querySelectorAll('.map')) { b.disabled = !host && b.dataset.map !== cfg.map; b.setAttribute('aria-pressed', b.dataset.map === cfg.map); }
  $('map-text').textContent = cfg.map === ANY ? 'A surprise. The map is picked when the match starts.' : MAPS[cfg.map].text || 'A quick map for a short game.';
  const editing = document.activeElement?.closest?.('.squad input');
  if (!editing) $('teams').replaceChildren(...[0, 1].map(squad));
  const s = $('b-start'); const n = $('net');
  if (!online) { n.textContent = ''; s.textContent = 'Start'; s.disabled = false; return; }
  n.replaceChildren('Room ', el('b', { textContent: online.code }), online.here ? (online.theirs?.ready ? `${teams[1 - online.me].name} is ready` : `${teams[1 - online.me].name} is choosing a team`) : online.fail || (online.host ? 'Give this code to the other player' : 'Looking for the other player'));
  s.textContent = online.host ? 'Start' : online.ready ? 'Ready!' : "I'm ready";
  s.disabled = !online.here || (online.host && !online.theirs?.ready);
}
const botName = () => `${LEVELS[cfg.level].name} bot`;
function squad(t) {
  const can = editable(t); const robot = versus && t === 1; const box = el('div', { className: `squad t${t}` });
  const name = el('input', { value: robot ? botName() : teams[t].name, maxLength: 16, disabled: !can || robot, ariaLabel: 'Team name' });
  name.id = `team-${t}`; name.oninput = () => { teams[t].name = name.value || names[t]; store.set('teams', teams); }; name.onblur = () => setTimeout(changed, 0); name.onkeydown = (e) => { if (e.key === 'Enter') name.blur(); };
  const slots = el('div', { className: 'slots' });
  for (let i = 0; i < cfg.size; i++) {
    const r = teams[t].roles[i];
    const b = el('button', { className: 'slot', disabled: !can }, el('img', { src: face(r, t), alt: '' }), ROLES[r].name); b.onclick = () => pickRole(t, i); slots.append(b);
  }
  box.append(name, slots, el('p', { textContent: robot ? 'The bot plays this team. You may change its roles.' : can ? 'Tap a hamster to change its role.' : 'The other player chooses this team.' }));
  return box;
}
function pickRole(t, i) {
  const list = el('div', { className: 'roles' });
  for (const r of ROLE_IDS) {
    const R = ROLES[r];
    const b = el('button', { className: teams[t].roles[i] === r ? 'on' : '' }, el('img', { src: face(r, t), alt: '' }), el('span', {}, el('b', { textContent: `${R.name}, ${R.hp} health` }), `${R.perk} Special: ${WEAPONS[R.sig].name}. ${WEAPONS[R.sig].text}`));
    b.onclick = () => { teams[t].roles[i] = r; closeModal(); changed(); }; list.append(b);
  }
  modal('Choose a role', list, [['Cancel', closeModal]]);
}

function modal(title, body, buttons) {
  const row = el('div', { className: 'row' }); for (const [t, f, c = 'cream'] of buttons) { const b = el('button', { className: `big ${c}`, textContent: t }); b.onclick = f; row.append(b); }
  $('modal').firstElementChild.replaceChildren(el('h2', { textContent: title }), body, row); $('modal').hidden = false; $('modal').firstElementChild.scrollTop = 0;
}
function closeModal() { $('modal').hidden = true; }
function howTo() {
  const ul = el('ul'); for (const t of [
    'Play a friend online or on one tablet, or practise against the bot on four levels.',
    'Knock out every hamster on the other team. Falling in the water counts.',
    'On your turn, first tap which hamster to use. The same one cannot go twice in a row.',
    'Walk with the arrows. Jump while walking to go far, or while standing to go high.',
    'Drag near your hamster to aim. Hold Fire for more power and let go to shoot.',
    'Drag anywhere else to look around, and pinch to zoom.',
    'The close-up camera keeps the view near the hamster that plays. You can look further while you place an air strike or another far target. It is switched on or off before the match, for both players.',
    'You get one attack per turn, then five seconds to hide. Digging does not count as an attack.',
    'Big maps have working parts. Stand on a pipe or a toaster and a button appears to use it, twice per turn.',
    'Fire burns each hamster once per turn. It also burns planks, sets off barrels and makes popcorn foam explode.',
    'Poison gas hurts everyone inside it after each turn. The wind moves the cloud, and it is gone after three turns.',
    'Walk up to a tank, car, boat or helicopter and press the yellow button to climb in. Each turn it gets a full tank of fuel.',
    'A vehicle takes the damage for the hamster inside, until it blows up. Tanks, boats and helicopters carry a few shots for the whole match. A car hurts by driving into enemies.',
    'In a helicopter the up and down arrows fly, and dragging aims the gun. Land before the fuel runs out, and never over water.',
    'Drag to steer a Flying Bomb while it flies.',
    'Your team also shares a few special weapons. Each has a limited number of uses, and the biggest ones unlock after a few rounds.',
    'The up and down arrows aim higher and lower. Tap for small steps, or hold to go faster.',
    'Everyone has the rocket launcher, frag grenade, trench club and shovel. Each role also has its own special move.',
    'Cheeks hold three extra items. Full cheeks slow you down, and a beaten hamster drops them all.',
    'End your turn beside a full snack bowl to get a free item. The golden bowl in the middle has the best ones.',
    'The small arrows under the wind show the next three turns.',
    `From round ${RULES.suddenRound} the water rises.`]) ul.append(el('li', { textContent: t }));
  modal('How to play', ul, [['Got it', closeModal, 'red']]);
}

// ---- online ------------------------------------------------------------------------------------

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function goOnline(host, code) {
  leave(); versus = false;
  online = { host, me: host ? 0 : 1, code, here: false, ready: false, theirs: null, epoch: 0, parts: null };
  link = new Link({ code, host, onMessage: hear, onPeer: met, onStatus: (up) => { if (online) { online.here = up; if (!up) online.ready = false; if (match) notice(); refresh(); } },
    onOld: (mine) => { if (online && !online.here) { online.fail = mine ? 'This tablet has an older copy of the game. Refresh the page.' : 'The other tablet has an older copy of the game. Refresh the page there.'; refresh(); } } });
  const mine = online; if (!host) setTimeout(() => { if (online === mine && !online.here && !online.fail) { online.fail = 'Still looking. Check the letters, and refresh the page on both tablets.'; refresh(); } }, 20000);
  link.open().catch(() => { if (online) { online.fail = window.claude ? 'Could not connect. Here, both players must be signed in to Claude and invited to this page.' : 'Could not connect. Check the internet and try again.'; refresh(); } });
  openSetup();
}
const sendCfg = () => link?.send({ t: 'cfg', cfg: options() });
const sendMe = () => online && link?.send({ t: 'me', team: teams[online.me], ready: online.ready });
function met() {
  if (!online) return;
  online.here = true;
  if (match) { sendMatch(); return; }
  // If both pressed Create (or both Join) with one code, settle who is host.
  if (link.peerHost === online.host) { online.host = link.sid < link.peer; online.me = online.host ? 0 : 1; }
  if (online.host) sendCfg();
  sendMe(); openSetup();
}
function sendMatch() {
  online.epoch++;
  const text = btoa(unescape(encodeURIComponent(JSON.stringify({ ...match.snapshot(online.epoch), you: 1 - online.me }))));
  const n = Math.ceil(text.length / 2600); for (let i = 0; i < n; i++) link.send({ t: 'sn', i, n, d: text.slice(i * 2600, (i + 1) * 2600) });
}
function hear(m) {
  if (!online || !m || typeof m !== 'object') return;
  switch (m.t) {
    case 'cfg': if (!online.host && !match) { Object.assign(cfg, cleanOptions(m.cfg)); online.ready = false; refresh(); } break;
    case 'me': if (!match) { teams[1 - online.me] = cleanTeam(m.team, 1 - online.me); online.theirs = { ready: !!m.ready }; refresh(); } break;
    case 'start': if (!online.host) begin({ cfg: cleanCfg(m.cfg), me: online.me }); break;
    case 'i': case 'h': match?.receive(m); break;
    case 'sn': {
      if (!Number.isInteger(m.n) || m.n < 1 || m.n > 60 || !(m.i >= 0 && m.i < m.n)) return;
      if (m.i === 0 || !online.parts) online.parts = [];
      online.parts[m.i] = String(m.d);
      if (m.i !== m.n - 1) return;
      const o = JSON.parse(decodeURIComponent(escape(atob(online.parts.join(''))))); online.parts = null;
      online.epoch = o.e; online.me = o.you === 0 ? 0 : 1; online.host = online.me === 0;
      begin({ cfg: cleanCfg(o.cfg), saved: o.s, me: online.me, epoch: o.e }); break;
    }
    case 'resync': if (online.me === 0 && match) sendMatch(); break;
    case 'lobby': toLobby(); break;
    case 'bye': online.left = true; if (match) notice(); break;
  }
}
function toLobby() { match = view = null; closeModal(); online.ready = false; online.theirs = null; store.set('room', null); openSetup(); if (online.host) sendCfg(); sendMe(); }
function leave() { if (link) { const l = link; if (online?.here) l.send({ t: 'bye' }); link = null; setTimeout(() => l.close(), 300); } online = null; }

// ---- match -------------------------------------------------------------------------------------

function begin({ cfg: c, saved, me = -1, epoch = 0 }) {
  closeModal();
  const bot = c.bot && !online ? new Bot(c.level) : null; if (bot) me = 0;
  match = new Match({ cfg: c, saved, me, epoch, bot, send: (o) => link?.send(o) });
  match.onTurn = () => { if (!online) store.set('save', match.s.phase === 'over' ? null : { cfg: c, s: match.sim.save() }); else store.set('room', { code: online.code, at: Date.now() }); };
  match.onDesync = () => { if (online.me === 0) sendMatch(); else link.send({ t: 'resync' }); };
  if (online) store.set('room', { code: online.code, at: Date.now() });
  show('hud'); view = new View(stage, match.sim); ui.key = ''; const mini = $('mini'); mini.hidden = !view.map.big; mini.width = 480; mini.height = Math.round((480 * match.sim.T.h) / match.sim.T.w); ui.over = false; roster(); newTurn(); notice(); if (!online) match.onTurn();
}
function newTurn() {
  const s = match.s; ui.charge = 0; ui.power = 0; ui.aim = s.aim; arsenal(false);
  const name = match.sim.cfg.teams[s.team].name;
  banner(match.me < 0 ? `${name}, your turn!` : s.team === match.me ? 'Your turn!' : `${name} is playing`);
}
let bannerTimer;
function banner(t, ms = 1700) { const b = $('banner'); b.textContent = t; b.classList.add('on'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('on'), ms); }
function notice() {
  const n = $('notice'); const t = !online || match?.s.phase === 'over' ? '' : online.left ? 'The other player left the game.' : !online.here ? `Connection lost. Waiting for the other player. They can rejoin with code ${online.code}.` : '';
  n.textContent = t; n.hidden = !t;
}
function roster() {
  for (const t of [0, 1]) {
    $(`n${t}`).textContent = match.sim.cfg.teams[t].name;
    $(`r${t}`).replaceChildren(...match.s.hams.filter((h) => h.team === t).map((h) => {
      const b = el('button', { ariaLabel: `${h.name}, ${ROLES[h.role].name}` }, el('img', { src: face(h.role, t), alt: '' })); b.dataset.ham = h.id;
      b.onclick = () => { if (match.mine && match.sim.canPick(h.id)) { match.input('s', h.id); SFX.tap(); } else { const q = match.s.hams[h.id]; if (!q.dead) { view.manual = 1; view.cam.x = q.x; view.cam.y = q.y; } } }; return b;
    }));
  }
}
const arrow = (w) => { const n = Math.abs(w) * 5 + 6; return `<svg viewBox="0 0 70 20" style="${w < 0 ? 'transform:scaleX(-1)' : ''}">${w ? `<path d="M${35 - n / 2} 7h${n - 8}V1l13 9-13 9v-6H${35 - n / 2}z"/>` : '<circle cx="35" cy="10" r="5"/>'}</svg>`; };

/** Copies the match state into the page, only when something changed. */
function hud() {
  const { sim, s } = match; const h = sim.active; const mine = match.mine; const sec = Math.max(0, Math.ceil(s.timer / 60));
  const car = sim.carOf(h); const heli = !!car && !!CARS[car.kind].flies;
  const key = [s.tick >> 4, h.in, car?.ammo, s.weapon, s.phase, s.active, mine, h.items.length, h.cd, ui.fuse, ui.angle, s.locked, !!s.rope, s.moved, s.pilot, s.rides, !!s.ride, ui.flip, view.target?.x].join();
  if (key === ui.key) return; ui.key = key;
  const clock = $('clock'); const show = s.phase === 'play' || s.phase === 'retreat' ? sec : '–';
  if (clock.textContent !== String(show)) { clock.textContent = show; if (mine && s.phase === 'play' && sec <= 5) SFX.clock(); }
  clock.className = s.phase === 'retreat' || sec <= 10 ? 'hot' : '';
  const w = s.winds.join(); if (ui.wind !== w) { ui.wind = w; $('wind').innerHTML = s.winds.map(arrow).join(''); $('wind').ariaLabel = `Wind ${s.winds[0]}, then ${s.winds.slice(1).join(', ')}`; }
  $('round').textContent = s.pilot ? (mine ? 'Drag to steer' : 'In the air') : s.phase === 'retreat' ? 'Run and hide!' : s.round >= RULES.suddenRound ? 'Water is rising' : `Round ${s.round}`;
  for (const t of [0, 1]) {
    const all = s.hams.filter((x) => x.team === t); $(`h${t}`).style.width = `${(100 * all.reduce((a, x) => a + x.hp, 0)) / all.reduce((a, x) => a + x.max, 0)}%`;
    $(`n${t}`).parentElement.classList.toggle('on', s.team === t);
  }
  for (const b of document.querySelectorAll('.roster button')) { const x = s.hams[b.dataset.ham]; b.className = x.dead ? 'dead' : x.id === s.active ? 'act' : mine && sim.canPick(x.id) ? 'can' : ''; }
  $('pads').classList.toggle('off', !mine);
  const W = WEAPONS[s.weapon]; const btn = $('p-weapon');
  if (btn.dataset.w !== s.weapon) { btn.dataset.w = s.weapon; btn.firstElementChild.src = iconURL(s.weapon); }
  btn.lastElementChild.textContent = s.weapon === 'shovel' ? `${W.name} (${s.digs})` : s.locked && W.shots ? `${W.name} (${W.shots - s.shots})` : car ? `${W.name} (${car.ammo})` : W.name;
  const aims = mine && s.phase === 'play' && !s.pilot && (W.kind === 'throw' || W.kind === 'aim') && sim.canUse(s.weapon);
  document.querySelector('.reel').hidden = !(s.rope || s.ride || aims || (heli && mine));
  $('p-up').ariaLabel = s.rope ? 'Climb the rope' : s.ride || heli ? 'Fly up' : 'Aim higher'; $('p-down').ariaLabel = s.rope ? 'Slide down the rope' : s.ride || heli ? 'Fly down' : 'Aim lower';
  $('p-jump').textContent = s.rope || s.ride ? 'Let go' : car ? 'Get out' : 'Jump';
  const x = $('p-extra'); const fuse = W.fuse; const plank = s.weapon === 'plank'; x.hidden = !(fuse || plank || W.flip) || s.phase !== 'play'; x.textContent = fuse ? `${ui.fuse} sec` : plank ? 'Rotate' : ui.flip ? '← Left' : 'Right →';
  const f = $('p-fire'); f.textContent = s.pilot || s.ride ? WEAPONS[s.ride?.w || s.weapon].trigger || 'Fire' : W.button || { target: 'Drop', use: 'Use' }[W.kind] || 'Fire';
  f.disabled = !s.pilot && !(s.ride && WEAPONS[s.ride.w].pop) && (!sim.canUse(s.weapon) || (W.kind === 'target' && !view.target));
  const g = mine && sim.usable(); const to = mine && !g && sim.boardable(); const u = $('p-use'); u.hidden = !g && !to; if (g) u.textContent = GEAR[g.kind].label; else if (to) u.textContent = CARS[to.kind].get;
  if (!$('arsenal').hidden && ui.arsenalFor !== arsenalKey()) arsenal(true);
}
const arsenalKey = () => { const s = match.s; const h = match.sim.active; return [s.active, h.in, h.items.join(), h.cd, s.acted, s.weapon, JSON.stringify(s.stock[s.team])].join(); };
function arsenal(open) {
  const a = $('arsenal'); a.hidden = !open || !match.mine; if (a.hidden) return;
  ui.arsenalFor = arsenalKey();
  const { sim, s } = match; const h = sim.active;
  if (h.in) { a.replaceChildren(el('p', { className: 'tip', textContent: `${WEAPONS[s.weapon].text} Get out to use your own weapons.` })); return; }
  const sig = ROLES[h.role].sig; const tip = el('p', { textContent: WEAPONS[s.weapon].text });
  const group = (title, list) => { const g = el('div'); for (const [w, off, note] of list) { const b = el('button', { className: s.weapon === w ? 'on' : '', disabled: off }, el('img', { src: iconURL(w), alt: '' }), note || WEAPONS[w].name); b.onclick = () => { match.input('w', w); view.target = null; SFX.tap(); if (s.weapon === w) arsenal(false); else tip.textContent = WEAPONS[w].text; }; g.append(b); } return [el('h4', { textContent: title }), g]; };
  const wait = h.cd > 0 && !sim.has(h, sig); const special = [[sig, wait, wait ? `Ready in ${h.cd} turn${h.cd > 1 ? 's' : ''}` : '']]; if (h.role === 'engineer') special.push(['plank', s.planks < 1, 'Free plank']);
  const left = s.stock[h.team];
  const team = Object.keys(left).map((w) => { const wait = (WEAPONS[w].after || 0) - s.round + 1; return [w, !left[w] || wait > 0, !left[w] ? `${WEAPONS[w].name}, used up` : wait > 0 ? `${WEAPONS[w].name}, in ${wait} round${wait > 1 ? 's' : ''}` : `${WEAPONS[w].name} ×${left[w]}`]; });
  tip.className = 'tip'; team.sort((a, b) => (WEAPONS[a[0]].after || 0) - (WEAPONS[b[0]].after || 0));
  a.replaceChildren(tip, ...group(`${h.name} always has these`, [...special, ...CORE.map((w) => [w, false])]), ...group(h.items.length ? 'In the cheeks' : 'Cheeks are empty', h.items.map((w) => [w, false])), ...group('Your team shares these', team));
}

function finish() {
  ui.over = true; store.set('save', null); store.set('room', null); notice();
  const s = match.s; const t = s.winner; const body = el('div');
  const alive = s.hams.filter((h) => !h.dead);
  body.append(el('p', { textContent: t === 2 ? 'Nobody is left standing.' : `${alive.map((h) => h.name).join(', ')} made it through ${s.round} rounds.` }));
  const again = () => { if (online) { link.send({ t: 'lobby' }); toLobby(); } else { match = view = null; closeModal(); openSetup(); } };
  setTimeout(() => modal(t === 2 ? "It's a draw!" : match?.bot ? (t === 0 ? 'You win!' : `The ${match.sim.cfg.teams[1].name} wins!`) : `${match?.sim.cfg.teams[t].name || 'You'} win!`, body, [['Play again', again, 'red'], ['Main menu', quit]]), 1500);
}
function quit() { closeModal(); leave(); match = view = null; show('home'); }
function menu() {
  const p = el('p', { textContent: online ? `Room ${online.code}. The clock keeps running.` : 'The match is paused and saved at the start of each turn.' }); ui.pause = !online;
  const back = () => { ui.pause = false; closeModal(); };
  modal('Menu', p, [['Keep playing', back, 'red'], [muted ? 'Sound on' : 'Sound off', () => { setMuted(!muted); menu(); }], [`Graphics: ${graphics()}`, () => { view.setGraphics(GRAPHICS[(GRAPHICS.indexOf(graphics()) + 1) % GRAPHICS.length]); menu(); }], [`Shaking: ${shakes.get()}`, () => { shakes.set(SHAKES[(SHAKES.indexOf(shakes.get()) + 1) % SHAKES.length]); view.shaker.hit(9); menu(); }], ['Full screen', () => { document.documentElement.requestFullscreen?.().catch(() => {}); back(); }], ['How to play', () => { ui.pause = false; howTo(); }], ['End my turn', () => { match.input('e'); back(); }], ['Leave', () => { ui.pause = false; if (online) store.set('room', { code: online.code, at: Date.now() }); quit(); }]]);
}

// ---- touch, mouse and keyboard ---------------------------------------------------------------------

const capture = (n, e) => { try { n.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } };
const fingers = new Map(); let grip = null;
const ham = () => match.sim.active;
function aimAt(px, py) { const [x, y] = view.toWorld(px, py); const h = ham(); const a = Math.atan2(-(y - h.y + 3), x - h.x); ui.aim = (Math.round((a * 1800) / Math.PI) + 3600) % 3600; }
stage.addEventListener('pointerdown', (e) => {
  if (!view) return; capture(stage, e); arsenal(false);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (match.mine && match.s.pilot) { grip = { mode: 'steer', id: e.pointerId }; return; }
  if (fingers.size === 2) { grip = { mode: 'pinch' }; return; }
  const [hx, hy] = view.toScreen(ham().x, ham().y); const near = Math.hypot(e.clientX - hx, e.clientY - hy) < 165; const W = WEAPONS[match.s.weapon];
  grip = { mode: match.mine && match.s.phase === 'play' && near && W.kind !== 'target' && !match.s.rope ? 'aim' : match.s.rope && match.mine ? 'aim' : 'pan', x: e.clientX, y: e.clientY, moved: false };
});
stage.addEventListener('pointermove', (e) => {
  const p = fingers.get(e.pointerId); if (!p || !view) return;
  const ox = p.x; const oy = p.y;
  if (grip?.mode === 'steer') { p.x = e.clientX; p.y = e.clientY; return; }
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()]; const d0 = Math.hypot(a.x - b.x, a.y - b.y); p.x = e.clientX; p.y = e.clientY; const d1 = Math.hypot(a.x - b.x, a.y - b.y);
    view.pan((p.x - ox) / 2, (p.y - oy) / 2); if (d0 > 5) view.pinch(d1 / d0, (a.x + b.x) / 2, (a.y + b.y) / 2); return;
  }
  p.x = e.clientX; p.y = e.clientY; if (!grip) return;
  if (!grip.moved && Math.hypot(p.x - grip.x, p.y - grip.y) < 9) return; grip.moved = true;
  if (grip.mode === 'aim') aimAt(p.x, p.y); else if (grip.mode === 'pan') view.pan(p.x - ox, p.y - oy);
});
const lift = (e) => {
  if (!fingers.delete(e.pointerId) || !view || !grip) return;
  if (grip.mode === 'steer') { if (grip.id === e.pointerId) { grip = null; ui.steer = -1; if (match?.mine && match.s.pilot) match.input('t', -1); } return; }
  if (grip.mode !== 'pinch' && !grip.moved && e.type === 'pointerup' && match.mine) {
    const [x, y] = view.toWorld(e.clientX, e.clientY); const s = match.s;
    const other = s.hams.find((h) => !h.dead && h.id !== s.active && Math.hypot(h.x - x, h.y - y) < 30 && match.sim.canPick(h.id));
    if (other) { match.input('s', other.id); SFX.tap(); } else if (WEAPONS[s.weapon].kind === 'target') { view.target = { x: Math.round(x), y: Math.round(y) }; ui.key = ''; } else if (grip.mode === 'aim') aimAt(e.clientX, e.clientY);
  }
  if (!fingers.size) grip = null; else grip = { mode: 'pinch' };
};
stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift);
stage.addEventListener('wheel', (e) => { if (view) { e.preventDefault(); view.pinch(Math.exp(-e.deltaY * 0.0012), e.clientX, e.clientY); } }, { passive: false });

const held = { left: 0, right: 0, up: 0, down: 0 };
function hold(id, on, off) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (b.disabled) return; capture(b, e); b.classList.add('held'); wake(); on(); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { if (!b.classList.contains('held')) return; b.classList.remove('held'); off?.(t !== 'pointercancel'); });
}
const move = () => { if (match?.mine) { match.input('m', held.right - held.left); match.input('v', held.up - held.down); if (held.left || held.right || held.up || held.down) { view.linger = null; if (held.left || held.right) view.manual = 0; } } };
for (const k of ['left', 'right', 'up', 'down']) hold(`p-${k}`, () => { held[k] = 1; move(); }, () => { held[k] = 0; move(); });
hold('p-jump', () => match?.input('j'));
hold('p-use', () => { match?.input('u'); view.manual = 0; });
$('mini').addEventListener('pointerdown', (e) => { e.preventDefault(); if (!view) return; const b = $('mini').getBoundingClientRect(); view.look(((e.clientX - b.left) / b.width) * match.sim.T.w, ((e.clientY - b.top) / b.height) * match.sim.T.h); });
$('mini').addEventListener('pointermove', (e) => { if (!view || !e.buttons) return; const b = $('mini').getBoundingClientRect(); view.look(((e.clientX - b.left) / b.width) * match.sim.T.w, ((e.clientY - b.top) / b.height) * match.sim.T.h); });
const fireNow = (p) => { const t = view.target || { x: 0, y: 0 }; const w = match.s.weapon; match.input('f', w === 'plank' ? ui.angle : WEAPONS[w].flip ? (ui.flip ? 1800 : 0) : ui.aim, p, ui.fuse, t.x, t.y); ui.charge = 0; ui.power = 0; };
function press() {
  if (match?.mine && (match.s.pilot || match.s.ride)) { match.input('x'); return; }
  if (!match?.mine || !match.sim.canUse(match.s.weapon)) return; arsenal(false);
  const k = WEAPONS[match.s.weapon].kind; if (k === 'throw') { ui.charge = 1; ui.power = 5; } else if (k !== 'target' || view.target) fireNow(100);
}
function letGo(ok) { if (!ui.charge) return; if (ok && match?.mine) fireNow(ui.power); else { ui.charge = 0; ui.power = 0; } }
hold('p-fire', press, letGo);
$('p-weapon').onclick = () => { SFX.tap(); arsenal($('arsenal').hidden); };
$('p-extra').onclick = () => { SFX.tap(); if (match.s.weapon === 'plank') ui.angle = (ui.angle + 450) % 1800; else if (WEAPONS[match.s.weapon].flip) ui.flip = !ui.flip; else ui.fuse = (ui.fuse % 5) + 1; };

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', a: 'left', d: 'right' };
addEventListener('keydown', (e) => {
  if (!view || e.repeat || e.target.closest?.('input') || !$('modal').hidden) return;
  if (KEYS[e.key]) { held[KEYS[e.key]] = 1; move(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { const k = e.key === 'ArrowUp' ? 'up' : 'down'; held[k] = 1; move(); } else if (e.key === 'Enter') match.input('j'); else if (e.key === ' ') press(); else if (e.key === 'e') match.input('u'); else if (e.key === 'q') arsenal($('arsenal').hidden); else if (/^[1-5]$/.test(e.key)) ui.fuse = +e.key; else return;
  e.preventDefault();
});
addEventListener('keyup', (e) => { const k = KEYS[e.key] || { ArrowUp: 'up', ArrowDown: 'down' }[e.key]; if (k && held[k]) { held[k] = 0; move(); } if (e.key === ' ') letGo(true); });
addEventListener('blur', () => { for (const k in held) held[k] = 0; move(); letGo(false); });
addEventListener('pointerdown', wake, { capture: true }); addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => view?.resize());

$('b-local').onclick = () => { leave(); versus = false; openSetup(); };
$('b-bot').onclick = () => { leave(); versus = true; openSetup(); };
$('b-create').onclick = () => goOnline(true, Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => LETTERS[b % LETTERS.length]).join(''));
$('join').onsubmit = (e) => { e.preventDefault(); const c = $('code').value.toUpperCase().replace(/[^A-Z]/g, ''); $('code').blur(); if (c.length === 4) goOnline(false, c); else { $('code').value = ''; $('code').placeholder = '4 English letters'; } };
$('b-rejoin').onclick = () => goOnline(false, store.get('room').code);
$('b-resume').onclick = () => { const v = store.get('save'); try { const c = cleanCfg(v.cfg); versus = !!c.bot; if (c.level) cfg.level = c.level; begin({ cfg: c, saved: v.s }); } catch { store.set('save', null); match = view = null; show('home'); } };
$('b-close').onclick = () => { cfg.close = !cfg.close; SFX.tap(); changed(); };
$('b-how').onclick = howTo; $('b-menu').onclick = menu; $('b-back').onclick = quit;
$('b-start').onclick = () => {
  if (online && !online.host) { online.ready = !online.ready; sendMe(); refresh(); return; }
  const c = { ...options(), map: cfg.map === ANY ? anyMap() : cfg.map, seed: Math.floor(Math.random() * 2 ** 30), teams: teams.map((t) => ({ name: t.name, roles: t.roles.slice() })), ...(versus && { bot: true, level: cfg.level }) };
  if (versus) c.teams[1].name = botName();
  store.set('last', c.map);
  if (online) link.send({ t: 'start', cfg: c }); begin({ cfg: c, me: online ? 0 : -1 });
};
for (const b of document.querySelectorAll('[data-size]')) b.onclick = () => { cfg.size = Math.min(8, Math.max(1, cfg.size + Number(b.dataset.size))); SFX.tap(); changed(); };
for (const b of document.querySelectorAll('[data-time]')) b.onclick = () => { cfg.time = TIMES[Math.min(4, Math.max(0, TIMES.indexOf(cfg.time) + Number(b.dataset.time)))]; SFX.tap(); changed(); };

// ---- the loop ------------------------------------------------------------------------------------------

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!match) { if (stage.style.transform) stage.style.transform = ''; if (!$('home').hidden) drawHome(now / 1000); return; }
  const s = match.s;
  if (match.mine && s.pilot && grip?.mode === 'steer') {
    const p = s.shotsFlying.find((q) => q.id === s.pilot); const f = fingers.get(grip.id);
    if (p && f) {
      const [x, y] = view.toWorld(f.x, f.y); const a = (Math.round((Math.atan2(p.y - y, x - p.x) * 1800) / Math.PI) + 3600) % 3600;
      if (Math.hypot(x - p.x, y - p.y) > 14 && Math.abs(((a - ui.steer + 5400) % 3600) - 1800) > 15) { ui.steer = a; match.input('t', a); }
    }
  } else if (grip?.mode === 'steer' && !s.pilot) { grip = { mode: 'spent' }; ui.steer = -9; }
  if (match.mine && s.phase === 'play') {
    if (ui.charge) { ui.power = Math.min(100, ui.power + dt * 85); }
    const flying = CARS[match.sim.carOf(ham())?.kind]?.flies;
    if ((held.up || held.down) && !s.rope && !s.ride && !flying) {
      // Starts slowly for small corrections, then speeds up. Never tips over backwards.
      ui.lift = Math.min(1, (ui.lift || 0) + dt * 1.3);
      const right = ham().face > 0; const e = right ? ui.aim : 1800 - ui.aim; const up = ((e + 5400) % 3600) - 1800;
      ui.fine = (ui.fine || 0) + (held.up - held.down) * dt * (120 + 900 * ui.lift * ui.lift); const step = Math.trunc(ui.fine); ui.fine -= step;
      const to = Math.max(-890, Math.min(890, up + step)); ui.aim = ((right ? to : 1800 - to) + 3600) % 3600;
    } else ui.lift = 0;
    if (held.left || held.right) { const right = Math.cos((ui.aim * Math.PI) / 1800) >= 0; if (right !== (held.right > held.left)) ui.aim = (1800 - ui.aim + 3600) % 3600; }
    const p = Math.round(ui.power); if ((ui.aim !== s.aim || p !== s.power) && ++ui.wait > 2) { ui.wait = 0; match.input('a', ui.aim, p); }
  } else if (ui.charge) { ui.charge = 0; ui.power = 0; }
  ui.wait ??= 0; ui.mine = match.mine;
  const turn = s.turn; const act = s.active;
  if (!ui.pause) match.advance(dt);
  view.events(match.sim.takeEvents());
  if (match.s.turn !== turn) newTurn(); else if (match.s.active !== act) { ui.aim = match.s.aim; }
  if (!match.mine) ui.aim = match.s.aim;
  hud(); view.draw(dt, ui); if (view.map.big) view.drawMini($('mini'));
  if (match.s.phase === 'over' && !ui.over) finish();
}
show('home'); requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.HH = { get match() { return match; }, get view() { return view; }, ui, Sim, get online() { return online; }, get link() { return link; }, TEAM };
