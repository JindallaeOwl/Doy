// 화염병과 불: 날아가 깨지면 바닥에 불이 번지고, 닿은 것은 몸에 불이 붙어 타들어 간다
import * as T from 'three';
import { G, flameMat, clayMat } from './shaders.js';
import { Clay } from './sculpt.js';
import { CLAY } from './textures.js';
import { V, rnd, I, gib, drop, decal } from './gore.js';
import { enemies, limbs } from './enemy.js';
import { floorAt, liquidAt, ray, sees, SOLID, light } from './world.js';
import { sfx } from './audio.js';
const NF = 170, YU = V(0, 1, 0), m4 = new T.Matrix4(), q = new T.Quaternion(), s3 = V(), p3 = V(), hash = n => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); };
let mesh, scene, n = 0, t = 0, crack = 0, burnt = 0; export const cells = [], bottles = [];
export function initFire(s) {
  scene = s; const f = new Clay(); for (const [x, z, h, r] of [[0, 0, 1, .16], [.12, .05, .66, .1], [-.11, .07, .74, .11]]) f.tube([[x, 0, z], [x * 1.2, h * .22, z], [x * .8 + .04, h * .58, z * .8], [x * .5 - .03, h, z * .5]], [r * .7, r, r * .6, .004], 5, CLAY.glow, [1.7, 1.25, .45], [1.1, .17, .04]);
  mesh = new T.InstancedMesh(f.geo(), flameMat, NF); mesh.geometry.setAttribute('aS', new T.InstancedBufferAttribute(new Float32Array(NF), 1)); mesh.frustumCulled = false; scene.add(mesh);
}
function flame(p, h, w, seed) { if (n >= NF) return; const f = Math.floor(t * 12), r = hash(seed * 3.7 + f * 1.3); q.setFromAxisAngle(YU, r * 6.28); mesh.setMatrixAt(n, m4.compose(p, q, s3.set(w * (.85 + r * .3), h * (.7 + hash(seed + f * 2.1) * .55), w * (.85 + r * .3)))); mesh.geometry.attributes.aS.setX(n++, seed + f * 7.3); }
export function throwMol(o, v) { const g = new T.Mesh(I.mol, clayMat({ wob: .002 })); scene.add(g); bottles.push({ p: o.clone(), v: v.clone(), g, r: 0, t: 0 }); }
// 깨지는 순간: 유리가 튀고 기름이 퍼지면서 가까운 곳부터 차례로 불이 붙는다
export function shatter(at, nr, hit) {
  sfx('glass', at, 1.6); sfx('fwoosh', at, 1.8); for (let i = 0; i < 46; i++) { const a = rnd(3.14), r = rnd(1, 5); drop(at, V(Math.cos(a) * r + nr.x * 2, rnd(.5, 4.5), Math.sin(a) * r + nr.z * 2), rnd(.014, .032), 2); }
  for (let i = 0; i < 7; i++) gib('shard', at, V(rnd(2.6) + nr.x * 2, rnd(1.5, 3.5), rnd(2.6) + nr.z * 2), { r: .012, wet: 0, snd: 'glint', burst: 0 });
  if (hit) { ignite(hit, 6); hit.boss || hit.scald(34); } const c = at.clone().addScaledVector(nr, .25), w = ray(c, V(0, -1, 0), 9); if (!w) return; const y = Math.max(w.p.y, liquidAt(c.x, c.z) > -90 ? liquidAt(c.x, c.z) : -99), o = V(c.x, y + .35, c.z);
  for (let i = 0; i < 26; i++) { const r = i ? 1.75 * Math.sqrt(hash(i * 1.7 + at.x)) : 0, a = i * 2.4 + at.z, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; let f = floorAt(x, z); if (f >= SOLID) continue; const lq = liquidAt(x, z); if (lq > -90) f = Math.max(f, lq); if (Math.abs(f - y) > .7) continue; const p = V(x, f, z); if (r > .3 && !sees(o, V(x, f + .3, z))) continue; cells.push({ p, t: -r * .22, life: rnd(5.2, 6.8) - r * .7, s: rnd(.75, 1.25) * (1.15 - r * .28), seed: Math.random() * 90, wet: lq > -90 }); }
  while (cells.length > 78) cells.shift(); for (const e of [...enemies]) if (e.pos.distanceTo(V(c.x, e.pos.y, c.z)) < 1.6 && Math.abs(e.pos.y - y) < 1.6) ignite(e, 5);
}
export function ignite(e, d = 4) { if (e.dying !== undefined || e.gone || e.under) return; if (!e.fire) { sfx('catch', e.pos, 1.2); e.fire = { t: d, tick: 0, seed: Math.random() * 90 }; if (e.panicked === undefined && !e.boss) e.panic = { A: 2.6, B: 1.8, C: 3, E: 1.4 }[e.k] || 0; e.panicked = 1; } e.fire.t = Math.max(e.fire.t, d); }
// 불이 붙는 자리: 몸통, 머리, 어깨, 무릎. 떨어져 나간 부위에는 붙지 않는다
const SPOT = [[0, 'pe', .5], [1, 'be', .62], [2, 'cL', .6], [2, 'cR', .5], [3, 'hd', .5], [6, 'aUL', .36], [9, 'aUR', .36], [7, 'aLL', .28], [10, 'aLR', .28], [12, 'tUL', .4], [15, 'tUR', .4]];
function body(e, dt, P) {
  const f = e.fire, k = Math.min(1, f.t * 1.4); if (e.boss) { let i = 0; for (const j in e.J) { const p = e.J[j]; if (p?.isVector3 && i++ < 9) flame(p, 1.9 * k, 1.5 * k, f.seed + i * 5); } } else if (e.spots) e.spots.forEach((p, i) => { if (i % 2 === 0) flame(p3.copy(p).setY(p.y - .08), .8 * k, .55 * k, f.seed + i * 3); }); else for (const [j, part, s] of SPOT) if (e.has(part)) flame(p3.copy(e.R[j]).setY(e.R[j].y - .08), s * 1.75 * k, s * 1.15 * k, f.seed + j * 3 + s);
  if (!e.boss) e.char.value = Math.min(.8, e.char.value + dt * .13); if (Math.random() < .25) { const p = e.boss ? e.J.W || e.pos : e.R[Math.floor(Math.random() * Math.min(11, e.R.length))]; drop(p, V(rnd(.6), rnd(1, 2.6), rnd(.6)), .016, 2); }
  if ((f.tick -= dt) < 0) { f.tick = .25; if (e.boss) { const js = Object.values(e.J).filter(p => p?.isVector3), a = js[Math.floor(Math.random() * js.length)], o = V().copy(e.pos).addScaledVector(e.fwd, 5).setY(e.pos.y + 2.2), d = V().subVectors(a, o).normalize(), h = e.raycast(o, d, 12); if (h) { e.hurt(h, d, 13, .2); e.after(); } } else { if (e.mode !== 'rag') e.scald(7); for (const o of enemies) if (o !== e && !o.fire && !o.boss && o.pos.distanceTo(e.pos) < .95 && Math.random() < .22) ignite(o, 3.5); } }
  if ((f.t -= dt) <= 0) { e.fire = null; sfx('hiss', e.pos, .7); }
}
export function stepFire(dt, P) {
  t += dt; n = 0;
  for (let i = bottles.length - 1; i >= 0; i--) { const b = bottles[i]; b.t += dt; b.v.y -= 10.5 * dt; const l = b.v.length(), d = V().copy(b.v).divideScalar(l), h = trace(d, l * dt + .1, b.p); if (h.e || h.w || h.o || h.limb || h.core) { bottles.splice(i, 1); scene.remove(b.g); b.g.material.dispose(); shatter(h.at.clone().addScaledVector(d, -.06), h.w ? h.w.n : V(-d.x, 0, -d.z), h.e); continue; } b.p.addScaledVector(b.v, dt); if (b.p.y < -30 || b.t > 8) { bottles.splice(i, 1); scene.remove(b.g); b.g.material.dispose(); continue; }
    const r = Math.floor(b.t * 20) / 20; b.g.position.copy(b.p); b.g.rotation.set(-r * 13, Math.atan2(d.x, d.z), .3, 'YXZ'); b.g.scale.setScalar(2.2); light(b.p, b.g.material.uniforms.uAmb.value); b.g.material.uniforms.uAmb.value.add(V(.7, .35, .1)); flame(p3.copy(b.p), .42, .34, 9); for (let j = 0; j < 2; j++) drop(b.p, V(rnd(.7), rnd(.7), rnd(.7)), .018, 2); }
  for (let i = cells.length - 1; i >= 0; i--) { const c = cells[i], o = c.t; c.t += dt; if (c.t < 0) continue; if (o < 0 && !c.wet) decal(c.p, YU, rnd(.35, .6), 3); if (c.t > c.life) { cells.splice(i, 1); continue; } const u = Math.min(1, c.t / .16) * Math.min(1, (c.life - c.t) / .9), pop = 1 + Math.max(0, .5 - c.t) * 1.5; flame(c.p, .82 * 1.45 * c.s * u * pop, 1.35 * c.s * (.35 + .65 * u), c.seed); if (Math.random() < .035) drop(p3.set(c.p.x + rnd(.2), c.p.y + .4, c.p.z + rnd(.2)), V(rnd(.4), rnd(1.4, 3), rnd(.4)), .016, 2); }
  const live = cells.filter(c => c.t > .05 && c.life - c.t > .4), on = (p, r) => live.some(c => Math.hypot(c.p.x - p.x, c.p.z - p.z) < r && p.y - c.p.y < .9 && p.y - c.p.y > -.5);
  if (live.length) { for (const e of [...enemies]) if (e.boss ? live.some(c => Math.hypot(c.p.x - e.pos.x, c.p.z - e.pos.z) < 2.2) : on(e.D.float ? p3.copy(e.pos).setY(e.pos.y) : e.mode === 'rag' ? p3.copy(e.R[1]).setY(e.R[1].y - .1) : e.pos, .4 + (e.D.r || 0) * .4)) ignite(e, e.mode === 'rag' ? 2.5 : 4); if ((burnt -= dt) < 0 && !P.dead && on(P.pos, .42)) { burnt = .4; P.hurt(7); sfx('hiss', null, .6); } }
  for (const e of [...enemies]) if (e.fire) body(e, dt, P);
  if ((crack -= dt) < 0) { crack = rnd(.05, .16); const c = live[Math.floor(Math.random() * live.length)]; if (c) sfx('crackle', c.p, .8); else { const e = enemies.find(e => e.fire); if (e) sfx('crackle', e.pos, .7); } if (live.length && (stepFire.r = (stepFire.r || 0) + 1) % 5 === 0) sfx('burn', c.p, Math.min(1.2, .4 + live.length * .03)); }
  mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.aS.needsUpdate = true;
}
let trace; export const setTrace = f => trace = f;
// 장면을 비추는 불빛 둘: 가까운 불 무더기와 불붙은 적(또는 날아가는 병)
export function fireLights(P, a, b, ca, cb) {
  const live = cells.filter(c => c.t > 0), fl = .82 + .18 * hash(Math.floor(t * 12)); ca.set(0, 0, 0); cb.set(0, 0, 0);
  if (live.length) { let near = live[0], d = 1e9; for (const c of live) { const l = c.p.distanceToSquared(P.pos); if (l < d) { d = l; near = c; } } let x = 0, y = 0, z = 0, k = 0; for (const c of live) if (c.p.distanceTo(near.p) < 3.6) { x += c.p.x; y += c.p.y; z += c.p.z; k++; } a.set(x / k, y / k + .75, z / k, 9); ca.set(1.5, .86, .4).multiplyScalar(Math.min(1, k / 9) * fl); }
  const m = bottles[0] || enemies.filter(e => e.fire).sort((p, q) => p.pos.distanceToSquared(P.pos) - q.pos.distanceToSquared(P.pos))[0]; if (m) { const p = m.p || m.pos, k = m.fire ? Math.min(1, m.fire.t) : .7; b.set(p.x, p.y + (m.p ? .1 : 1.3), p.z, 5.5); cb.set(.85, .5, .24).multiplyScalar(k * (.8 + .2 * hash(Math.floor(t * 12) + 9))); }
}
export function resetFire() { cells.length = 0; for (const b of bottles.splice(0)) { scene.remove(b.g); b.g.material.dispose(); } mesh.count = 0; mesh.visible = false; }
