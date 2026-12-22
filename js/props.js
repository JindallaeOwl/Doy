// 구역 소품: 형광등, 촛대, 뼈 무더기, 갈고리에 매달린 고기. 구역을 옮길 때 모두 치우고 다시 놓는다
import * as T from 'three';
import { clayMat } from './shaders.js';
import { Clay, ell, cut } from './sculpt.js';
import { CLAY as M } from './textures.js';
import { light, floorAt, ceilAt } from './world.js';
import { Rope, V, rnd, I, drop } from './gore.js';
const made = [], lamps = [], hang = []; let scene;
export const initProps = s => { scene = s; };
const once = f => { let g; return () => g ||= f(); };
let sd = 7; const sr = (a = 1, b) => { sd = (sd * 16807) % 2147483647; const r = sd / 2147483647; return b === undefined ? (r * 2 - 1) * a : a + r * (b - a); };
const stand = once(() => { // 쇠 촛대와 녹아내린 초 세 자루
  const c = new Clay(), IR = [.55, .5, .46], WX = [1.25, 1.05, .78], WD = [.8, .62, .42];
  c.tube([[0, 0, 0], [0, .05, 0]], [.15, .05], 6, M.metal, IR).tube([[0, .04, 0], [.012, .3, 0], [0, .52, .01]], [.018, .016, .02], 5, M.metal, IR);
  for (const [x, z, h] of [[0, .02, .2], [-.11, -.02, .12], [.1, .05, .15]]) { if (x) c.tube([[0, .42, 0], [x * .8, .41, z], [x, .49, z]], [.012, .012, .02], 4, M.metal, IR); c.tube([[x, .5, z], [x, .52, z]], [.02, .055], 6, M.metal, IR).tube([[x, .5, z], [x + .004, .5 + h * .6, z], [x, .5 + h, z]], [.036, .028, .025], 6, M.bone, WD, WX); for (let i = 0; i < 3; i++) { const a = i * 2.2 + x * 9; c.tube([[x + Math.cos(a) * .025, .5 + h * .8, z + Math.sin(a) * .025], [x + Math.cos(a) * .038, .5 + h * .2, z + Math.sin(a) * .038], [x + Math.cos(a) * .042, .47, z + Math.sin(a) * .042]], [.006, .01, .004], 4, M.bone, WX, WD); } }
  return c.geo();
});
const flame = once(() => { const c = new Clay(), A = [1.5, 1.1, .5], B = [1.4, .45, .1]; for (const [x, z, h] of [[0, .02, .2], [-.11, -.02, .12], [.1, .05, .15]]) c.tube([[x, .5 + h, z], [x, .53 + h, z], [x + .006, .6 + h, z]], [.006, .02, .001], 5, M.glow, A, B); return c.geo(); });
const heap = once(() => { // 뼈 무더기: 두개골 조소 하나를 여러 번 얹고 긴뼈를 사이사이에 꽂는다
  const BN = [.95, .86, .7], OL = [.6, .5, .38], sk = new Clay().body([ell([0, .02, 0], [.088, .085, .105], .03, M.bone, BN), ell([0, -.05, .055], [.055, .045, .055], .04, M.bone, BN), cut([.036, -.008, .095], [.026, .026, .035], .012, M.gore, [.2, .12, .1]), cut([-.036, -.008, .095], [.026, .026, .035], .012, M.gore, [.2, .12, .1]), cut([0, -.045, .11], [.012, .018, .025], .008, M.gore, [.2, .12, .1])], .024, .006); for (let i = -2; i < 3; i++) sk.tube([[i * .016, -.075, .1], [i * .016, -.103, .1]], [.007, .005], 4, M.bone, BN);
  const c = new Clay(), q = new T.Quaternion(), v = V(), base = [ell([0, -.12, 0], [.52, .26, .48], .05, M.bone, [.34, .27, .2])]; c.body(base, .085, .05);
  for (let i = 0; i < 26; i++) { const a = sr(3.14), r = sr(.05, .62), y = .15 - r * r * .36, d = sr(3.14), l = sr(.12, .2), t = sr(.4), p = [Math.cos(a) * r, y, Math.sin(a) * r], e = [Math.cos(d) * l, t * l, Math.sin(d) * l], w = sr(.013, .02), k = i % 4 ? BN : OL; c.tube([p.map((s, j) => s - e[j]), p.map((s, j) => s - e[j] * .85), p, p.map((s, j) => s + e[j] * .85), p.map((s, j) => s + e[j])], [w * 1.5, w * 1.7, w * .8, w * 1.7, w * 1.4], 5, M.bone, k, k); }
  for (const [x, y, z, s] of [[.02, .2, .06, 1.1], [.26, .13, .16, 1], [-.24, .14, .12, 1.05], [.1, .13, -.26, .95], [-.2, .12, -.2, 1], [.47, .06, -.06, .9], [-.42, .06, .3, .95], [.16, .07, .43, 1]]) { q.setFromEuler(new T.Euler(sr(.5), Math.atan2(x, z) + sr(.7), sr(.6))); for (let i = 0; i < sk.p.length; i += 3) { v.set(sk.p[i], sk.p[i + 1], sk.p[i + 2]).multiplyScalar(s).applyQuaternion(q); c.p.push(v.x + x, v.y + y, v.z + z); v.set(sk.n[i], sk.n[i + 1], sk.n[i + 2]).applyQuaternion(q); c.n.push(v.x, v.y, v.z); } c.c.push(...sk.c); c.m.push(...sk.m); }
  return c.geo();
});
const arch = once(() => { const c = new Clay(), n = 12; c.tube(Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [Math.cos(a) * (1 + .03 * Math.sin(i * 2.7)), Math.sin(a) * (1 + .03 * Math.sin(i * 1.9)), .05 * Math.sin(i * 2.1)]; }), Array.from({ length: n + 1 }, (_, i) => .075 + .028 * Math.sin(i * 2.3 + 1)), 6, M.bone, [.92, .78, .62], [.8, .62, .5]); return c.geo(); });
const fold = once(() => { const c = new Clay(), n = 14; c.tube(Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [Math.cos(a) * (1 + .05 * Math.sin(i * 2.2)), Math.sin(a) * (1 + .04 * Math.sin(i * 1.7)), .08 * Math.sin(i * 1.3)]; }), Array.from({ length: n + 1 }, (_, i) => .17 + .05 * Math.sin(i * 1.9)), 7, M.muscle, [.62, .46, .4], [.5, .36, .33]); return c.geo(); });
const lampG = new T.BoxGeometry(.5, .06, .14);
function put(g, x, y, z, yaw = 0, s = 1, o = { wob: 0 }) { const m = new T.Mesh(g, clayMat(o)); m.position.set(x, y, z); m.rotation.y = yaw; m.scale.setScalar(s); light(V(x, y + .5, z), m.material.uniforms.uAmb.value, m.material.uniforms.uKey.value); scene.add(m); made.push(m); return m; }
export function placeProps(lv) {
  for (const m of made) { scene.remove(m); m.material.dispose(); if (m.userData.own) m.geometry.dispose(); } for (const o of hang) o.r.kill(); made.length = lamps.length = hang.length = 0;
  for (const l of lv.lights) {
    if (l[8] === 'tube') { const g = lampG.toNonIndexed(), n = g.attributes.position.count; g.setAttribute('aCol', new T.BufferAttribute(new Float32Array(n * 4).map((_, i) => [l[3], l[4], l[5], 1][i % 4] * .85), 4)); g.setAttribute('aMat', new T.BufferAttribute(new Float32Array(n).fill(M.glow), 1)); const e = put(g, l[0], Math.min(ceilAt(l[0], l[2]) - .04, l[1] + .3), l[2]); e.userData.own = 1; lamps.push({ e, l }); }
    if (l[8] === 'candle') { const y = floorAt(l[0], l[2]), a = l[0] * 7 + l[2]; put(stand(), l[0], y, l[2], a, 1.1); lamps.push({ e: put(flame(), l[0], y, l[2], a, 1.1), l, fire: 1 }); }
  }
  for (const [x, z, yaw, w, h, k] of lv.arches || []) { const m = put(k ? arch() : fold(), x, floorAt(x, z) - .05, z, yaw, 1, { wob: 0, blood: k ? .3 : .12 }); m.scale.set(w, h, 1.3); }
  for (const [x, z, s] of lv.heaps || []) { const a = put(heap(), x, floorAt(x, z) - .02, z, x * 3 + z, s).material.uniforms.uAmb.value, m = Math.max(a.x, a.y, a.z); a.multiplyScalar(Math.min(.62, m * .6) / m); }
  for (const [x, z, L, meatOn] of lv.hang) { const y = ceilAt(x, z), n = 7, pts = Array.from({ length: n }, (_, i) => V(x, y - L * i / (n - 1), z)); if (meatOn) pts.push(V(x + .02, y - L - .75, z)); const r = new Rope(pts, { rad: .014, m: M.metal, c: [1, .9, .8], sides: 3, lump: .5 }); r.b.w[0] = 0; r.b.s = r.b.s.filter(s => s[3] === 0); r.b.fric = .1; r.b.bounce = 0; r.b.onHit = null; if (meatOn) { r.b.r[n] = .2; r.b.w[n] = .25; } const mk = k => { const m = put(I[k], x, y, z, 0, 1, { blood: .15, wob: .003 }); m.matrixAutoUpdate = false; return m; }; const o = { r, n, hook: mk('hook'), car: meatOn ? mk('carcass') : null, a: rnd(3), base: L }; r.b.push(n - 1, V(rnd(1), 0, rnd(1))); hang.push(o); }
}
export function flickProps(fl) { for (const { e, l, fire } of lamps) if (fire) { e.scale.set(1.1, 1.1 * rnd(.94, 1.05), 1.1); e.material.uniforms.uSeed.value = rnd(9); } else if (l[7]) e.visible = fl > .5; }
// 매달린 고기: 쏘면 흔들린다
export { hang };
const hq = new T.Quaternion(), hq2 = new T.Quaternion(), hm = V(), DN = V(0, -1, 0), YU = V(0, 1, 0), one3 = V(1, 1, 1);
export function stepHang() { for (const o of hang) { if (!o.r.b.sleep || !o.init) { o.r.build(); const p = o.r.b.p, a = p[o.n - 1]; hm.subVectors(a, p[o.n - 2]).normalize(); hq.setFromUnitVectors(DN, hm); hq2.setFromAxisAngle(YU, o.a); hq.multiply(hq2); o.hook.matrix.compose(a, hq, one3); if (o.car) { hm.subVectors(p[o.n], a).normalize(); hq.setFromUnitVectors(DN, hm).multiply(hq2); o.car.matrix.compose(a, hq, V(1.15, 1.15, 1.15)); } for (const m of [o.hook, o.car]) if (m) { m.matrixWorldNeedsUpdate = true; light(p[o.n - 1], m.material.uniforms.uAmb.value, m.material.uniforms.uKey.value); } o.init = 1; } if (o.car && Math.random() < .004) drop(hm.copy(o.r.b.p[o.n]).setY(o.r.b.p[o.n].y - .4), V(), .02); } }
