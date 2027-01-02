// Was es nur auf Planet Zorp gibt: Planeten-Schleuder, Umkehr-Tunnel, Glibber-Aliens zum Stapeln und der Weltraumwurm.
// world.js stellt die Dinge auf die Strecke (toys), hier steht, was sie mit dem Fahrer machen. Wo sie ihn tragen, ist er im Zustand 'roof' und Zorp sein `host`.
export const ZORP = {
  orbit: { r: 92, spin: 3.7, lock: 0.12, turns: 1.9, good: [0.28, 1.42], fly: 0.72, off: { vx: 780, lift: 980 }, coins: 3, all: 8 }, // Abstand vom Planeten, Bogenmaß pro Sekunde, grüner Bereich (0 ist unten, 1,57 rechts)
  kopf: { high: 250, flip: 1250, vx: 600, slow: 320, tall: 58, wide: 34, all: 12 },     // Höhe der Decke, Tempo beim Seitenwechsel; Größe der Kristalle
  blob: { reach: 50, tall: 105, max: 6, all: 15, each: 27 },                            // Glibber: so viele passen auf den Kopf
  wurm: { look: 1.3, vx: 650, time: 4.6, low: 150, swing: 92, wave: 900, jump: 640, g: 1500, off: { vx: 760, lift: 760 }, coins: 15, need: 4600 },
};
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d), smooth = v => v * v * (3 - 2 * v);

export class Zorp {
  constructor(game) { this.game = game; this.stack = []; this.mode = null; this.worm = null; this.age = 9; }
  get free() { const g = this.game, r = g.rider; return g.toys.free && !g.active && !r.floor && !g.over; }
  get on() { return this.game.host === this; }
  get pose() { return this.mode === 'fly' ? 'super' : this.mode === 'wurm' && this.j > 20 ? 'grab' : this.mode === 'kopf' ? 'ride' : 'surf'; }
  get hint() { return this.mode !== 'orbit' && this.t > 3.5 ? '' : { orbit: 'Im grünen Bereich tippen: Schleuder!', kopf: 'Tippen: Decke oder Boden', wurm: 'Tippen: auf dem Wurm springen' }[this.mode] ?? ''; }

  step(dt, from) {
    const g = this.game, r = g.rider, w = g.world; this.age += dt; if (this.worm) this.stepWorm(dt);
    if (this.stack.length && ['crash', 'dead'].includes(r.state)) { g.emit('blobWeg', { n: this.stack.length, kinds: this.stack }); this.stack = []; }
    if (!w.toys?.length || this.on) return;
    for (const o of w.toys) {
      if ((o.x0 ?? o.x) > r.x + 400) break;
      if (o.kind === 'blob') { if (!o.got && Math.abs(o.x - r.x) < ZORP.blob.reach && o.y - r.y < ZORP.blob.tall && o.y - r.y > -60 && ['ground', 'air', 'grind'].includes(r.state)) this.hop(o); continue; }
      if (o.kind === 'orbit') { if (o.i === 0 && !o.used && o.x - 24 > from && o.x - 24 <= r.x && this.free && !r.mount && o.y + ZORP.orbit.r - r.y < 190) this.catch(o); continue; }
      if (o.kind === 'kopf') { if (!o.used && o.x0 > from && o.x0 <= r.x && this.free && !r.mount && g.line(r.x).y - r.y < 190) this.enter(o); continue; }
      if (o.kind === 'wurm' && !o.done && r.x > o.x0 && r.x < o.x1 - ZORP.wurm.need && !this.worm && this.free) { o.done = true; this.worm = { t: 0, phase: 'beben', x: r.x, drop: 0, x1: o.x1 }; g.emit('wurmAhead'); }
    }
  }

  /** Tippen, während Zorp den Fahrer trägt. */
  push() {
    if (this.mode === 'orbit') return this.t > ZORP.orbit.lock ? this.release(false) : undefined;
    if (this.mode === 'kopf') { if (this.game.rider.x < this.o.x1 - 330) { this.side = 1 - this.side; this.game.emit('umkehr', { up: this.side }); } return; }
    if (this.mode === 'wurm' && !this.j) { this.jv = ZORP.wurm.jump; this.j = 0.01; this.game.emit('jump'); }
  }
  ride(dt) { this.t += dt; const r = this.game.rider; r.invuln = Math.max(r.invuln, 0.3); this[{ orbit: 'circle', fly: 'glide', kopf: 'tunnel', wurm: 'worming' }[this.mode]](dt); r.speed = Math.max(200, Math.hypot(r.vx, r.vy)); }
  board(mode) { const g = this.game, r = g.rider; if (r.state === 'air') { if (r.flips) g.scoreFlips(r.flips, false); g.settle(); } this.mode = mode; this.t = 0; g.board2(this); }
  off(vx, vy) { const g = this.game; this.mode = null; g.leave2({ vx, vy }); g.avalanche.x = Math.min(g.avalanche.x, g.rider.x - 750); g.safeUntil = Math.max(g.safeUntil, g.time + 1.5); }
  combo() { const g = this.game; g.mult = Math.min(10, g.mult + 1); g.stats.maxMult = Math.max(g.stats.maxMult, g.mult); g.comboTime = g.comboMax = Math.max(g.comboTime, 5); }

