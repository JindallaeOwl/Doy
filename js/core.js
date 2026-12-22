// 뱃속의 심장: 천장에 매달려 뛴다. 적이 줄수록 빨라지고, 모두 죽으면 축 처져 내려온다. 터뜨리면 아래로 길이 열린다
import * as T from 'three';
import { clayMat } from './shaders.js';
import { Clay, ell } from './sculpt.js';
import { CLAY as M } from './textures.js';
import { light } from './world.js';
import { V, rnd, spray, meat, gib, vessel } from './gore.js';
import { sfx } from './audio.js';
export const core = { st: 0, t: 0, hp: 0, ph: 0, sq: 0, y: 0, m: null, at: V(), jolt: V(), near: 0 }; // st: 0 매달려 뛴다, 1 드러남, 2 터짐
let scene, geo; export const initCore = s => { scene = s; };
const HP = 380, RAD = 1.25, up = V(0, 1, 0);
function shape() {
  const c = new Clay(), A = [.72, .5, .46], B = [.5, .32, .33], F = [1.15, 1.05, .74], VN = [.34, .27, .42];
  c.body([ell([0, -.1, 0], [1, 1.15, .92], .3, M.muscle, A), ell([.22, -.75, .1], [.58, .66, .55], .4, M.organ, B), ell([.62, .55, .05], [.62, .55, .6], .25, M.organ, B), ell([-.6, .6, -.05], [.58, .52, .56], .25, M.organ, A), ell([-.1, .1, .75], [.3, .6, .25], .3, M.organ, F), ell([.1, .95, 0], [.42, .4, .4], .25, M.organ, F)], .15, .05);
  const pipe = (p, r, k) => c.tube(p, r, 7, M.organ, k, k); pipe([[0, .9, 0], [-.1, 1.6, .1], [.25, 2.6, 0], [.1, 4.8, 0]], [.4, .34, .38, .5], [.9, .74, .62]); pipe([[.6, .8, 0], [1, 1.5, .1], [1.1, 2.8, .3], [2.2, 4.8, .6]], [.28, .25, .22, .34], VN); pipe([[-.6, .8, 0], [-1.1, 1.4, -.2], [-1.2, 2.9, 0], [-2.3, 4.8, -.4]], [.26, .22, .24, .34], A); pipe([[0, .7, -.5], [.1, 1.5, -1], [-.2, 3, -1.2], [.3, 4.8, -2.2]], [.24, .2, .2, .3], VN);
  for (const s of [0, 1, 2, 3, 4, 5]) { const a = s * 1.05 + .3, x = Math.cos(a), z = Math.sin(a); c.tube([[x * .8, .55, z * .76], [x * 1.0, .1, z * .93], [Math.cos(a + .35) * .92, -.45, Math.sin(a + .35) * .85], [Math.cos(a + .1) * .6, -.98, Math.sin(a + .1) * .56]], [.07, .06, .045, .015], 5, M.organ, VN); }
  return c.geo();
}
export function placeCore(lv) {
  if (core.m) { scene.remove(core.m); core.m.material.dispose(); core.m = null; } core.st = core.t = core.sq = core.near = 0; core.jolt.set(0, 0, 0); if (!lv.core) return;
  const [x, y, z] = lv.core; core.hp = HP; core.y = y; core.at.set(x, y, z); core.m = new T.Mesh(geo ||= shape(), clayMat({ wob: .012, blood: .22 })); core.m.frustumCulled = false; scene.add(core.m); core.m.position.copy(core.at); const u = core.m.material.uniforms; light(V(x, 1.4, z), u.uAmb.value, u.uKey.value); u.uAmb.value.multiplyScalar(.5); u.uKey.value.multiplyScalar(1.1);
}
export function stepCore(dt, left, eye) { // left: 남은 적의 비율
  if (!core.m) return; const hurt = 1 - core.hp / HP, rate = core.st ? 1.9 + hurt * 1.6 : 1.7 - .95 * left, o = core.ph; core.ph += dt * rate; const f = core.ph % 1, d = core.at.distanceTo(eye);
  if (Math.floor(o) !== Math.floor(core.ph)) { sfx('beat', core.at, core.st ? 3 : 1.7); core.sq = 1; if (core.st) for (let i = 0; i < 2 + hurt * 5; i++) { const a = rnd(3.14); spray(V(core.at.x + Math.cos(a) * 1.1, core.at.y + rnd(.7), core.at.z + Math.sin(a) * 1.1), V(Math.cos(a), .2, Math.sin(a)), 4 + hurt * 9, 3, .4, .03); } }
  if (core.st) { core.t += dt; const k = Math.min(1, core.t / 1.6), s = k * k * (3 - 2 * k); core.at.y = core.y - 1.55 * s; } core.jolt.multiplyScalar(Math.exp(-dt * 7)); core.sq *= Math.exp(-dt * 7);
  const kf = Math.floor(f * 12) / 12, b = kf < .17 ? 1 : kf > .24 && kf < .42 ? .55 : 0, q = b * (core.st ? .13 : .08); core.m.scale.set(1.12 - q, (1.12 + q * .5) * (1 + (core.y - core.at.y) * .02), 1.12 - q); core.m.position.copy(core.at).add(core.jolt); core.m.rotation.set(core.jolt.z * .5, .4, -core.jolt.x * .5 + Math.sin(core.ph * .7) * .025); core.d = d;
}
export function coreRay(o, d, max) { if (!core.m) return null; const v = V().subVectors(core.at, o), b = v.dot(d), h = v.lengthSq() - b * b, r = RAD * RAD; if (h > r) return null; const t = b - Math.sqrt(r - h); return t > 0 && t < max ? { t, core: 1 } : t <= 0 && b > 0 ? { t: .05, core: 1 } : null; }
export function hitCore(at, d, dmg) { // 돌려주는 값이 1이면 터질 차례
  const n = V().subVectors(at, core.at).normalize(); spray(at, n, core.st ? 9 : 4, core.st ? 5 : 2.6, .5, .026); core.jolt.addScaledVector(d, Math.min(.05, dmg * .003)); const u = core.m.material.uniforms, h = core.m.worldToLocal(at.clone()); if (u.uNH.value < 10) u.uHole.value[u.uNH.value++].set(h.x, h.y, h.z, .16);
  if (!core.st) return 0; core.hp -= dmg; if (Math.random() < dmg / 60) { meat(at, V(n.x * 3, 1.5, n.z * 3), 1, 1.5); const L = h.clone(); vessel((p, q) => { if (!core.m) return false; core.m.localToWorld(p.copy(L)); q.copy(n); }, 1.2, 5); } return core.hp <= 0 ? 1 : 0;
}
export function burstCore() {
  if (!core.m || core.st === 2) return; const p = core.at.clone(); core.st = 2; scene.remove(core.m); core.m.material.dispose(); core.m = null; sfx('burst', p, 3); sfx('slamX', p, 2.2); sfx('rip', p, 2.4);
  for (let i = 0; i < 12; i++) { const a = i * .524, d = V(Math.cos(a), rnd(.7), Math.sin(a)); spray(V().copy(p).addScaledVector(d, .7), d, 16, 8, .5, .045); if (i % 2) meat(V().copy(p).addScaledVector(d, .8), V(d.x * 6, 2.5, d.z * 6), 3, 2.6); }
  for (let i = 0; i < 3; i++) gib('heart', p, V(rnd(3), rnd(1, 3), rnd(3)), { r: .06, s: 2.2, beat: 9, keep: 1 });
}
