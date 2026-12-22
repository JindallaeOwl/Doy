// 피, 핏자국, 장기, 살점, 창자, 혈관 분출
import * as T from 'three';
import { dropMat, decalMat, clayMat, G } from './shaders.js';
import { ray, light, bounds, liquidAt, caustic } from './world.js';
import { Body, bodies } from './physics.js';
import { innards } from './demons.js';
import { CLAY as M } from './textures.js';
import { sfx } from './audio.js';
export const rnd = (a = 1, b) => b === undefined ? (Math.random() * 2 - 1) * a : a + Math.random() * (b - a);
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const lp = V(); export let I = null; let scene, drops, decals; const D = [], ND = 640, NB = 700, NK = 2600; let di = 0, ki = 0, kb = 0; const cover = new Map(), cell = new Array(NK).fill(null); // 큰 자국(앞쪽 NB칸)과 잔 방울은 자리를 따로 쓴다
const m4 = new T.Matrix4(), qt = new T.Quaternion(), up = V(0, 1, 0), a = V(), b = V(), c = V(), sc = V();
export const gibs = [], emitters = [], guts = [], pickups = [];
export function initGore(s) {
  scene = s; I = innards();
  drops = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), dropMat, ND); drops.frustumCulled = false; drops.geometry.setAttribute('aC', new T.InstancedBufferAttribute(new Float32Array(ND * 3), 3)); scene.add(drops);
  for (let i = 0; i < ND; i++) D.push({ on: 0, p: V(), v: V(), s: 0, t: 0, k: 0 });
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [n, k] of [['aP', 4], ['aA', 4], ['aB', 4], ['aN', 3], ['aL', 3], ['aT', 1]]) g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(NK * k), k)); g.instanceCount = NK;
  decalMat.side = T.DoubleSide; decals = new T.Mesh(g, decalMat); decals.frustumCulled = false; scene.add(decals);
}
export function drop(p, v, s = .022, k = 0) { // k: 0 피, 1 담즙, 2 불꽃
  const o = D[di = (di + 1) % ND]; o.on = 1; o.p.copy(p); o.v.copy(v); o.s = s; o.t = 0; o.k = k;
}
export function spray(p, dir, n, sp = 3, spread = .6, s = .022, k = 0) { for (let i = 0; i < n; i++) { const f = sp * rnd(.25, 1.1); drop(p, a.copy(dir).multiplyScalar(f).add(b.set(rnd(spread), rnd(spread) + .4, rnd(spread)).multiplyScalar(sp * .5)), s * rnd(.5, 1.5), k); } }
// 자리 고르기: 잔 방울이 웅덩이를 밀어내지 못하게 하고, 이미 젖은 자리에는 새로 찍지 않는다. -1이면 생략
function slot(p, n, r, type, g) {
  const now = G.uTime.value; if (type > 1 || r >= .3) return kb = (kb + 1) % NB;
  if (n.y > .5 && !type) for (let i = 0; i < NB; i++) { const w = g.aP.getW(i); if (w > r && g.aA.getX(i) === 2 && now - g.aA.getY(i) < 25 && Math.abs(g.aP.getY(i) - p.y) < .06 && Math.hypot(g.aP.getX(i) - p.x, g.aP.getZ(i) - p.z) < w * .5 - r * .5) return -1; }
  const key = `${Math.round(p.x / .15)},${Math.round(p.y / .15)},${Math.round(p.z / .15)},${Math.round(n.x)}${Math.round(n.y)}${type}`, j = cover.get(key);
  if (j !== undefined && g.aP.getW(j) > 0) return g.aP.getW(j) >= r * .85 && now - g.aA.getY(j) < 25 ? -1 : j;
  ki = (ki + 1) % (NK - NB); const i = NB + ki; if (cell[i] !== null && cover.get(cell[i]) === i) cover.delete(cell[i]); cover.set(key, i); cell[i] = key; return i;
}
export function decal(p, n, r, type = 0) {
  const g = decals.geometry.attributes, i = slot(p, n, r, type, g); if (i < 0) return; const bd = bounds(p, n); light(lp.copy(p).addScaledVector(n, .1), b);
  g.aP.setXYZW(i, p.x, p.y, p.z, r); g.aA.setXYZW(i, type, G.uTime.value, Math.random(), 0); g.aB.setXYZW(i, ...bd); g.aN.setXYZ(i, n.x, n.y, n.z); g.aL.setXYZ(i, b.x, b.y, b.z);
  for (const k of ['aP', 'aA', 'aB', 'aN', 'aL']) { g[k].addUpdateRange(i * g[k].itemSize, g[k].itemSize); g[k].needsUpdate = true; }
}
export function wipe(x0, z0, x1, z1) { const g = decals.geometry.attributes; for (let i = 0; i < NK; i++) { const x = g.aP.getX(i), z = g.aP.getZ(i); if (g.aN.getY(i) > .5 && x > x0 && x < x1 && z > z0 && z < z1) g.aP.setW(i, 0); } g.aP.clearUpdateRanges(); g.aP.needsUpdate = true; }
export const clearRanges = () => { for (const k in decals.geometry.attributes) decals.geometry.attributes[k].clearUpdateRanges?.(); };
const COL = [[.46, .02, .02], [.5, .55, .1], [1, .7, .25]];
function stepDrops(dt) {
  const ca = drops.geometry.attributes.aC;
  for (let i = 0; i < ND; i++) {
    const o = D[i]; if (!o.on) { m4.makeScale(0, 0, 0); drops.setMatrixAt(i, m4); continue; }
    o.v.y -= (o.k === 2 ? 5 : 11) * dt; o.t += dt; const l = o.v.length(), st = l * dt; a.copy(o.v).divideScalar(l || 1); const h = ray(o.p, a, st + .01);
    if (h && h.t <= st + .01) { o.on = 0; if (o.k === 0 && Math.random() < .55) decal(h.p, h.n, Math.min(.42, o.s * (4.2 + l * .7)), h.n.y === 0 && Math.random() < .6 ? 1 : 0); m4.makeScale(0, 0, 0); drops.setMatrixAt(i, m4); continue; }
    if (o.t > (o.k === 2 ? .25 : 4)) o.on = 0; o.p.addScaledVector(o.v, dt); qt.setFromUnitVectors(up, a); light(o.p, b);
    const C = COL[o.k], L = o.k === 2 ? 1 : Math.min(1.5, .3 + Math.max(b.x, b.y) * 1.3); ca.setXYZ(i, C[0] * L, C[1] * L, C[2] * L); m4.compose(o.p, qt, sc.set(o.s * .7, o.s * (.8 + l * .24), o.s * .7)); drops.setMatrixAt(i, m4);
  } drops.instanceMatrix.needsUpdate = true; ca.needsUpdate = true;
}
 const mat = (n, o) => { const m = clayMat({ wob: .003, blood: .3, ...o }); return m; };