  // ---- Planeten-Schleuder ----
  spot(o, a) { return { x: o.x + Math.sin(a) * ZORP.orbit.r, y: o.y + Math.cos(a) * ZORP.orbit.r }; }
  catch(o, a = -0.25) {
    const r = this.game.rider, p = this.spot(o, a); if (!this.on) this.board('orbit'); this.mode = 'orbit'; this.t = 0; this.o = o; o.used = true; o.age = 0; this.a = a; this.slip = { x: r.x - p.x, y: r.y - p.y }; this.game.emit('orbit', { x: o.x, y: o.y, i: o.i });
  }
  get green() { const v = ((this.a % TAU) + TAU) % TAU; return this.mode === 'orbit' && v >= ZORP.orbit.good[0] && v <= ZORP.orbit.good[1]; }
  circle(dt) {
    const r = this.game.rider, O = ZORP.orbit, f = Math.exp(-this.t * 9); this.a += O.spin * dt; const p = this.spot(this.o, this.a);
    r.x = p.x + this.slip.x * f; r.y = p.y + this.slip.y * f; r.vx = Math.cos(this.a) * 420; r.vy = -Math.sin(this.a) * 420; r.angle = -this.a; if (this.a > O.turns * TAU) this.release(true);
  }
  release(late) {
    const g = this.game, r = g.rider, O = ZORP.orbit, o = this.o, good = this.green && !late, next = g.world.toys.find(q => q.kind === 'orbit' && q.row === o.row && q.i === o.i + 1), k = g.world.slopeAt(r.x);
    if (!good) { g.emit('schleuder', { x: r.x, y: r.y, good }); return this.off(Math.max(330, Math.cos(this.a) * 420 + 160), Math.min(Math.max(-Math.sin(this.a) * 480, -480) + k * 300, 260)); }
    g.stats.coins += O.coins; this.combo(); g.emit('schleuder', { x: r.x, y: r.y, good, coins: O.coins, last: !next });
    if (next) { const to = this.spot(next, -1); this.mode = 'fly'; this.t = 0; this.leg = { a: { x: r.x, y: r.y }, c: { x: (r.x + to.x) / 2 - 40, y: Math.min(r.y, to.y) - 190 }, b: to, next, turn: r.angle }; return; }
    g.stats.coins += O.all; g.trick('Sternenschleuder', 300); g.boost = Math.min(4, g.boost + 1); this.off(O.off.vx, k * O.off.vx - O.off.lift); g.world.ensure(r.x + 3000); const list = []; let n = 0;
    g.toys.path(r.x, r.y, O.off.vx, r.vy, (x, y, t) => { if (t > 0.12 * (n + 2)) { n++; list.push({ x, y: y - 26, taken: false }); } return n >= 12; }); g.world.coins.push(...list); g.world.coins.sort((p, q) => p.x - q.x);
  }
  glide() {
    const r = this.game.rider, L = this.leg, u = Math.min(1, this.t / ZORP.orbit.fly), q = 1 - u, at = k => q * q * L.a[k] + 2 * q * u * L.c[k] + u * u * L.b[k], d = k => (2 * q * (L.c[k] - L.a[k]) + 2 * u * (L.b[k] - L.c[k])) / ZORP.orbit.fly;
    r.x = at('x'); r.y = at('y'); r.vx = d('x'); r.vy = d('y'); r.angle = L.turn + (Math.atan2(r.vy, r.vx) - L.turn) * Math.min(1, u * 2); if (u >= 1) { const t = this.t; this.catch(L.next, -1); this.t = Math.min(t, 0); }
  }

