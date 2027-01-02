// Zeichnet, was es nur auf Planet Zorp gibt (Regeln in zorp.js). v ist die Ansicht aus render.js.
import * as art from './art.js';
import { ZORP } from './zorp.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Ringplanet und Mond am Himmel, in Bildschirmpunkten. */
export function planets(v, cx) {
  if (!art.images.zorp) return; const c = v.c, { w, h } = v, down = (v.sink ?? 0) * h * 0.3; c.save(); c.globalAlpha = 0.8;
  c.save(); c.translate(w * 0.36 - (cx * 0.004) % (w * 0.05), h * 0.27 + down); c.rotate(Math.sin(v.t * 0.1) * 0.02); art.sprite(c, 'ringplanet', h * 0.44 / 300); c.restore();
  c.translate(w * 0.58, h * 0.13 + down); art.sprite(c, 'mond', h * 0.13 / 120); c.restore();
}

/** Tunnel, Planeten, Aliens auf der Piste und der Wurm; alles hinter dem Fahrer. */
export function zorpThings(v, game, cx, vw) {
  const w = game.world, c = v.c, t = v.t, z = game.zorp; if (!art.images.zorp) return; const seen = (x, m = 160) => x > cx - m && x < cx + vw + m, tilt = x => Math.atan(w.slopeAt(x));
  if (z.worm && z.worm.phase !== 'beben' && art.images.wurm) worm(v, game, cx, vw);
  if (z.worm?.phase === 'beben' && v.dt) for (let i = 0; i < 2; i++) { const x = game.rider.x + (Math.random() - 0.3) * 420, y = w.groundAt(x); if (y != null) v.add(x, y, (Math.random() - 0.5) * 120, -140 - Math.random() * 260, 0.6, 4 + Math.random() * 6, 'snow', 700); }
  for (const o of w.toys ?? []) {
    if ((o.x0 ?? o.x) > cx + vw + 300) break;
    if (o.kind === 'kopf' && o.x1 > cx - 200) tunnel(v, w, o, cx, vw);
    if (o.kind === 'blob' && !o.got && seen(o.x)) { const q = Math.abs(Math.sin(t * 5 + o.x)), s = 1 + (0.5 - q) * 0.16; v.at(o.x, o.y + 2 - q * 20, () => art.sprite(c, `blob${o.c}`, 1.15 * s, 1.15 * (2 - s)), tilt(o.x) * 0.6); }
    if (o.kind === 'orbit' && seen(o.x, 260)) {
      const me = z.mode === 'orbit' && z.o === o, R = ZORP.orbit.r, [a, b] = ZORP.orbit.good; c.save(); c.translate(o.x, o.y); c.lineCap = 'round';
      c.globalAlpha = o.used && !me ? 0.25 : 0.7; c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.setLineDash([5, 13]); c.lineDashOffset = t * 40; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      if (me) for (const [col, lw] of [['#3a2130', 17], [z.green ? '#9dffa6' : '#58d96a', 10]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(0, 0, R + 16, Math.PI / 2 - b, Math.PI / 2 - a); c.stroke(); }
      const q = me ? 1 + 0.07 * Math.exp(-z.t * 5) * Math.cos(z.t * 24) : 1; c.rotate(Math.sin(t * 0.7 + o.i) * 0.12); art.sprite(c, `planet${o.i % 2}`, 0.92 * q); c.restore();
      if (me && z.green) v.tag(o.x, o.y - R - 44, 'Jetzt tippen!', '#7dff8a', 30); else if (!o.used && o.i === 0) v.tag(o.x, o.y - R - 20 + Math.sin(t * 7) * 6, '▼', '#ffe066', 32);
    }
  }
}

/** Umkehr-Tunnel: schwebende Felsdecke mit Leuchtkante, darunter ein Kraftfeld; Kristalle stehen unten und hängen oben. */
function tunnel(v, w, o, cx, vw) {
  const c = v.c, t = v.t, H = ZORP.kopf.high, a = Math.max(o.x0 - 10, cx - 60), b = Math.min(o.x1 + 10, cx + vw + 60), up = x => (w.groundAt(x) ?? 0) - H, line = f => { for (let x = a; x < b; x += 24) c.lineTo(x, f(x)); c.lineTo(b, f(b)); };
  c.save(); c.beginPath(); line(x => up(x) + H + 2); for (let x = b; x > a; x -= 24) c.lineTo(x, up(x)); c.lineTo(a, up(a)); c.closePath(); c.fillStyle = 'rgba(58,30,112,.5)'; c.fill(); c.clip();
  for (let i = Math.floor(a / 150); i * 150 < b + 150; i++) { const x = i * 150 + 30 * Math.sin(i * 7.3), s = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i * 2.1)), g = up(x) + 50 + (i * 73 % 150); c.globalAlpha = s * 0.8; c.fillStyle = ['#8df6ff', '#ff9df0', '#fff3a6'][((i % 3) + 3) % 3]; c.beginPath(); c.arc(x, g + Math.sin(t + i) * 12, 3.4, 0, TAU); c.fill(); }
  c.globalAlpha = 1; c.restore(); c.save(); c.lineJoin = 'round';
  const top = x => up(x) - 62 - 20 * Math.sin(x * 0.013) - 12 * Math.sin(x * 0.031), end = x => clamp(Math.min(x - o.x0 + 10, o.x1 + 10 - x) / 150, 0, 1), high = x => up(x) - (up(x) - top(x)) * Math.sqrt(end(x));
  c.beginPath(); line(up); for (let x = b; x > a; x -= 24) c.lineTo(x, high(x)); c.lineTo(a, high(a)); c.closePath(); const g = c.createLinearGradient(0, up(a) - 90, 0, up(b)); g.addColorStop(0, '#7a5a9e'); g.addColorStop(1, '#3f2a63'); c.fillStyle = g; c.fill(); c.strokeStyle = '#2b1842'; c.lineWidth = 4; c.stroke();
  c.beginPath(); line(x => high(x) + 3); c.strokeStyle = '#efe4ff'; c.lineWidth = 15; c.lineCap = 'round'; c.stroke();
  for (const [lw, al] of [[14, 0.22], [5, 0.95]]) { c.globalAlpha = al; c.strokeStyle = '#7df3ff'; c.lineWidth = lw; c.beginPath(); line(x => up(x) + 1); c.stroke(); } c.globalAlpha = 1; c.restore();
  for (const s of o.spikes) { if (s.x < cx - 80 || s.x > cx + vw + 80) continue; const k = Math.atan(w.slopeAt(s.x)), q = s.hit ? clamp(1 - s.age * 3, 0, 1) : 1; if (!q) continue; c.globalAlpha = q; v.at(s.x, up(s.x) + (s.side ? 0 : H + 4), () => { c.scale(1, s.side ? -1 : 1); art.sprite(c, 'zacken', 0.9 + (1 - q) * 0.5); }, k); c.globalAlpha = 1; }
}

