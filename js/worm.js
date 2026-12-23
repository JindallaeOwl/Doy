// 기생충: 뱃속의 살을 파고 다니다 발밑에서 솟구친다. 마디마다 입이 숨어 있어, 끊으면 짧아진 채로 새 입을 벌리고 덤빈다
import * as T from 'three';
import { Clay, cap, ell, cut, sdf } from './sculpt.js';
import { CLAY as M0 } from './textures.js';
import { clayMat, G } from './shaders.js';
import { Body } from './physics.js';
import { light, floorAt, ceilAt, liquidAt, next, walk, support, sees, SOLID } from './world.js';
import { V, rnd, I, gib, meat, bone, vessel, spray, decal, dispose, drop } from './gore.js';
import { enemies, limbs, shots, addHole } from './enemy.js';
import { sfx } from './audio.js';
const UP = V(0, 1, 0), X = V(), Y = V(), Z = V(), t1 = V(), t2 = V(), t3 = V(), M = new T.Matrix4(), q1 = new T.Quaternion();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, dk = (k, dt) => 1 - Math.exp(-k * dt), ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const NS = 8, NF = 9, SL = .27, TELL = .85; let KIT = null, scene;
export function initWorm(s) {
  scene = s; const o = {}, SK = [1.02, .95, .82], DK = [.62, .42, .4], BL = [.1, .08, .08], NAIL = [.75, .66, .45], GU = [1, .5, .5], tooth = (g, a, b, r) => g.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .006, (a[2] + b[2]) / 2], b], [r, r * .75, .001], 4, M0.bone, [1, .9, .68], [1, .95, .85]);
  for (const v of [0, 1]) { // 마디: 불룩한 살 고리와 옆구리에 줄지어 난 사람 손가락
    const g = o['s' + v] = new Clay().body([ell([0, .135, 0], [.15, .155, .15], .05, M0.rot, SK), ell([0, .0, 0], [.105, .07, .105], .04, M0.muscle, DK), ell([0, .27, 0], [.1, .06, .1], .04, M0.muscle, DK), ell([.07, .16, .08], [.06, .07, .06], .04, M0.rot, [.85, .82, .62]), cut(v ? [-.09, .15, .1] : [.02, .13, .15], [.018, .07, .03], .02, M0.gore, [.5, .2, .2])], .034, .007);
    for (const q of [1, -1]) for (let i = 0; i < 2; i++) { const a = q * (1.25 + i * .5 + v * .15), c = Math.sin(a), d = Math.cos(a), y = .1 + i * .07; g.tube([[c * .12, y, d * .12], [c * .2, y + .035, d * .2], [c * .245, y - .0, d * .262], [c * .29, y - .07, d * .29]], [.028, .023, .02, .013], 5, M0.rot, SK, [.8, .62, .5]); g.tube([[c * .285, y - .05, d * .285], [c * .302, y - .11, d * .302]], [.013, .002], 3, M0.bone, NAIL, BL); }
  }
  // 머리: 손가락 안쪽에 눌어붙은 사람 얼굴. 얼굴은 +Y를 본다
  const h = o.hd = new Clay().body([ell([0, .03, 0], [.135, .1, .135], .05, M0.rot, SK), ell([0, .1, 0], [.095, .1, .11], .03, M0.rot, [1.1, 1.02, .92]), ell([0, .185, .0], [.018, .03, .03], .02, M0.rot, SK), cut([.04, .195, .03], [.026, .035, .022], .012, M0.gore, BL), cut([-.04, .195, .03], [.026, .035, .022], .012, M0.gore, BL), cut([0, .19, -.052], [.034, .06, .03], .012, M0.gore, BL)], .02, .003);
  for (const s of [1, -1]) h.body([ell([s * .04, .172, .03], [.011, .011, .011], .01, M0.glow, [1, .75, .2])], .009); for (let i = -2; i <= 2; i++) { tooth(h, [i * .011, .185, -.028], [i * .011, .2, -.046], .006); tooth(h, [i * .011, .18, -.082], [i * .011, .196, -.064], .006); }
  // 얼굴을 움켜쥔 손가락. 마디가 하나 더 많다
  const p = o.pt = new Clay().body([cap([0, -.02, 0], [0, .12, .035], .036, .027, .02, M0.rot, SK), cap([0, .12, .035], [0, .23, .012], .028, .023, .02, M0.rot, SK), cap([0, .23, .012], [0, .315, -.05], .023, .017, .02, M0.rot, [.9, .7, .58]), ell([0, .12, .042], [.034, .03, .03], .02, M0.rot, [1.05, .72, .62]), ell([0, .23, .02], [.028, .026, .026], .02, M0.rot, [1.05, .72, .62]), ell([0, .02, -.02], [.028, .06, .02], .02, M0.gore, [1, .5, .5])], .02, .002);
  p.tube([[0, .3, -.03], [0, .345, -.068], [0, .365, -.115]], [.017, .013, .001], 4, M0.bone, NAIL, BL);
  // 끊긴 자리에 벌어지는 새 입
  const m = o.mw = new Clay().body([ell([0, .02, 0], [.145, .085, .145], .04, M0.muscle, [1, .75, .7]), cut([0, .1, 0], [.09, .11, .09], .02, M0.gore, [.35, .12, .12])], .025, .005);
  for (let i = 0; i < 10; i++) { const a = i * .6283, c = Math.sin(a), d = Math.cos(a), l = i % 2; tooth(m, [c * .108, .07, d * .108], [c * (l ? .03 : .06), l ? .1 : .16, d * (l ? .03 : .06)], .015); } for (let i = 0; i < 3; i++) { const a = i * 2.1 + .5, c = Math.sin(a), d = Math.cos(a); m.tube([[c * .03, .02, d * .03], [c * .07, .16, d * .07], [c * .14, .24, d * .14], [c * .13, .33, d * .19]], [.02, .016, .011, .002], 4, M0.organ, GU, [.8, .3, .35]); }
  // 살을 밀어 올린 둔덕
  const u = o.mo = new Clay().body([ell([0, -.02, 0], [.4, .16, .38], .08, M0.muscle, [.8, .46, .42]), ell([.2, .0, .12], [.17, .14, .15], .06, M0.muscle, [.7, .4, .38]), ell([-.19, .0, -.13], [.19, .15, .14], .06, M0.muscle, [.85, .5, .46]), ell([-.1, .02, .2], [.13, .13, .12], .05, M0.gore, [.8, .45, .45])], .058, .014);
  KIT = {}; for (const n in o) { const geo = o[n].geo(), b = geo.boundingSphere; KIT[n] = { geo, S: o[n].S, c: b.center.clone(), r: b.radius / 1.2 }; } void u;
}
const mesh = (o, k) => { const m = clayMat({ wob: .011, grid: 1.7, dens: 62, blood: .04 }), u = m.uniforms; u.uAmb = o.amb; u.uKey = o.key; u.uSeed = o.seed; u.uBurn = o.char; u.uLive = o.live; const e = new T.Mesh(KIT[k].geo, m); e.matrixAutoUpdate = false; e.userData.k = k; return e; };
function frame(m, a, dir, hx, r, l, spin) { Y.copy(dir).normalize(); Z.crossVectors(hx, Y); if (Z.lengthSq() < 1e-4) Z.set(0, 0, 1); Z.normalize(); X.crossVectors(Y, Z); m.makeBasis(X.multiplyScalar(r), Y.multiplyScalar(l), Z.multiplyScalar(r)).setPosition(a); if (spin) m.multiply(M.makeRotationY(spin)); }
const toward = (p, a) => { t3.subVectors(p, a).normalize(); p.copy(a).addScaledVector(t3, SL); }; // a에서 한 마디 거리로 당긴다
const girth = i => 1.62 - i * .075; // 뿌리로 갈수록 굵다
function lay(Q, pts, i0, n, hx, F, jaw, pulse) { // 관절 → 마디 행렬
  for (let i = 0; i < n; i++) { const m = Q['s' + (i0 + i)]; if (m) { const w = 1 + (pulse ? pulse(i) : 0); frame(m.matrix, pts[i], t3.subVectors(pts[i + 1], pts[i]), hx, girth(i0 + i) * w, clamp(t3.length() / SL, .6, 1.35), (i0 + i) * .55); } }
  const top = pts[n], r = girth(i0 + n) * 1.22; if (Q.mw) frame(Q.mw.matrix, top, F, hx, r * (1 + jaw * .14), r * (1 + jaw * .2)); if (!Q.hd) return; frame(Q.hd.matrix, top, F, hx, r, r, Math.PI);
  for (let k = 0; k < NF; k++) if (Q['j' + k]) Q['j' + k].matrix.copy(Q.hd.matrix).multiply(M.makeRotationY(k * 6.2832 / NF + .2 + .12 * Math.sin(k * 5))).multiply(M.makeTranslation(0, .06, .112)).multiply(M.makeRotationX(-.12 + jaw * (.95 + .2 * Math.sin(k * 2.7)))).multiply(M.makeScale(1, .88 + .2 * Math.sin(k * 3.7 + 1), 1));
}
export class Worm {
  constructor(x, z, yaw = 0) {
    this.k = 'F'; this.D = { r: -.3, float: 1 }; this.pos = V(x, floorAt(x, z), z); this.yaw = yaw; this.hp = 165; this.mode = 'sleep'; this.st = 'under'; this.under = 1; this.sink = 1; this.t = rnd(0, 9); this.at = 0; this.cool = .4; this.n = NS; this.nd = 1; this.jaw = 0; this.tick = 1; this.act = null; this.stun = 0; this.h = Array.from({ length: NS }, () => 42); this.hh = 58; this.fl = V(); this.flv = V(); this.vel = V();
    this.root = new T.Group(); scene.add(this.root); this.amb = { value: V(.3, .3, .3) }; this.key = { value: V(0, 1, 0) }; this.seed = { value: 1 }; this.char = { value: 0 }; this.live = { value: 1 }; this.parts = {}; for (let i = 0; i < NS; i++) this.add('s' + i, 's' + i % 2); this.add('hd', 'hd'); for (let k = 0; k < NF; k++) this.add('j' + k, 'pt'); this.mo = mesh(this, 'mo'); this.root.add(this.mo); this.mh = 0;
    this.R = Array.from({ length: NS + 1 }, (_, i) => V(x, this.pos.y + i * SL - 3, z)); this.J = this.R.map(p => p.clone()); this.head = this.pos.clone(); this.F = V(0, 1, 0); this.ident(); this.show(); this.apply(); enemies.push(this);
  }
  add(n, k) { const e = mesh(this, k); this.root.add(e); this.parts[n] = e; }
  rm(n) { const m = this.parts[n]; if (m) { this.root.remove(m); delete this.parts[n]; } return m; }
  has(n) { return !!this.parts[n]; } halve() { }
  ident() { this.fwd = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.side = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }
  get len() { return this.n * SL; } get top() { return Math.max(this.pos.y, liquidAt(this.pos.x, this.pos.z)); }
  get spots() { return this.under ? [] : this.R.slice(1, this.n + 1); } // 불이 붙는 자리
  show() { for (const n in this.parts) this.parts[n].visible = !this.under; this.mo.visible = this.mode !== 'sleep'; }
  wake() { if (this.mode === 'sleep') { this.mode = 'hunt'; this.cool = rnd(.2, 1); sfx('burrow', this.pos, 1.4); this.show(); } }
  go(st) { this.st = st; this.at = 0; this.act = null; this.under = st === 'under' || st === 'tell' ? 1 : 0; this.D.r = this.under ? -.3 : .2; this.show(); }
  // ───── 자세: 뿌리는 땅에 박힌 채 머리를 목표로 끌고, 몸통은 뱀처럼 물결치며 따라간다
  pose(dt) {
    const L = this.len, a = this.at2 || 0, A = this.act, T0 = t1, look = this.look; let r = 6, jaw = .04 + .1 * Math.sin(this.t * 3.7), f = .3 + .2 * Math.sin(this.t * 1.9), u = L * .7 + .06 * Math.sin(this.t * 2.6), s = .3 * Math.sin(this.t * 1.3);
    if (this.st === 'up' && this.at < .35) { f = 0; u = L; s = 0; r = 40; jaw = 1; } else if (this.stun > 0 || this.panic > 0) { f = Math.sin(this.t * 13) * .5; s = Math.sin(this.t * 17 + 1) * .6; u = L * (.62 + .2 * Math.sin(this.t * 9)); r = 16; jaw = 1; }
    else if (A === 'bite') { if (a < .5) { const q = ss(a / .42); f = lerp(f, -.42, q); u = lerp(u, L * .86, q); jaw = lerp(jaw, 1, q); r = 11; } else if (a < .85) { r = 55; jaw = a < .6 ? 1.1 : .02; } else { jaw = .3; r = 7; } }
    else if (A === 'spit') { const q = ss(a / .5); if (a < .62) { f = lerp(f, -.35, q); u = lerp(u, L * .9, q); jaw = .15 + .3 * q; } else if (a < .95) { f = .55; u = L * .74; jaw = 1.1; r = 30; } }
    T0.copy(this.pos).addScaledVector(this.fwd, f + this.fl.x).addScaledVector(this.side, s + this.fl.z); T0.y += u - .22; if (A === 'bite' && a >= .5 && a < .85) T0.copy(this.aim);
    const base = t2.copy(this.pos); base.y -= .22 + this.sink * (L + .5); T0.y -= this.sink * (L + .5); const ce = ceilAt(this.pos.x, this.pos.z); if (ce < SOLID) T0.y = Math.min(T0.y, ce - .32); this.head.lerp(T0, dk(r, dt)); this.jaw = lerp(this.jaw, jaw, dk(jaw < .1 ? 45 : 16, dt));
    const J = this.J, n = this.n, H = this.head; t3.subVectors(H, base); const d = t3.length(); if (d > L * .98) H.copy(base).addScaledVector(t3, L * .98 / d); const slack = Math.sqrt(Math.max(0, 1 - (Math.min(d, L) / L) ** 2)), mid = V().copy(base).lerp(H, .45); mid.y += L * .32 * slack; mid.addScaledVector(this.fwd, -L * .5 * slack);
    for (let i = 0; i <= n; i++) { const q = i / n, w = 1 - q; J[i].set(0, 0, 0).addScaledVector(base, w * w).addScaledVector(mid, 2 * w * q).addScaledVector(H, q * q).addScaledVector(this.side, Math.sin(q * 6 - this.t * 5) * .17 * Math.sin(q * 3.14)).addScaledVector(this.fwd, Math.sin(q * 5 - this.t * 3.4) * .05 * Math.sin(q * 3.14)); }
    for (let it = 0; it < 5; it++) { J[n].copy(H); for (let i = n - 1; i >= 0; i--) toward(J[i], J[i + 1]); J[0].copy(base); t3.subVectors(J[1], base).normalize().addScaledVector(UP, 1.2).normalize(); J[1].copy(base).addScaledVector(t3, SL); for (let i = 2; i <= n; i++) toward(J[i], J[i - 1]); }
    const F = V().subVectors(J[n], J[n - 1]).normalize(); if (look && this.st === 'up' && this.at > .35 && this.stun <= 0) F.multiplyScalar(.55).addScaledVector(t3.subVectors(look, J[n]).normalize(), 1); this.F.lerp(F.normalize(), dk(18, dt)).normalize();
  }
  apply() {
    if (this.mo.visible) { const y = this.top, u = this.under, w = u ? 1 + rnd(.1) : 1; this.mo.matrix.makeRotationY(this.yaw + (u ? rnd(.25) : 0)).scale(t1.set(w * (.7 + .3 * this.mh), Math.max(.05, this.mh * (u ? rnd(.85, 1.15) : 1)), w * (.7 + .3 * this.mh))).setPosition(this.pos.x, y - .02, this.pos.z); }
    if (!this.under) { const a = this.at2, sp = this.act === 'spit' && a < .7 ? a / .62 * (this.n + 1) : -9; lay(this.parts, this.R, 0, this.n, this.hx || this.side, this.F, this.jaw, i => .34 * Math.exp(-((i - sp) ** 2) * .9) + .05 * Math.sin(this.t * 7 - i * 1.3)); }
    light(t1.copy(this.under ? this.pos : this.R[Math.min(4, this.n)]).setY(Math.max(this.top + .3, this.R[Math.min(4, this.n)].y)), this.amb.value, this.key.value); if (!this.under) { const a = this.amb.value, m = Math.max(a.x, a.y, a.z, .1); a.multiplyScalar(.62).add(t2.set(.13, .13, .11).multiplyScalar(Math.min(1.4, m * 2 + .4))); } // 붉은 뱃속에서 창백한 몸이 떠 보이게
  }
  // ───── 판정
  raycast(o, d, max) {
    if (this.under) return null; let best = null;
    for (const n in this.parts) { const m = this.parts[n], k = KIT[m.userData.k], w = m.matrix, r = k.r * w.getMaxScaleOnAxis(); t1.copy(k.c).applyMatrix4(w).sub(o); const b = t1.dot(d); if (b < -r || t1.lengthSq() - b * b > r * r || b - r > max) continue; M.copy(w).invert(); const lo = t2.copy(o).applyMatrix4(M).clone(), ld = t3.copy(o).add(d).applyMatrix4(M).sub(lo).clone(), L = ld.length(); let t = Math.max(0, b - r), hit = 0; for (let i = 0; i < 44 && t < b + r; i++) { X.copy(lo).addScaledVector(ld, t); const q = sdf(k.S, X.x, X.y, X.z); if (q < .006) { hit = 1; break; } t += Math.max(q * .75, .004) / L; } if (!hit || t > (best ? best.t : max)) continue; best = { t, n, l: X.clone(), e: this, m, p: o.clone().addScaledVector(d, t), nr: V() }; }
    return best;
  }
  hurt(h, d, dmg, k = 1) {
    const u = h.m.material.uniforms; if (!h.blunt) addHole(u, h.l, rnd(.028, .042)); u.uBlood.value = Math.min(.6, u.uBlood.value + .06); spray(h.p, t1.copy(d).negate().clone(), 4, 2.8, .8, .021); spray(h.p, d, 4, 5, .4, .022); if (Math.random() < .25) spray(h.p, UP, 3, 2, .9, .02, 1); if (Math.random() < dmg / 70) meat(h.p, V(-d.x * 2, 1.5, -d.z * 2), 1, .8);
    this.wp = k; const i = h.n[0] === 's' ? +h.n.slice(1) : -1; const lf = Math.max(0, i < 0 ? this.hh : this.h[i]); if (i < 0) this.hh -= dmg; else this.h[i] -= dmg; this.hp -= Math.min(dmg, lf) * (i < 0 ? 1.15 : .8); // 이미 터진 마디를 더 쏴도 몸 전체가 닳지는 않는다
    if (this.mode === 'rag') { this.b.wake(); this.b.push(Math.max(1, i < 0 ? this.n : i), t1.copy(d).multiplyScalar(1.4 * k)); } else { this.flv.x += d.dot(this.fwd) * .9 * k; this.flv.z += d.dot(this.side) * .9 * k; this.pop = (this.pop || 0) + dmg; }
    if ((i < 0 ? this.hh : this.h[i]) <= 0 && (this.wr === undefined || i >= 0 && (this.wr < 0 || i < this.wr))) { this.wr = i; this.wd = d.clone(); }
  }
  shove(d, f) { if (this.mode === 'rag') { this.b.pushAll(V(d.x * 4 * f, 2 * f, d.z * 4 * f)); return; } this.act = null; this.stun = Math.max(this.stun, .6); this.flv.x += d.dot(this.fwd) * 7 * f; this.flv.z += d.dot(this.side) * 7 * f; }
  after(d, saw) {
    if (!saw) sfx('hitw', this.R[this.n], .8); const w = this.wr, wd = this.wd; this.wr = undefined; if (w !== undefined && (w >= 0 ? w < this.n : this.has('hd') || this.has('mw'))) this.cutAt(w, wd); if (this.mode === 'rag') { this.tick = 9; return; } this.wake(); if (this.hp <= 0 || this.n < 3) return this.die(d);
    if (this.t - (this.pt || -9) > (saw ? .6 : .25)) { this.pt = this.t; sfx('painF', this.R[this.n]); } if (this.pop > 34) { this.pop = 0; if (this.act !== 'bite' || this.at2 < .4) { this.act = null; this.stun = Math.max(this.stun, .35); } }
  }
  cutAt(i, d) { // i번째 마디가 터진다. 그 위쪽은 산 채로 떨어져 나가고, 남은 몸통 끝에 새 입이 벌어진다
    const n = this.n, R = this.R, k = i < 0 ? n : i = Math.max(1, i), at = R[k].clone(), rag = this.mode === 'rag', v = V(d.x * (this.wp >= 1 ? 5 : 3), 3.2, d.z * (this.wp >= 1 ? 5 : 3)); sfx('burst', at, 1.1); sfx('rip', at); spray(at, d, 40, 6, .8, .027); spray(at, UP, 30, 4, 1, .026); spray(at, UP, 14, 3, 1, .024, 1); meat(at, v, 6, 1.2);
    const hd = {}; for (const q of ['hd', 'mw', ...Array.from({ length: NF }, (_, i) => 'j' + i)]) { const m = this.rm(q); if (m) hd[q] = m; }
    if (i < 0) { for (const q in hd) hd[q].material.dispose(); bone(at, v, 5); gib('jaw', at, V(v.x + rnd(1), 3.4, v.z + rnd(1)), { r: .05, snd: 'bone' }); for (let q = 0; q < 2; q++) gib('eye', at, V(v.x * .6 + rnd(2), 3, v.z * .6 + rnd(2)), { r: .02, keep: 1, snd: 'splat' }); gib('brain', at, V(v.x * .5 + rnd(1), 3.4, v.z * .5 + rnd(1)), { r: .045, keep: 1 }); if (!rag) this.hh = 40; }
    else { this.rm('s' + i).material.dispose(); const ms = {}; for (let q = i + 1; q < n; q++) ms['s' + q] = this.rm('s' + q); if (n - i > 1) limbs.push(new WormBit(this, { ...ms, ...hd }, R.slice(i + 1, n + 1).map(p => p.clone()), i + 1, v)); else for (const q in hd) hd[q].material.dispose(); this.n = i; this.hh = 34; if (!rag) this.hp -= 14; else for (let q = i + 1; q < this.b.p.length; q++) this.b.off[q] = 1; }
    this.add('mw', 'mw'); this.head.copy(R[this.n]); vessel((p, q) => { if (this.gone || this.under) return false; p.copy(this.R[this.n]).addScaledVector(this.F, .1); q.copy(this.F); }, 1.3, rag ? 3 : 5); if (!rag) { this.act = null; this.stun = 1; this.flv.x -= 2; sfx('growlF', at, 1.2); }
  }
  scald(d) { if (this.mode === 'rag' || this.under) return; this.hp -= d * 1.5; this.panic = .4; if (this.t - (this.pt || -9) > .7) { this.pt = this.t; sfx('painF', this.R[this.n]); } if (this.hp <= 0) this.die(V(rnd(1), 0, rnd(1)).normalize()); }
  die(d) { // 구멍에 뿌리가 걸린 채 쓰러져 한동안 꿈틀댄다
    if (this.mode === 'rag') return; if (this.under) { this.under = 0; this.show(); } this.mode = 'rag'; this.live.value = 0; this.act = null; this.deadAt = G.uTime.value; this.sink = 0; this.mh = 1; sfx('dieF', this.R[this.n], 1.2); this.J.forEach((p, i) => { if (i <= this.n) this.R[i].copy(p); }); const pts = this.R.slice(0, this.n + 1), b = this.b = new Body(pts, pts.map((_, i) => .11 * girth(i)), { fric: .6, drag: .99, onHit: (p, n, s) => { if (s > 2.5) { sfx('splat', p, .8); decal(p.clone().addScaledVector(n, -.05), n, rnd(.15, .3)); } } });
    b.w[0] = 0; b.pinned = 1; b.link(0, 1, .46, 2); for (let i = 2; i < pts.length; i++) b.link(i - 1, i); for (let i = 3; i < pts.length; i++) b.link(i - 2, i, SL * 1.45, 1); this.R = b.p; // 뿌리는 땅속이라 느슨하게 묶는다 for (let i = 1; i < pts.length; i++) b.push(i, t1.copy(d).multiplyScalar(1 + i * .35).setY(.6)); spray(this.R[this.n], UP, 40, 4, 1, .028); this.hx = this.side.clone(); this.onDie?.(this);
  }
  // ───── 행동
  hit(pl, dm, from) { if (!pl.dead) pl.hurt(dm, from || this.pos); }
  update(dt, pl, blind) {
    this.t += dt; this.at += dt; this.tick += dt;
    if (this.mode === 'rag') { const u = G.uTime.value - this.deadAt, b = this.b; if (u < 4.5 && Math.random() < dt * 9 * (1 - u / 5)) { const i = 1 + Math.floor(Math.random() * this.n), f = 2.6 * (1 - u / 5.5); b.push(Math.min(i, this.n), V(rnd(f), rnd(0, f), rnd(f))); } if (this.tick > 1 / 15 && (!b.sleep || this.tick > 8)) { this.tick = 0; if (!b.sleep) { this.seed.value = rnd(60); this.jaw = u < 5 ? .5 + .5 * Math.sin(u * 7) * (1 - u / 5) : this.jaw; this.F.subVectors(this.R[this.n], this.R[this.n - 1]).normalize(); } this.apply(); if (!this.pool && u > 1 && b.touch) { this.pool = 1; decal(V(this.R[this.n].x, floorAt(this.R[this.n].x, this.R[this.n].z), this.R[this.n].z), UP, .8, 2); } } return; }
    const to = V().subVectors(pl.pos, this.pos), d = Math.hypot(to.x, to.z), dy = Math.abs(to.y); this.look = pl.dead ? null : pl.eye;
    if (this.mode === 'sleep') { if (!blind && !pl.dead && (d < 11 && dy < 2.5 || Math.random() < dt * .5 && enemies.every(e => e.mode === 'rag' || e.k === 'F'))) this.wake(); return; }
    this.cool -= dt; this.stun -= dt; if (this.panic > 0) this.panic -= dt; this.pop = Math.max(0, (this.pop || 0) - dt * 30); this.flv.addScaledVector(this.fl, -120 * dt).multiplyScalar(Math.exp(-dt * 9)); this.fl.addScaledVector(this.flv, dt); this.fl.clampLength(0, .6); if ((this.visT = (this.visT || 0) - dt) < 0) { this.visT = .15; this.vis = !pl.dead && d < 20 && sees(t1.copy(this.pos).setY(this.top + 1).clone(), pl.eye); }
    const turn = r => { let q = Math.atan2(to.x, to.z) - this.yaw; q = ((q + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; this.yaw += clamp(q, -r * dt, r * dt); this.ident(); }, clods = (n, p) => { for (let i = 0; i < n; i++) drop(t1.set(this.pos.x + rnd(.3), this.top + .08, this.pos.z + rnd(.3)), V(rnd(p), rnd(p * .7, p * 1.7), rnd(p)), rnd(.016, .03), liquidAt(this.pos.x, this.pos.z) > -90 ? 1 : 0); };
    if (this.st === 'under') { // 살 밑으로 파고 온다. 둔덕과 튀는 살점으로 위치가 보인다
      const w = V(), near = d < 3.5 && this.vis; if (!pl.dead) { if (near) w.set(to.x, 0, to.z).normalize(); else if (next(this.pos.x, this.pos.z, t1)) w.set(t1.x - this.pos.x, 0, t1.z - this.pos.z).normalize(); w.multiplyScalar(this.cool > 0 && d < 4 ? 0 : 4.1); } this.vel.lerp(w, dk(6, dt)); const ox = this.pos.x, oz = this.pos.z; walk(this.pos, this.vel.x * dt, this.vel.z * dt, .3, this.pos.y); const f = support(this.pos.x, this.pos.z, .12); if (f > -50) this.pos.y = lerp(this.pos.y, f, dk(16, dt));
      const mv = Math.hypot(this.pos.x - ox, this.pos.z - oz) / dt; this.mh = lerp(this.mh, mv > .5 ? .62 : .2, dk(6, dt)); if (mv > .5) { this.yaw = Math.atan2(this.vel.x, this.vel.z); this.ident(); if (Math.random() < dt * 16) clods(1, 1.6); if ((this.sq = (this.sq || 0) - dt) < 0) { this.sq = rnd(.3, .5); sfx('burrow', this.pos, .8); } }
      this.idle = d < 3 && mv < .5 && this.cool <= 0 ? (this.idle || 0) + dt : 0; if (!pl.dead && this.cool <= 0 && dy < 1.6 && (d < .7 || this.idle > .5)) { this.idle = 0; this.go('tell'); sfx('rumble', this.pos, 1.4); }
    } else if (this.st === 'tell') { // 솟기 전 예고: 처음 0.3초만 발을 따라오고, 그 뒤로는 자리를 바꾸지 않는다
      if (this.at < .3 && d > .1 && dy < 1) walk(this.pos, to.x / d * 2.6 * dt, to.z / d * 2.6 * dt, .3, this.pos.y); this.mh = lerp(this.mh, 1.5, dk(5, dt)); if (Math.random() < dt * 40) clods(1, 2.6); if (d < 4) pl.shake = Math.max(pl.shake, .16 * (1 - d / 4));
      if (this.at >= TELL) { this.go('up'); this.stay = rnd(3.8, 6); this.cool = .75; this.at2 = 0; this.head.copy(this.pos); this.F.set(0, 1, 0); this.jaw = 1; sfx('erupt', this.pos, 1.8); sfx('growlF', this.pos, 1.3); clods(34, 3.4); spray(V(this.pos.x, this.top + .1, this.pos.z), UP, 26, 5, .7, .028); decal(V(this.pos.x, this.top, this.pos.z), UP, .8, 0); if (d < .85 && dy < 1.4 && !pl.dead) { this.hit(pl, 17); pl.vy = Math.max(pl.vy || 0, 3.6); } pl.shake = Math.max(pl.shake, .6 * Math.max(0, 1 - d / 7)); this.tick = 9; }
    } else if (this.st === 'up') {
      this.sink = Math.max(0, 1 - this.at / .13); this.mh = lerp(this.mh, 1, dk(6, dt)); if (!(this.act === 'bite' && this.at2 > .42 && this.at2 < .9)) turn(5); const reach = this.len + .1;
      if (this.act) { this.at2 += dt; if (this.act === 'bite') { if (!this.aim || this.did < 1 && this.at2 >= .44) { this.did = 1; const o = V().copy(this.pos); o.y -= .22; this.aim = V().copy(pl.eye).setY(pl.eye.y - .35).addScaledVector(pl.vel, .06).sub(o).clampLength(.6, this.len * .97).add(o); sfx('swing', this.R[this.n], 1.2); } if (this.did < 2 && this.at2 >= .55) { this.did = 2; if (Math.hypot(pl.pos.x - this.aim.x, pl.pos.z - this.aim.z) < .62 && dy < 1.7) { this.hit(pl, 13); sfx('rip', pl.eye, .5); } } if (this.at2 > 1.25) { this.act = null; this.cool = rnd(.45, 1); } }
        else { if (this.did < 1 && this.at2 >= .64) { this.did = 1; const o = V().copy(this.J[this.n]).addScaledVector(this.F, .35), v = V().subVectors(pl.eye, o), L = v.length(), sp = 8.5; v.normalize().multiplyScalar(sp); v.y += L / sp * 2.6; shots.push({ p: o.clone(), v, t: 0 }); sfx('spit', o, 1.2); spray(o, this.F, 14, 4, .5, .022, 1); } if (this.at2 > 1.2) { this.act = null; this.cool = rnd(.8, 1.5); } } }
      else if (this.cool <= 0 && this.stun <= 0 && !(this.panic > 0) && !pl.dead) { if (d < reach && dy < 1.5) this.act = 'bite'; else if (this.vis && d < 13) this.act = 'spit'; if (this.act) { this.at2 = 0; this.did = 0; this.aim = V().copy(this.head); if (Math.random() < .6) sfx('growlF', this.R[this.n], .8); } }
      if (!this.act && this.stun <= 0 && !this.fire && this.at > (d > 5 || !this.vis ? this.stay * .6 : this.stay)) { this.st = 'down'; this.at = 0; sfx('burrow', this.pos, 1.5); }
    } else { this.sink = ss(this.at / .5); if (Math.random() < dt * 30) clods(1, 2); if (this.at > .5) { this.sink = 1; this.go('under'); this.cool = rnd(1, 2); } }
    if (this.under) { if (this.tick >= .1) { this.tick %= .1; this.seed.value = rnd(60); this.apply(); } return; }
    this.pose(dt); if (this.tick >= 1 / 11 || this.sink > 0 && this.st === 'up') { this.tick = this.tick > 2 ? 0 : this.tick % (1 / 11); this.seed.value = rnd(60); for (let i = 0; i <= this.n; i++) this.R[i].copy(this.J[i]); this.apply(); }
  }
  kill() { this.gone = 1; this.b?.remove(); dispose(this.root); const i = enemies.indexOf(this); if (i >= 0) enemies.splice(i, 1); }
}
// 끊겨 나간 윗동강: 한동안 바닥에서 몸을 뒤틀며 입을 뻐끔거린다
class WormBit {
  constructor(e, ms, pts, i0, v) {
    this.ms = ms; this.i0 = i0; this.n = pts.length - 1; this.g = new T.Group(); scene.add(this.g); this.amb = { value: V(.3, .3, .3) }; this.key = { value: V(0, 1, 0) }; this.seed = { value: 1 }; this.t = 0; this.tick = 0; this.jaw = 1; this.hp = 5; this.ph = rnd(3); this.F = V(0, 1, 0); this.hx = e.side.clone();
    for (const k in ms) { const u = ms[k].material.uniforms; u.uAmb = this.amb; u.uKey = this.key; u.uSeed = this.seed; u.uLive = { value: 0 }; u.uBurn = { value: e.char.value }; this.g.add(ms[k]); } if (!this.n) { pts.push(pts[0].clone().addScaledVector(e.F, SL)); }
    const b = this.b = new Body(pts, pts.map((_, i) => .11 * girth(i0 + i)), { fric: .5, onHit: (p, n, s) => { if (s > 1.5) decal(p.clone().addScaledVector(n, -.05), n, rnd(.08, .2), n.y ? 0 : 1); if (s > 2.5) sfx('splat', p, .7); } }); for (let i = 1; i < pts.length; i++) b.link(i - 1, i); for (let i = 2; i < pts.length; i++) b.link(i - 2, i, SL * 1.4, 1); pts.forEach((_, i) => b.push(i, V(v.x * rnd(.6, 1) + rnd(.8), v.y * rnd(.6, 1), v.z * rnd(.6, 1) + rnd(.8))));
    vessel((p, q) => { if (this.dead) return false; q.subVectors(b.p[0], b.p[1]).normalize(); p.copy(b.p[0]).addScaledVector(q, .06); }, 1, 5); this.apply(); if (limbs.length > 16) limbs.shift().kill();
  }
  apply() { const p = this.b.p, n = p.length - 1; light(p[0], this.amb.value, this.key.value); this.amb.value.addScalar(.08); this.F.subVectors(p[n], p[n - 1]).normalize(); lay(this.ms, p, this.i0, this.n, this.hx, this.F, this.jaw); }
  update() { const dt = 1 / 60, b = this.b, k = 1 - this.t / 7; this.t += dt; if (k > 0) { const s = Math.floor(this.t * 5); if (s !== this.s) { this.s = s; t1.subVectors(b.p.at(-1), b.p[0]).setY(0).normalize(); t2.set(-t1.z, 0, t1.x); for (let i = 0; i < b.p.length; i++) b.push(i, V().copy(t2).multiplyScalar(Math.sin(i * 1.7 + this.t * 9 + this.ph) * 2.3 * k).setY(rnd(0, 1.5) * k)); if (Math.random() < .25 * k) sfx('burrow', b.p[0], .5); } this.jaw = .5 + .5 * Math.sin(this.t * 8 + this.ph) * k; } this.tick += dt; if (!b.sleep && this.tick > 1 / 15) { this.tick = 0; this.seed.value = rnd(60); this.apply(); } }
  raycast(o, d, max) { for (let i = 0; i < this.b.p.length; i++) { t1.subVectors(this.b.p[i], o); const b = t1.dot(d); if (b > 0 && b < max && t1.lengthSq() - b * b < .024) return { t: b, limb: this, i, p: this.b.p[i].clone() }; } return null; }
  hurt(h, d) { this.b.push(h.i, t1.copy(d).multiplyScalar(2.2).setY(1.5)); spray(h.p, d, 8, 3.5, .7); if (--this.hp <= 0) { for (const p of this.b.p) { meat(p, V(d.x * 3, 2, d.z * 3), 2, 1.1); spray(p, UP, 12, 3, 1, .024); } bone(h.p, V(d.x * 3, 2, d.z * 3), 3); sfx('burst', h.p); this.kill(); limbs.splice(limbs.indexOf(this), 1); } }
  kill() { this.dead = 1; this.b.remove(); dispose(this.g); }
}