export function dispose(root) { root.traverse(o => { if (o.isMesh) { o.material.dispose(); if (o.userData.own) o.geometry.dispose(); } }); root.removeFromParent(); }
// 단일 구체로 굴러다니는 조각(장기, 살점, 뼈, 머리)
export function gib(name, p, v, { r = .05, s = 1, mesh = null, off = null, wet = 1, beat = 0, snd = 'splat', keep = 0, hp = 1, burst = 1 } = {}) {
  const g = new T.Group(), m = mesh || new T.Mesh(I[name], mat(name)); m.scale.multiplyScalar(s); if (off) m.position.copy(off); g.add(m); scene.add(g);
  const o = { name, g, r: r * s, wet, beat, hp, burst, keep, roll: new T.Quaternion().random(), av: V(rnd(12), rnd(12), rnd(12)), sq: 0, trail: 0, t: 0, mats: [] }; g.traverse(q => q.isMesh && o.mats.push(q.material));
  o.b = new Body([p], o.r, { bounce: snd === 'bone' ? .45 : .22, fric: snd === 'bone' ? .25 : .3, onHit: (q, n, sp) => { if (o.wet && sp > 2) { decal(a.copy(q).addScaledVector(n, -o.r), n, Math.min(.35, o.r * (1.3 + sp * .22)), n.y === 0 ? 1 : 0); spray(q, n, sp > 4 ? 5 : 2, 1.4, .8, .014); } if (sp > 2.4) { o.sq = Math.min(1, sp / 7); sfx(snd, q, Math.min(1, sp / 8) * Math.min(1, .4 + o.r * 6)); } } });
  o.b.pushAll(v); gibs.push(o); if (gibs.length > 84) { const k = gibs.findIndex(q => !q.keep); killGib(gibs[k < 0 ? 0 : k]); } return o;
}
export function killGib(o) { const i = gibs.indexOf(o); if (i >= 0) gibs.splice(i, 1); o.b.remove(); dispose(o.g); o.dead = 1; }
export const meat = (p, v, n = 5, s = 1) => { for (let i = 0; i < n; i++) gib(Math.random() < .5 ? 'meat1' : 'meat2', a.set(p.x + rnd(.05), p.y + rnd(.05), p.z + rnd(.05)), V(v.x * rnd(.3, 1) + rnd(1.6), v.y * rnd(.3, 1) + rnd(.6, 3.2), v.z * rnd(.3, 1) + rnd(1.6)), { r: .026, s: s * rnd(.7, 1.35) }); };
export const bone = (p, v, n = 2, k = 'bone1') => { for (let i = 0; i < n; i++) gib(k, p, V(v.x * rnd(.4, 1) + rnd(1.8), rnd(1.5, 3.6), v.z * rnd(.4, 1) + rnd(1.8)), { r: .02, snd: 'bone', wet: Math.random() < .5 }); };
// 창자: 입자 사슬을 매 프레임 관으로 다시 짠다
export class Rope {
  constructor(pts, { rad = .026, m = M.organ, c = [1.15, .78, .66], sides = 5, lump = .35, step } = {}) {
    this.n = pts.length; this.sd = sides; this.rad = rad; this.lump = lump; const N = (this.n - 1) * sides * 6, g = this.geo = new T.BufferGeometry(); this.P = new Float32Array(N * 3); this.N = new Float32Array(N * 3);
    g.setAttribute('position', new T.BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.BufferAttribute(this.N, 3)); const col = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const k = ((i / (sides * 6)) | 0) % 2 ? .85 : 1; col.set([c[0] * k, c[1] * k, c[2] * k, 1], i * 4); } g.setAttribute('aCol', new T.BufferAttribute(col, 4)); g.setAttribute('aMat', new T.BufferAttribute(new Float32Array(N).fill(m), 1));
    this.mesh = new T.Mesh(g, clayMat({ wob: .003, blood: m === M.organ ? .35 : 0 })); this.mesh.userData.own = 1; this.mesh.frustumCulled = false; scene.add(this.mesh); this.rings = Array.from({ length: this.n }, () => Array.from({ length: sides }, () => V()));
    this.b = new Body(pts, rad * 1.1, { fric: .5, drag: .99, onHit: (q, n, s) => { if (m === M.organ && Math.random() < .3) decal(a.copy(q).addScaledVector(n, -rad), n, rnd(.05, .14)); if (s > 3) sfx('splat', q, .25); } }); for (let i = 1; i < this.n; i++) this.b.link(i - 1, i, step); for (let i = 2; i < this.n; i++) this.b.link(i - 2, i, (step || rad * 2) * 1.1, 1, .3); this.t = 0; this.build();
  }
  build() {
    const p = this.b.p; let k = 0; for (let i = 0; i < this.n; i++) { a.subVectors(p[Math.min(i + 1, this.n - 1)], p[Math.max(0, i - 1)]).normalize(); b.set(.31, .2, .93).cross(a).normalize(); c.crossVectors(a, b); const r = this.rad * (1 + this.lump * Math.sin(i * 2.3)); for (let j = 0; j < this.sd; j++) { const t = j / this.sd * 6.283; this.rings[i][j].copy(p[i]).addScaledVector(b, Math.cos(t) * r).addScaledVector(c, Math.sin(t) * r); } }
    for (let i = 0; i < this.n - 1; i++) for (let j = 0; j < this.sd; j++) { const n = (j + 1) % this.sd, A = this.rings[i][j], B = this.rings[i][n], C = this.rings[i + 1][n], E = this.rings[i + 1][j]; a.addVectors(A, C).sub(p[i]).sub(p[i + 1]).normalize(); for (const q of [A, B, C, A, C, E]) { this.P[k * 3] = q.x; this.P[k * 3 + 1] = q.y; this.P[k * 3 + 2] = q.z; this.N[k * 3] = a.x; this.N[k * 3 + 1] = a.y; this.N[k * 3 + 2] = a.z; k++; } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; const u = this.mesh.material.uniforms; light(p[this.n >> 1], u.uAmb.value, u.uKey.value);
  }
  update() { if (this.pin) { this.b.p[0].copy(this.pin()); this.b.q[0].copy(this.b.p[0]); if (this.b.sleep && this.b.p[0].distanceTo(this.last || (this.last = V())) > .01) this.b.wake(); (this.last ||= V()).copy(this.b.p[0]); } if (!this.b.sleep) this.build(); }
  kill() { this.b.remove(); dispose(this.mesh); }
}
export function spill(p, v, pin, n = 20) { const pts = Array.from({ length: n }, (_, i) => V(p.x + Math.sin(i * 1.9) * .06, p.y + Math.cos(i * 1.3) * .06, p.z + Math.cos(i * 2.3) * .06)); const r = new Rope(pts, { step: .075 }); r.b.w[0] = 0; r.pin = pin; for (let i = 2; i < n; i++) r.b.push(i, V(v.x * i / n + rnd(1), v.y * i / n + rnd(1), v.z * i / n + rnd(1))); guts.push(r); if (guts.length > 7) guts.shift().kill(); return r; }
// 혈관: at()이 위치와 방향을 채운다. 박동에 맞춰 솟고 압력이 떨어지면 방울져 흐른다
export function vessel(at, power = 1, life = 7) { const e = { at, power, life, max: life, ph: Math.random(), acc: 0, pool: 0 }; emitters.push(e); if (emitters.length > 26) emitters.shift(); return e; }
const ep = V(), ed = V();
function stepVessels(dt) {
  for (let i = emitters.length - 1; i >= 0; i--) {
    const e = emitters[i]; e.life -= dt; if (e.life <= 0 || e.at(ep, ed) === false) { emitters.splice(i, 1); continue; }
    const pr = (e.life / e.max) ** 1.4 * e.power; e.ph += dt * (1.1 + pr); const h = e.ph % 1, beat = h < .16 ? 1 : h < .3 ? .35 : h < .42 ? .7 : .08; e.acc += dt * (8 + 210 * beat * pr);
    while (e.acc > 1) { e.acc--; const s = (.6 + 4.6 * pr * (.35 + beat * .65)); drop(ep, a.copy(ed).multiplyScalar(s * rnd(.8, 1.1)).add(b.set(rnd(.25), rnd(.25), rnd(.25))), rnd(.01, .024)); }
    if (beat === 1 && !e.b1 && pr > .3) sfx('squirt', ep, pr * .3); e.b1 = beat === 1;
    e.pool += dt; if (e.pool > 1.3) { e.pool = -99; a.copy(ep); a.y += .05; const g = ray(a, b.set(0, -1, 0), 1.2); if (g && g.n.y > 0) decal(g.p, g.n, rnd(.5, .85) * Math.min(1, e.power + .2), 2); }
  }
}
const im = V(), ax = V();
function stepGibs(dt) {
  for (const o of gibs) {
    o.t += dt; const p = o.b.p[0], q = o.b.q[0], lq = liquidAt(p.x, p.z); if (lq > -90) { if (p.y < lq && !o.wetIn) { o.wetIn = 1; spray(a.copy(p).setY(lq + .03).clone(), up, 8 + o.r * 90, 2.4, .5, .02, caustic); if (caustic) sfx('hiss', p, .35); sfx('plop', p, .4 + o.r * 5); } if (p.y < lq) { q.lerp(p, .12); if (caustic && !o.med && !o.ammo) { o.melt = (o.melt || 0) + dt; if (Math.random() < dt * 7) drop(a.copy(p).setY(lq + .03), b.set(rnd(.4), rnd(.6, 1.7), rnd(.4)), rnd(.012, .026), 1); } } } if (o.beat > 0) { o.beat -= dt; const k = o.t * 1.7 % 1; if (k < .1 && !o.bt) { o.bt = 1; o.sq = -.55; o.b.wake(); o.b.push(0, V(rnd(.25), .55, rnd(.25))); spray(p, a.set(rnd(1), 1.3, rnd(1)), 7, 2.4 * Math.min(1, o.beat / 4 + .3), .25, .015); sfx('beat', p, .7); } else if (k > .3) o.bt = 0; }
    if (!o.b.sleep) { im.subVectors(p, q).multiplyScalar(60); if (o.b.touch) { ax.crossVectors(o.b.n, im).divideScalar(o.r); o.av.lerp(ax, .5); if (o.wet && (o.trail += im.length() * dt) > .13) { o.trail = 0; decal(a.copy(p).addScaledVector(o.b.n, -o.r), o.b.n, o.r * rnd(.7, 1.3) + .02); } } const l = o.av.length(); if (l > .01) { qt.setFromAxisAngle(a.copy(o.av).divideScalar(l), Math.min(l * dt, 1.2)); o.roll.premultiply(qt); } light(p, o.mats[0].uniforms.uAmb.value, o.mats[0].uniforms.uKey.value); for (const m of o.mats) { m.uniforms.uAmb.value.copy(o.mats[0].uniforms.uAmb.value); m.uniforms.uKey.value.copy(o.mats[0].uniforms.uKey.value); } }
    o.sq *= Math.exp(-dt * 9); o.g.position.copy(p); o.g.children[0].quaternion.copy(o.roll); if (o.pv) { o.g.children[0].position.copy(o.pv).applyQuaternion(o.roll).negate(); } o.g.scale.set(1 + o.sq * .4, 1 - o.sq * .5, 1 + o.sq * .4); if (o.melt) o.g.scale.multiplyScalar(Math.max(.05, 1 - o.melt / 5));
  } for (let i = gibs.length - 1; i >= 0; i--) if (gibs[i].melt > 4.8) killGib(gibs[i]);
}
export function popGib(o, dir) { const p = o.b.p[0].clone(); sfx('burst', p, .8); spray(p, dir, 26, 4, .9, .024); if (!/^(meat|bone|ribBit)/.test(o.name)) meat(p, a.copy(dir).multiplyScalar(2).clone(), 4, .8); killGib(o); } // 살점과 뼛조각은 더 쪼개지지 않고 피만 남긴다
export function stepGore(dt) { stepGibs(dt); for (const g of guts) g.update(); stepVessels(dt); stepDrops(dt); }
export function resetGore() { while (gibs.length) killGib(gibs[0]); while (guts.length) guts.pop().kill(); emitters.length = 0; for (const o of D) o.on = 0; cover.clear(); cell.fill(null); const g = decals.geometry.attributes.aP; g.array.fill(0); g.clearUpdateRanges(); g.needsUpdate = true; }
