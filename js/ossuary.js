// 납골 벽의 입체 뼈: 벽면마다 두개골과 긴뼈, 갈비뼈를 제각각의 각도와 깊이로 박는다. 6m 구획별 인스턴싱
import * as T from 'three';
import { boneMat } from './shaders.js';
import { Clay, ell, cap, cut } from './sculpt.js';
import { CLAY as M } from './textures.js';
let sd = 1; const sr = (a = 1, b) => { sd = (sd * 16807) % 2147483647; const r = sd / 2147483647; return b === undefined ? (r * 2 - 1) * a : a + r * (b - a); };
const BN = [.98, .88, .72], HK = [.16, .1, .08]; let KIT = null;
function kit() { // 앞 = +Z. 로우폴리로 거칠게
  const eye = (x, y = -.008) => cut([x, y, .1], [.031, .03, .045], .008, M.gore, HK), skull = (jaw, cell) => { const S = [ell([0, .025, -.005], [.09, .088, .11], .03, M.bone, BN), ell([0, -.055, .05], [.056, .045, .055], .035, M.bone, BN)]; if (jaw) S.push(ell([0, -.115, .045], [.05, .024, .052], .012, M.bone, BN)); S.push(eye(.038), eye(-.038), cut([0, -.05, .11], [.014, .02, .03], .006, M.gore, HK)); if (!jaw) S.push(cut([.06, .09, .03], [.035, .03, .04], .01, M.gore, HK)); const c = new Clay().body(S, cell, .007); if (cell < .05) for (let i = -2; i < 3; i++) c.tube([[i * .017, -.078, .098 - Math.abs(i) * .005], [i * .017, -.106, .1 - Math.abs(i) * .005]], [.008, .006], 3, M.bone, BN); return c.geo(); };
  const long = (l, r, b, k) => { const c = new Clay(), y = [-l, -l * .86, -l * .3, l * .35, l * .85, l]; c.tube(y.map((q, i) => [b * (1 - (q / l) ** 2), q, 0]), [r * 1.2, r * 1.75, r * .85, r * .8, r * 1.7, r * 1.25], 4, M.bone, BN); c.tube([[0, -l * .8, 0], [0, -l, 0]], [r * 1.2, r * 1.2], 5, M.bone, BN); for (const s of [-1, 1]) c.tube([[s * r * .7, l * .82, 0], [s * r * 1.1, l * 1.04, .002]], [r * .9, r * .75], 4, M.bone, BN); if (k) c.tube([[0, -l * .8, 0], [r * 2, -l * .95, 0], [r * 3, -l * .97, 0]], [r * .9, r * .9, r * 1.1], 4, M.bone, BN); return c.geo(); };
  const rib = (R, a, r) => new Clay().tube([0, 1, 2, 3, 4, 5].map(i => { const t = -a + i * a * .4; return [Math.sin(t) * R, i * .012, Math.cos(t) * R - R * .7]; }), [r * 1.4, r, r, r, r * .9, r * .5], 4, M.bone, BN).geo();
  const hip = cell => new Clay().body([ell([.07, 0, 0], [.07, .085, .03], .03, M.bone, BN, [0, .5, .4]), ell([-.07, 0, 0], [.07, .085, .03], .03, M.bone, BN, [0, -.5, -.4]), cap([0, .02, -.02], [0, -.03, .01], .035, .02, .03, M.bone, BN), cut([.055, -.05, .02], [.022, .026, .06], .01, M.gore, HK), cut([-.055, -.05, .02], [.022, .026, .06], .01, M.gore, HK)], cell, .004).geo();
  const thin = (l, r, b) => new Clay().tube([[0, -l, 0], [b, -l * .75, 0], [b, l * .75, 0], [0, l * 1.03, 0]], [r * 2, r, r, r * 1.9], 3, M.bone, BN).geo();
  return [skull(1, .038), skull(0, .038), long(.21, .021, .012, 1), long(.16, .016, -.02, 0), rib(.13, 1.5, .012), hip(.04), skull(1, .058), skull(0, .058), thin(.21, .021, .012), thin(.16, .016, -.02), new Clay().tube([[-.13, 0, -.08], [-.07, .02, .02], [.07, .04, .02], [.13, .05, -.08]], [.016, .012, .012, .007], 3, M.bone, BN).geo(), hip(.055)];
}
export function buildBones(patches, bake) {
  KIT ||= kit(); sd = 90210; const G = new T.Group(), CH = new Map(), X = new T.Vector3(), Y = new T.Vector3(0, 1, 0), p = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), b = new T.Matrix4(), m = new T.Matrix4(), s = new T.Vector3(), a = new T.Vector3(), f = new T.Vector3(); let n0 = 0;
  for (const w of patches) { // 1m 폭의 벽 한 칸. 위로 갈수록 성기게
    const n = w.n; X.crossVectors(Y, n); b.makeBasis(X, Y, n); const put = [], H = w.h, near = Math.min(H, 3), A = near * 40, want = A + (H - near) * 9;
    for (let i = 0; i < want; i++) {
      const y = i < A ? sr(.03, near - .05) : sr(near, H - .1), u = sr(-.04, 1.04), k = sr(0, 1), t = k < .3 ? (sr() > -.3 ? 0 : 1) : k < .6 ? 2 : k < .84 ? 3 : k < .95 ? 4 : 5, big = t < 2, R = big ? .15 : .06; let ok = 1; for (const o of put) { const d = Math.hypot(o[0] - u, o[1] - y); if (d < (big && o[2] ? .22 : big || o[2] ? .08 : .06)) { ok = 0; break; } } if (!ok) continue; put.push([u, y, big]);
      const z = big ? sr(-.09, .035) : sr(-.06, .03), c = sr(.95, 1.45); p.copy(w.o).addScaledVector(w.u, u).addScaledVector(n, z); p.y += y;
      if (big) e.set(sr(.55), sr(.85), sr() > .75 ? sr(3.1) : sr(.55), 'YXZ'); else if (t === 5) e.set(sr(.5), sr(.7), sr(3.1), 'YXZ'); else if (t === 4) e.set(sr(.9), sr(.4), sr(3.1), 'YXZ'); else if (sr() > .15) e.set(sr(.35), 0, sr(3.1), 'ZYX'); else e.set(1.57 + sr(.6), sr(.5), 0, 'YXZ'); // 눕거나, 끝이 벽 밖으로 튀어나오거나
      m.makeRotationFromEuler(e).premultiply(b); q.setFromRotationMatrix(m); s.setScalar(big ? c : c * .95); m.compose(p, q, s); p.addScaledVector(n, .12 - z); bake(p, n, a, f); const dk = Math.max(.28, .8 + z * 5) * sr(.62, 1.12), id = [t, Math.floor(p.x / 6), Math.floor(p.z / 6)].join(); let o = CH.get(id); if (!o) CH.set(id, o = { t, x: p.x, z: p.z, M: [], A: [], F: [], K: [] }); o.M.push(m.clone()); const og = sr() > .72 ? [1, .72, .46] : [1, .97, .92]; o.A.push(a.x * dk * og[0], a.y * dk * og[1], a.z * dk * og[2]); o.F.push(f.x * dk * og[0], f.y * dk * og[1], f.z * dk * og[2]); o.K.push(n.x, n.y + .35, n.z); n0++;
    }
  }
  const geo = (k, L) => { const g = new T.BufferGeometry(); for (const n in k.attributes) g.setAttribute(n, k.attributes[n]); for (const n in L) g.setAttribute(n, L[n]); g.boundingSphere = k.boundingSphere; return g; };
  for (const o of CH.values()) { const L = { aIA: o.A, aIF: o.F, aIK: o.K }; for (const n in L) L[n] = new T.InstancedBufferAttribute(new Float32Array(L[n]), 3); const hi = geo(KIT[o.t], L), I = new T.InstancedMesh(hi, boneMat, o.M.length); o.M.forEach((x, i) => I.setMatrixAt(i, x)); I.computeBoundingSphere(); I.userData = { t: o.t, hi, lo: geo(KIT[6 + o.t], L), k: Math.floor(o.x / 6) * 64 + Math.floor(o.z / 6), c: I.boundingSphere.center, r: I.boundingSphere.radius }; G.add(I); }
  G.userData = { n: n0, tris: KIT.map(k => k.attributes.position.count / 3) }; return G;
}
const seen = new Map(), at = new T.Vector3(); let tick = 0;
export function lodBones(G, eye, open) { // 벽에 가린 구획은 빼고, 멀면 단순한 모양으로 바꾼다
  if (!G.children.length) return; if (G !== lodBones.g || tick % 5 === 0 || at.distanceToSquared(eye) > .25) { if (G !== lodBones.g) { seen.clear(); lodBones.g = G; } at.copy(eye); for (let i = 0; i < 240; i++) { const a = i / 240 * 6.2832, dx = Math.cos(a) * .4, dz = Math.sin(a) * .4; let x = eye.x, z = eye.z; for (let k = 0; k < 66; k++) { seen.set(Math.floor(x / 6) * 64 + Math.floor(z / 6), tick); if (!open(x, z)) break; x += dx; z += dz; } } } tick++;
  for (const I of G.children) { const u = I.userData, d = u.c.distanceTo(eye) - u.r; I.visible = d < (u.t < 2 ? 26 : 15) && tick - (seen.get(u.k) ?? -999) < 45; I.geometry = d < 1.5 ? u.hi : u.lo; }
}