/** Der Wurm: Schwanz, Glieder und Kopf auf seiner Wellenbahn; was unter der Piste liegt, verdeckt der Schnee. */
function worm(v, game, cx, vw) {
  const z = game.zorp, k = z.worm, c = v.c, w = game.world, at = k.at ?? game.rider.x, grow = k.phase === 'ride' ? clamp(k.t / 0.5, 0, 1) : 1, mid = x => z.back(x) + 50 + (1 - grow) * 260, tip = at + 300 * grow; c.save();
  c.beginPath(); c.moveTo(cx - 300, -1e5); for (let x = cx - 300; x < cx + vw + 300; x += 24) c.lineTo(x, (w.groundAt(x) ?? z.back(x) + 300) + 8); c.lineTo(cx + vw + 300, -1e5); c.closePath(); c.clip();
  const turn = x => Math.atan((mid(x + 10) - mid(x - 10)) / 20), tail = tip - 9 * 84; v.at(tail + 20, mid(tail + 20), () => art.sprite(c, 'wurm2', 0.8), turn(tail));
  for (let i = 8; i >= 1; i--) { const x = tip - i * 84; v.at(x, mid(x), () => art.sprite(c, 'wurm1', 0.84), turn(x)); }
  v.at(tip - 30, mid(tip - 30), () => art.sprite(c, 'wurm0', 0.92, 0.92), turn(tip) * 0.7 + Math.sin(v.t * 4) * 0.03); c.restore();
  if (v.dt) for (let i = -8; i < 3; i++) { const x = at + i * 84, y = w.groundAt(x); if (y != null && Math.abs(mid(x) - y) < 70 && Math.random() < 0.3) v.add(x, y - 4, (Math.random() - 0.5) * 200, -120 - Math.random() * 200, 0.5, 4 + Math.random() * 6, 'snow', 700); }
}

/** Der Alien-Turm auf dem Kopf; wackelt und federt, wenn einer dazukommt. */
export function tower(v, game) {
  const z = game.zorp, r = game.rider, c = v.c, n = z.stack.length; if (!n || !art.images.zorp || ['dead', 'crash'].includes(r.state)) return; const spring = Math.exp(-z.age * 6) * Math.cos(z.age * 26);
  v.at(r.x, r.y - 30, () => { c.translate(4, r.mount ? -98 : -36); for (let i = 0; i < n; i++) { const lean = Math.sin(v.t * 4 - i * 0.5) * 0.05 * i; c.save(); c.translate(lean * 34, -i * ZORP.blob.each * (1 - spring * 0.14)); c.rotate(lean); art.sprite(c, `blob${z.stack[i]}`, 0.82 * (1 + spring * 0.14), 0.82 * (1 - spring * 0.2)); c.restore(); } }, r.angle);
}
