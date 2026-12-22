// 못: 날아가는 못, 박힌 못, 그리고 시체·팔다리·조각을 끌고 가 벽에 꽂는 핀.
import * as T from 'three';
import { G, nailMat } from './shaders.js';
import { ray, light } from './world.js';
import { bodies } from './physics.js';
import { V, rnd, spray, decal } from './gore.js';
import { sfx } from './audio.js';
const N = 240, UP = V(0, 1, 0), M = new T.Matrix4(), q = new T.Quaternion(), one = V(1.5, 1.35, 1.5), zero = new T.Matrix4().makeScale(0, 0, 0), K = V();
export const fly = [], stuck = [], pins = []; let im, root;
export function initNails(scene) {
  root = scene; const a = new T.CylinderGeometry(.011, .009, .24, 5).toNonIndexed(), b = new T.CylinderGeometry(.03, .03, .018, 6).toNonIndexed().translate(0, .12, 0), g = new T.BufferGeometry();
  for (const k of ['position', 'normal']) { const x = a.attributes[k].array, y = b.attributes[k].array, z = new Float32Array(x.length + y.length); z.set(x); z.set(y, x.length); g.setAttribute(k, new T.BufferAttribute(z, 3)); }
  g.setAttribute('aL', new T.InstancedBufferAttribute(new Float32Array(N * 3), 3)); im = new T.InstancedMesh(g, nailMat, N); im.frustumCulled = false; scene.add(im);
}
const pose = (p, d, out = 0) => { q.setFromUnitVectors(UP, K.copy(d).negate()); return new T.Matrix4().compose(V().copy(p).addScaledVector(d, .045 - out), q, one); };
export function stick(p, d, mesh) { // mesh가 있으면 그 부위에 붙어 함께 움직인다
  const m = pose(p, d.clone().add(V(rnd(.07), rnd(.07), rnd(.07))).normalize()), s = { m, mesh: null, a: V() }; if (mesh) { mesh.updateWorldMatrix(true, false); s.mesh = mesh; s.m = mesh.matrixWorld.clone().invert().multiply(m).scale(K.set(.7, .9, .7)); } else light(V().copy(p).addScaledVector(d, -.35), s.a, K);
  stuck.push(s); if (stuck.length > N - 40) stuck.splice(stuck.findIndex(o => !o.mesh) >>> 0 || 0, 1); return s;
}
// 몸의 입자 하나를 못에 꿰어 진행 방향의 벽까지 끌고 간다. 벽이 멀면 실패한다
export function pin(b, i, d, max = 6, up = 0, o = {}) {
  if (!bodies.has(b) || b.off[i] || pins.some(o => o.b === b && o.i === i)) return false; const mine = pins.filter(o => o.b === b); if (mine.length >= 4) return false;
  const h = ray(b.p[i], d, max); if (!h || h.n.y > .5 && !o.floor) return false; const to = h.p.clone().addScaledVector(h.n, Math.max(.03, b.r[i] * .55));
  if (up && to.y < up) { const k = ray(V(b.p[i].x, up, b.p[i].z), d, max); if (k && Math.hypot(k.p.x - h.p.x, k.p.z - h.p.z) < .2) to.y = up; }
  if (mine.length && to.distanceTo(b.p[i]) > .3) return false; // 이미 꽂힌 몸은 늘어나지 않을 만큼만 더 꽂는다
  pins.push({ b, i, to, n: h.n, w: b.w[i], v: o.v || 16, on: 0, trail: o.trail }); b.w[i] = 0; b.wake(); if (pins.length > 40) free(pins[0]); return true;
}
function free(o) { const k = pins.indexOf(o); if (k >= 0) pins.splice(k, 1); o.b.w[o.i] = o.w; o.b.q[o.i].copy(o.b.p[o.i]); o.b.pinned = pins.some(x => x.b === o.b && x.on); o.b.wake(); }
export function stepPins(dt) {
  for (const o of [...pins]) { const b = o.b, p = b.p[o.i]; if (!bodies.has(b)) { pins.splice(pins.indexOf(o), 1); continue; } if (b.off[o.i]) { free(o); continue; }
    if (!o.on) { const l = K.subVectors(o.to, p).length(), s = o.v * dt; if (l <= s) { p.copy(o.to); o.on = 1; b.pinned = true; const at = o.to.clone().addScaledVector(o.n, -.02); sfx('pinned', p); decal(at, o.n, rnd(.2, .34), 1); spray(p, o.n, 12, 3, .8, .022); } else { if (o.trail) { K.divideScalar(l); spray(p, K.clone().negate(), 3, 1.6, .7, .024); p.addScaledVector(K, s); } else p.addScaledVector(K, s / l); } } b.q[o.i].copy(p); }
}
export function drawNails() {
  let i = 0; const L = im.geometry.attributes.aL; const put = (m, a) => { im.setMatrixAt(i, m); L.setXYZ(i++, a.x, a.y, a.z); };
  for (let k = stuck.length - 1; k >= 0; k--) { const s = stuck[k]; if (s.mesh) { let r = s.mesh; while (r.parent) r = r.parent; if (r !== root) { stuck.splice(k, 1); continue; } s.mesh.updateWorldMatrix(true, false); M.multiplyMatrices(s.mesh.matrixWorld, s.m); light(K.setFromMatrixPosition(M), s.a, V()); put(M, s.a); } else put(s.m, s.a); }
  for (const f of fly) if (i < N) put(pose(V().copy(f.p).addScaledVector(f.o, Math.max(0, 1 - f.l / 7)), f.d, .04), f.a);
  im.count = i; im.instanceMatrix.needsUpdate = L.needsUpdate = true;
}
export function resetNails() { fly.length = stuck.length = 0; while (pins.length) pins.pop(); }
