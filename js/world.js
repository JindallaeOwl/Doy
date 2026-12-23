// 섹터 방식 월드: 1m 칸마다 바닥/천장 높이가 있고, 충돌·레이캐스트·조명 굽기가 모두 이 격자를 쓴다.
import * as T from 'three';
import { WALL as W } from './textures.js';
import { worldMat } from './shaders.js';
import { buildBones, lodBones } from './ossuary.js';
const lidMat = worldMat.clone(); lidMat.uniforms = worldMat.uniforms; lidMat.side = T.DoubleSide;
export const N = 64, SOLID = 99;
export const F = new Float32Array(N * N).fill(SOLID), C = new Float32Array(N * N).fill(SOLID);
const TX = Array.from({ length: N * N }, () => [0, 3, 5]);
const id = (x, z) => x < 0 || z < 0 || x >= N || z >= N ? 0 : (z | 0) * N + (x | 0);
export const floorAt = (x, z) => F[id(Math.floor(x), Math.floor(z))], ceilAt = (x, z) => C[id(Math.floor(x), Math.floor(z))];
function carve(x0, z0, x1, z1, f, c, w, fl, ce = W.ceil) { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const i = id(x, z); F[i] = f; C[i] = c; TX[i] = [w, fl, ce]; } }
export const LQ = new Float32Array(N * N).fill(-99); // 액체 표면 높이
export const liquidAt = (x, z) => LQ[id(Math.floor(x), Math.floor(z))];
export let caustic = 0; let soft = 0; // 산성 액체인가, 벽이 살인가
export const LIGHTS = []; let AMB = [.17, .13, .12];
export function ray(o, d, max = 60) { // DDA. 바닥·천장·벽에 닿은 지점을 돌려준다
  let x = Math.floor(o.x), z = Math.floor(o.z), t = 0, n = [0, 0, 0]; const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
  const dx = Math.abs(1 / (d.x || 1e-9)), dz = Math.abs(1 / (d.z || 1e-9)); let tx = (sx > 0 ? x + 1 - o.x : o.x - x) * dx, tz = (sz > 0 ? z + 1 - o.z : o.z - z) * dz;
  for (let k = 0; k < 140 && t < max; k++) {
    const i = id(x, z), y0 = o.y + d.y * t, t1 = Math.min(tx, tz, max), y1 = o.y + d.y * t1;
    if (y0 < F[i] - 1e-4 || y0 > C[i] + 1e-4) { if (t === 0) return null; return hit(o, d, t, n); }
    if (y1 < F[i]) return hit(o, d, (F[i] - o.y) / d.y, [0, 1, 0]); if (y1 > C[i]) return hit(o, d, (C[i] - o.y) / d.y, [0, -1, 0]);
    if (tx < tz) { t = tx; tx += dx; x += sx; n = [-sx, 0, 0]; } else { t = tz; tz += dz; z += sz; n = [0, 0, -sz]; }
  } return null;
}
const hit = (o, d, t, n) => ({ t, p: new T.Vector3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t), n: new T.Vector3(...n) });
const _d = new T.Vector3();
export function sees(a, b) { _d.subVectors(b, a); const l = _d.length(); _d.divideScalar(l); const h = ray(a, _d, l); return !h || h.t > l - .02; }
// 구 충돌: 닿으면 p를 밀어내고 out에 법선을 넣는다
export function collide(p, r, out) {
  let c = 0; const cx = Math.floor(p.x), cz = Math.floor(p.z);
  const f = F[id(cx, cz)], ce = C[id(cx, cz)];
  if (f < SOLID) { if (p.y < f + r && p.y > f - .7) { p.y = f + r; out.set(0, 1, 0); c = 1; } if (p.y > ce - r) { p.y = ce - r; out.set(0, -1, 0); c = 1; } }
  for (let z = Math.floor(p.z - r); z <= Math.floor(p.z + r); z++) for (let x = Math.floor(p.x - r); x <= Math.floor(p.x + r); x++) {
    const i = id(x, z); if (x === cx && z === cz) { if (f === SOLID || p.y < f - .7) { const nx = p.x - x - .5, nz = p.z - z - .5; if (Math.abs(nx) > Math.abs(nz)) { p.x += Math.sign(nx) * .1; out.set(Math.sign(nx), 0, 0); } else { p.z += Math.sign(nz) * .1; out.set(0, 0, Math.sign(nz)); } c = 1; } continue; }
    if (p.y >= F[i] + r && p.y <= C[i] - r) continue;
    const qx = Math.min(x + 1, Math.max(x, p.x)), qz = Math.min(z + 1, Math.max(z, p.z)); let qy = p.y; if (F[i] < SOLID && p.y > F[i] && p.y < C[i]) qy = p.y - F[i] < C[i] - p.y ? F[i] : C[i];
    const dx = p.x - qx, dy = p.y - qy, dz = p.z - qz, l = Math.hypot(dx, dy, dz); if (l < r && l > 1e-5) { const k = (r - l) / l; p.x += dx * k; p.y += dy * k; p.z += dz * k; out.set(dx / l, dy / l, dz / l); c = 1; }
  } return c;
}
// 캐릭터 이동: 0.45m 이하 턱은 오르고, 벽은 미끄러진다
let plug = 0; export const setPlug = v => { plug = v; }; // 보스가 나온 구멍에는 아무도 발을 들이지 못한다
export function walk(p, dx, dz, r, y, h = 1.6) {
  const ok = (x, z) => { for (const a of [-r, r]) for (const b of [-r, r]) { const i = id(Math.floor(x + a), Math.floor(z + b)); if (plug && inExit(x + a, z + b) || F[i] > y + .45 || C[i] - Math.max(F[i], y) < h) return 0; } return 1; };
  const m = Math.ceil(Math.hypot(dx, dz) / .1) || 1, R0 = r; for (let i = 0; i < m; i++) { r = R0; if (!ok(p.x, p.z)) r = .1; /* 턱에 끼었으면 중심만 검사해 빠져나오게 한다 */ if (ok(p.x + dx / m, p.z)) p.x += dx / m; if (ok(p.x, p.z + dz / m)) p.z += dz / m; }
}
export function support(x, z, r) { let f = -99; for (const a of [-r, r]) for (const b of [-r, r]) { const v = floorAt(x + a, z + b); if (v < SOLID) f = Math.max(f, v); } return f; }
function bakeAt(p, n, a, fl) {
  a.set(...AMB); fl.set(0, 0, 0);
  for (const L of LIGHTS) { const d = new T.Vector3(L[0] - p.x, L[1] - p.y, L[2] - p.z), l = d.length(); if (l > L[6]) continue; d.divideScalar(l); const nd = n ? Math.max(0, n.dot(d)) : .75; if (nd <= 0) continue; const h = ray(p, d, l); if (h && h.t < l - .25) continue; const k = (1 - l / L[6]) ** 2 * (.25 + .75 * nd) * 1.9, q = L[7] ? fl : a; q.x += L[3] * k; q.y += L[4] * k; q.z += L[5] * k; }
}
const VL = new Float32Array(N * N * 9);
export function light(p, amb, key) {
  let x = Math.floor(p.x), z = Math.floor(p.z), i = id(x, z) * 9; const f = worldMat.uniforms.uFlick.value;
  amb.set(VL[i] + VL[i + 3] * f, VL[i + 1] + VL[i + 4] * f, VL[i + 2] + VL[i + 5] * f); if (key) key.set(VL[i + 6], VL[i + 7], VL[i + 8]);
}
// 구역 불러오기. 한 번 구운 구역은 보관했다가 그대로 되살린다
let LIQ = W.blood; const cache = new Map(); let cur = null, ex = null;
export function loadLevel(scene, lv) {
  if (cur) cur.mesh.visible = cur.lid.visible = cur.bones.visible = false; caustic = lv.acid ? 1 : 0; soft = lv.soft ? 1 : 0; worldMat.uniforms.uSoft.value = soft; LIQ = lv.acid ? W.acid : W.blood; LIGHTS.length = 0; LIGHTS.push(...lv.lights); AMB = lv.amb; ex = lv.exit; worldMat.uniforms.uPit.value.set(ex.x, ex.y, ex.z); cur = cache.get(lv);
  if (cur) { F.set(cur.F); C.set(cur.C); LQ.set(cur.LQ); VL.set(cur.VL); cur.mesh.visible = cur.lid.visible = cur.bones.visible = true; setLid(0); return; }
  F.fill(SOLID); C.fill(SOLID); LQ.fill(-99); VL.fill(0); for (let i = 0; i < N * N; i++) TX[i] = [0, 3, 5];
  const pool = (x0, z0, x1, z1, f, l, c, w, ce) => { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const i = id(x, z), o = TX[i]; carve(x, z, x + 1, z + 1, f, c ?? C[i], w ?? o[0], lv.bed ?? W.flag, ce ?? o[2]); LQ[i] = l; } };
  lv.carve({ carve, pool, id, F, C }); for (let i = 0; i < N * N; i++) if (LQ[i] <= F[i]) LQ[i] = -99;
  BW.length = 0; setExit(1); const mesh = buildWorld(scene), bones = buildBones(BW, bakeAt); scene.add(bones); setExit(0); const lid = buildLid(scene, lv.lid); cur = { mesh, lid, bones, F: F.slice(), C: C.slice(), LQ: LQ.slice(), VL: VL.slice() }; cache.set(lv, cur);
}
export const lodWorld = eye => lodBones(cur.bones, eye, (x, z) => floorAt(x, z) < SOLID);
export const inExit = (x, z, m = 0) => x > ex.x - m && x < ex.x + 3 + m && z > ex.z - m && z < ex.z + 3 + m;
export function setExit(open) { for (let z = ex.z; z < ex.z + 3; z++) for (let x = ex.x; x < ex.x + 3; x++) F[id(x, z)] = open ? ex.y - 9 : ex.y; }
// 출구 뚜껑: 네 갈래로 찢어지며 아래로 젖혀진다
function buildLid(scene, tx) {
  const P = [], NN = [], U = [], B = [], L = [], H = [], a = new T.Vector3(), fl = new T.Vector3(), n = new T.Vector3(0, 1, 0), M = 6, S = 3 / M;
  const tri = vs => { const cx = (vs[0][0] + vs[1][0] + vs[2][0]) / 3 - 1.5, cz = (vs[0][1] + vs[1][1] + vs[2][1]) / 3 - 1.5, h = Math.abs(cx) > Math.abs(cz) ? (cx > 0 ? 0 : 1) : cz > 0 ? 2 : 3; for (const [x, z] of vs) { const p = new T.Vector3(ex.x + x, ex.y, ex.z + z); P.push(p.x, p.y, p.z); NN.push(0, 1, 0); U.push(p.x / 4, p.z / 4, tx); bakeAt(p.clone().setY(ex.y + .03), n, a, fl); B.push(a.x, a.y, a.z); L.push(fl.x, fl.y, fl.z); H.push(h); } };
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(v => v.map(k => k * S)); if (i === j || i + j !== M - 1) { tri([q[0], q[2], q[1]]); tri([q[0], q[3], q[2]]); } else { tri([q[0], q[3], q[1]]); tri([q[1], q[3], q[2]]); } }
  const g = new T.BufferGeometry(); for (const [k, v] of [['position', P], ['normal', NN], ['aUV', U], ['aBake', B], ['aFl', L]]) g.setAttribute(k, new T.Float32BufferAttribute(v, 3));
  const m = new T.Mesh(g, lidMat); m.frustumCulled = false; m.userData = { P: Float32Array.from(P), H }; scene.add(m); return m;
}
export function setLid(t) { // t: 0 닫힘 → 1 완전히 젖혀짐
  const { P, H } = cur.lid.userData, A = cur.lid.geometry.attributes.position, a = t * 1.5, c = Math.cos(a), s = Math.sin(a), r = 1 - t * .25;
  for (let i = 0; i < H.length; i++) { const x = P[i * 3] - ex.x, z = P[i * 3 + 2] - ex.z, h = H[i], d = [3 - x, x, 3 - z, z][h] * r, k = d * c + t * .03, y = ex.y - d * s; h === 0 ? A.setXYZ(i, ex.x + 3 - k, y, P[i * 3 + 2]) : h === 1 ? A.setXYZ(i, ex.x + k, y, P[i * 3 + 2]) : h === 2 ? A.setXYZ(i, P[i * 3], y, ex.z + 3 - k) : A.setXYZ(i, P[i * 3], y, ex.z + k); } A.needsUpdate = true;
}
const BW = []; // 입체 뼈를 박을 벽 칸
// 납골 벽은 면이 안쪽으로 불규칙하게 꺼진다. 위치만의 함수라 이웃한 면끼리 벌어지지 않는다
function relief(p) {
  let x = 0, z = 0, b = 0, o = 0; for (const a of [-.02, .02]) for (const c of [-.02, .02]) { const i = id(Math.floor(p.x + a), Math.floor(p.z + c)); if (F[i] === SOLID) continue; o++; x += Math.sign(a); z += Math.sign(c); if (TX[i][0] === W.bones || soft) b++; }
  if (!b || b < o) return null; if (soft) { const s = Math.sin(p.x * 1.9 + p.y * 1.3) * Math.sin(p.z * 2.1 - p.y * 1.7) + .6 * Math.sin(p.y * 4.3 + p.x * 1.1 + p.z * 1.4), h = .24 * Math.min(1, Math.max(0, .5 + s * .5)), l = Math.hypot(x, z) || 1; return [-x / l * h, -z / l * h, h]; } const s = Math.sin(p.x * 5.1 + p.y * 3.7) * Math.sin(p.z * 4.7 - p.y * 4.3 + p.x) + Math.sin(p.y * 7.9 + p.x * 2.3 + p.z * 3.1), h = .02 + .075 * Math.max(0, 1 + s * .75), l = Math.hypot(x, z) || 1; return [-x / l * h, -z / l * h, h];
}
function buildWorld(scene) {
  const P = [], NN = [], U = [], B = [], L = [], I = [], a = new T.Vector3(), fl = new T.Vector3(), q = new T.Vector3();
  const quad = (o, u, v, n, uv, tx, rl) => { // 0.5m 단위로 나눠 정점 조명을 굽는다
    const lu = u.length(), lv = v.length(), nu = Math.max(1, Math.round(lu * 2)), nv = Math.max(1, Math.round(lv * 2)), s = P.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      q.copy(o).addScaledVector(u, i / nu).addScaledVector(v, j / nv); const d = rl && j && j < nv ? relief(q) : null; P.push(q.x + (d ? d[0] : 0), q.y, q.z + (d ? d[1] : 0)); NN.push(n.x, n.y, n.z); const [s1, t1] = uv(q); U.push(s1 / 4, t1 / 4, tx);
      const w = q.clone().addScaledVector(n, .03).addScaledVector(u, (i / nu < .5 ? .02 : -.02) / lu).addScaledVector(v, (j / nv < .5 ? .02 : -.02) / lv); bakeAt(w, n, a, fl);
      let ao = tx === W.bones ? .8 - (d ? d[2] * 2.2 : 0) : soft && d ? 1.08 - d[2] * 2 : 1; for (const [dx, dz] of [[.35, 0], [-.35, 0], [0, .35], [0, -.35]]) { const f2 = floorAt(w.x + dx, w.z + dz), c2 = ceilAt(w.x + dx, w.z + dz); if (w.y < f2 - .05 || w.y > c2 + .05) ao -= .16; } if (!n.y) { if (w.y - floorAt(w.x, w.z) < .1 || ceilAt(w.x, w.z) - w.y < .1) ao -= .3; }
      B.push(a.x * ao, a.y * ao, a.z * ao); L.push(fl.x * ao, fl.y * ao, fl.z * ao);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = s + j * (nu + 1) + i, m = k + nu + 1; I.push(k, k + 1, m + 1, k, m + 1, m); }
  }, V = (x, y, z) => new T.Vector3(x, y, z);
  for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
    const i = id(x, z); if (F[i] === SOLID) continue; const f = F[i], c = C[i], [w, tf, tc] = TX[i];
    quad(V(x, f, z + 1), V(1, 0, 0), V(0, 0, -1), V(0, 1, 0), p => [p.x, p.z], tf); if (LQ[i] > -90) quad(V(x, LQ[i], z + 1), V(1, 0, 0), V(0, 0, -1), V(0, 1, 0), p => [p.x, p.z], LIQ); quad(V(x, c, z), V(1, 0, 0), V(0, 0, 1), V(0, -1, 0), p => [p.x, p.z], tc);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = id(x + dx, z + dz), n = V(-dx, 0, -dz), o = V(x + (dx > 0 ? 1 : 0), 0, z + (dz > 0 ? 1 : 0)), u = V(-dz, 0, dx); if (dx < 0) o.z += 1, u.set(0, 0, -1); if (dx > 0) u.set(0, 0, 1); if (dz > 0) o.x += 1, u.set(-1, 0, 0); if (dz < 0) u.set(1, 0, 0);
      const uv = p => [dx ? p.z : p.x, p.y]; const f2 = F[j], c2 = C[j];
      if (f2 > f) { const top = Math.min(f2, c); const step = f2 < SOLID && f2 - f < .5; quad(V(o.x, f, o.z), u, V(0, top - f, 0), n, uv, f2 === SOLID ? w : step && w !== W.flesh && !soft ? W.step : TX[j][0], f2 === SOLID); if (!step && (f2 === SOLID ? w : TX[j][0]) === W.bones) BW.push({ o: V(o.x, f, o.z), u: u.clone(), n: n.clone(), h: top - f }); }
      if (f2 < SOLID && c2 < c) quad(V(o.x, Math.max(c2, f), o.z), u, V(0, c - Math.max(c2, f), 0), n, uv, w);
    }
    q.set(x + .5, Math.min((inExit(x + .5, z + .5) ? ex.y : f) + 1.1, c - .2), z + .5); bakeAt(q, null, a, fl); const k = V(0, .25, 0); for (const l of LIGHTS) { const d = V(l[0] - q.x, l[1] - q.y, l[2] - q.z), r = d.length(); if (r < l[6]) k.addScaledVector(d.divideScalar(r), (1 - r / l[6]) ** 2); } k.normalize(); VL.set([a.x, a.y, a.z, fl.x, fl.y, fl.z, k.x, k.y, k.z], i * 9);
  }
  const g = new T.BufferGeometry(); for (const [n, v] of [['position', P], ['normal', NN], ['aUV', U], ['aBake', B], ['aFl', L]]) g.setAttribute(n, new T.Float32BufferAttribute(v, 3)); g.setIndex(I);
  const m = new T.Mesh(g, worldMat); m.frustumCulled = false; scene.add(m); return m;
}
// 적의 길찾기: 플레이어 칸에서 퍼지는 거리장
export const dist = new Int16Array(N * N);
export function flow(px, pz) {
  dist.fill(-1); const q = [id(Math.floor(px), Math.floor(pz))]; if (F[q[0]] === SOLID) return; dist[q[0]] = 0;
  for (let h = 0; h < q.length; h++) { const i = q[h]; for (const d of [1, -1, N, -N]) { const j = i + d; if (dist[j] < 0 && F[j] < SOLID && F[i] - F[j] < .46 && C[j] - F[j] > 1.9) { dist[j] = dist[i] + 1; q.push(j); } } }
}
export function next(x, z, out) { // 현재 칸에서 플레이어 쪽으로 가장 가까운 칸 중심
  const cx = Math.floor(x), cz = Math.floor(z), i = id(cx, cz); let b = dist[i], o = 0; if (b < 0) return 0; if (b === 0) return 0;
  for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { if (!a && !c) continue; const j = id(cx + a, cz + c), v = dist[j]; if (v < 0 || v >= b || F[j] - F[i] > .46) continue; if (a && c && (dist[id(cx + a, cz)] < 0 || dist[id(cx, cz + c)] < 0 || F[id(cx + a, cz)] - F[i] > .46 || F[id(cx, cz + c)] - F[i] > .46)) continue; b = v; out.set(cx + a + .5, 0, cz + c + .5); o = 1; }
  return o;
}
// 플레이어 → 출구 경로 (피가 흘러가는 길)
export function route(px, pz) {
  const s = id(Math.floor(px), Math.floor(pz)), from = new Int32Array(N * N).fill(-1), q = [s]; from[s] = s;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % N, z = i / N | 0; if (x >= ex.x && x < ex.x + 3 && z >= ex.z && z < ex.z + 3) { const r = []; for (let k = i; k !== s; k = from[k]) r.push([k % N + .5, (k / N | 0) + .5]); return r.reverse(); } for (const d of [1, -1, N, -N]) { const j = i + d; if (from[j] < 0 && F[j] < SOLID && F[j] - F[i] < .46 && C[j] - F[j] > 1.6) { from[j] = i; q.push(j); } } }
  return [];
}
// 데칼이 모서리 밖으로 튀어나가지 않도록 같은 면의 범위를 구한다
export function bounds(p, n) {
  const x = Math.floor(p.x - n.x * .01), z = Math.floor(p.z - n.z * .01);
  if (Math.abs(n.y) > .5) { const a = n.y > 0 ? F : C, h = a[id(x, z)], e = (dx, dz) => { let k = 0; while (k < 2 && a[id(x + dx * (k + 1), z + dz * (k + 1))] === h) k++; return k; }; return [x - e(-1, 0), x + 1 + e(1, 0), z - e(0, -1), z + 1 + e(0, 1)]; }
  const ax = Math.abs(n.x) > .5, wx = Math.floor(p.x + n.x * .1), wz = Math.floor(p.z + n.z * .1), s = k => { const a = id(wx + (ax ? 0 : k), wz + (ax ? k : 0)), b = id(wx - Math.round(n.x) + (ax ? 0 : k), wz - Math.round(n.z) + (ax ? k : 0)); return F[a] <= p.y && F[a] < SOLID && F[b] > p.y; };
  const i = id(wx, wz), b = id(wx - Math.round(n.x), wz - Math.round(n.z)), c = ax ? wz : wx; return [c - (s(-1) ? 1 : 0), c + 1 + (s(1) ? 1 : 0), F[i], Math.min(C[i], F[b])];
}