  // ---- Umkehr-Tunnel ----
  enter(o) { const g = this.game, r = g.rider; this.board('kopf'); this.o = o; o.used = true; this.side = 0; this.h = Math.max(0, g.line(r.x).y - r.y); this.hits = 0; g.emit('kopf'); }
  tunnel(dt) {
    const g = this.game, r = g.rider, K = ZORP.kopf, o = this.o; r.vx = toward(r.vx, K.vx, 420 * dt); r.x += r.vx * dt; g.world.ensure(r.x + 900); const l = g.line(r.x);
    if (r.x > o.x1 - 330) this.side = 0; this.h = toward(this.h, this.side ? K.high : 0, K.flip * dt); const over = smooth(clamp(this.h / K.high, 0, 1)); r.y = l.y - this.h + 60 * over; r.vy = l.k * r.vx; r.angle = Math.atan(l.k) - Math.PI * over; // gedreht wird um die Hüfte, darum hängt er 60 tiefer
    for (const s of o.spikes) { if (s.x > r.x + K.wide) break; if (s.hit || s.x < r.x - K.wide || (s.side ? this.h < K.high - K.tall : this.h > K.tall)) continue; s.hit = true; s.age = 0; this.hits++; r.vx = K.slow; g.emit('zack', { x: s.x, y: r.y - 30, up: s.side }); }
    for (const s of o.spikes) if (s.hit) s.age += dt;
    if (r.x < o.x1) return; const clean = !this.hits; if (clean) { g.stats.coins += K.all; this.combo(); } g.trick(clean ? 'Kopfüber-Profi' : 'Umkehr-Tunnel', clean ? 300 : 100); g.emit('kopfAus', { clean, coins: clean ? K.all : 0 }); this.off(r.vx, l.k * r.vx - 60);
  }

  // ---- Glibber-Aliens ----
  hop(o) {
    const g = this.game, B = ZORP.blob; o.got = true; this.stack.push(o.c); this.age = 0; const n = this.stack.length; g.stats.coins += n; g.emit('blob', { x: o.x, y: o.y, n, coins: n });
    if (n >= B.max) { g.stats.coins += B.all; g.trick('Alien-Turm', 350); this.combo(); g.boost = Math.min(4, g.boost + 1); g.emit('blobTurm', { coins: B.all, kinds: this.stack }); this.stack = []; }
  }

  // ---- Weltraumwurm ----
  /** Höhe seines Rückens an einer Stelle. */
  back(x) { const W = ZORP.wurm, l = this.game.line(x); return l.y - W.low + W.swing * Math.cos((x - this.worm.x) / W.wave * TAU) + this.worm.drop; }
  stepWorm(dt) {
    const g = this.game, r = g.rider, W = ZORP.wurm, k = this.worm; k.t += dt;
    if (k.phase === 'beben') { k.x = r.x; if (k.t < W.look) return; if (r.x > k.x1 - W.need + 900) { this.worm = null; return; } if (!this.free) return;
      if (r.mount) { g.emit('dismount', { kind: r.mount, by: 'wurm' }); r.mount = null; r.herd = false; r.belly = 0; r.race = 0; g.taxi?.clear(); }
      k.phase = 'ride'; k.t = 0; this.board('wurm'); this.j = this.jv = 0; this.lift = r.y - this.back(r.x); g.emit('wurm', { x: r.x, y: r.y }); g.world.ensure(r.x + 6000);
      for (let x = r.x + 330, i = 0; x < r.x + W.vx * (W.time - 0.3); x += 88, i++) { const up = Math.cos((x - k.x) / W.wave * TAU) < -0.55; g.world.coins.push({ x, y: this.back(x) - (up ? 150 : 28), taken: false }); } g.world.coins.sort((a, b) => a.x - b.x);
    } else if (k.phase === 'weg') { k.x += 0; k.at += 900 * dt; k.drop += 330 * k.t * dt * 2; if (k.t > 1.6) this.worm = null; }
  }
  worming(dt) {
    const g = this.game, r = g.rider, W = ZORP.wurm, k = this.worm; r.vx = toward(r.vx, W.vx, 500 * dt); r.x += r.vx * dt; k.at = r.x; this.lift *= Math.exp(-dt * 6);
    if (this.j) { this.jv -= W.g * dt; this.j += this.jv * dt; if (this.j <= 0) { this.j = 0; g.emit('land', { x: r.x, y: r.y }); } }
    const y = this.back(r.x), s = (this.back(r.x + 12) - y) / 12; r.vy = s * r.vx; r.y = y + this.lift - this.j; r.angle = Math.atan(s) * 0.85;
    if (this.t < W.time || this.j || s > -0.05 || Math.cos((r.x - k.x) / W.wave * TAU) > -0.3) return; // am Ende wirft er einen vom Buckel nach vorn
    k.phase = 'weg'; k.t = 0; g.stats.worms++; g.stats.coins += W.coins; g.trick('Wurmritt', 400); g.boost = Math.min(4, g.boost + 1); this.off(W.off.vx, g.world.slopeAt(r.x) * W.off.vx - W.off.lift); g.emit('wurmAus', { coins: W.coins });
  }
}
