// 조소 파이프라인: SDF 덩어리를 매끄럽게 붙여 거친 격자로 표면을 뽑고(로우폴리), 이빨·뿔·발톱은 관으로 직접 붙인다.
import * as T from 'three';
import { CLAY as M } from './textures.js';
const len = Math.hypot, mix = (a, b, t) => a + (b - a) * t;
export const cap = (a, b, ra, rb, k = .05, m = M.muscle, c = [1, 1, 1]) => ({ t: 0, a, b, ra, rb, k, m, c });
export const ell = (p, r, k = .05, m = M.muscle, c = [1, 1, 1], q) => ({ t: 1, p, r, k, m, c, q: q && new T.Quaternion().setFromEuler(new T.Euler(...q)).invert() });
export const cut = (p, r, k = .02, m = M.gore, c = [.5, .5, .5], q) => ({ ...ell(p, r, k, m, c, q), cut: 1 });
const v = new T.Vector3();
function prim(s, x, y, z) {
  if (s.t === 0) { const [ax, ay, az] = s.a, bx = s.b[0] - ax, by = s.b[1] - ay, bz = s.b[2] - az, px = x - ax, py = y - ay, pz = z - az; let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); h = h < 0 ? 0 : h > 1 ? 1 : h; return len(px - bx * h, py - by * h, pz - bz * h) - mix(s.ra, s.rb, h); }
  let px = x - s.p[0], py = y - s.p[1], pz = z - s.p[2]; if (s.q) { v.set(px, py, pz).applyQuaternion(s.q); px = v.x; py = v.y; pz = v.z; } const [a, b, c] = s.r, k = len(px / a, py / b, pz / c); return k * (k - 1) / (len(px / a / a, py / b / b, pz / c / c) || 1e-6);
}
const R = { d: 0, m: 0, c: [1, 1, 1] };
export function sdf(S, x, y, z) {
  let d = 1e9, m = 0, r = 1, g = 1, b = 1;
  for (const s of S) { const e = prim(s, x, y, z); if (s.cut) { const h = Math.max(s.k - Math.abs(d + e), 0) / s.k, nd = Math.max(d, -e) + h * h * s.k * .25; if (-e > d - .012) { m = s.m;[r, g, b] = s.c; } d = nd; continue; } if (d > 1e8) { d = e; m = s.m;[r, g, b] = s.c; continue; } const h = Math.max(s.k - Math.abs(d - e), 0) / s.k, w = e < d ? 1 - h * h * .5 : h * h * .5; if (e < d) m = s.m; r = mix(r, s.c[0], w); g = mix(g, s.c[1], w); b = mix(b, s.c[2], w); d = Math.min(d, e) - h * h * s.k * .25; }
  R.d = d; R.m = m; R.c[0] = r; R.c[1] = g; R.c[2] = b; return d;
}
export class Clay { // 삼각형 누적기
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; }
  tri(a, b, c, m, ca, cb, cc) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = len(nx, ny, nz); if (l < 1e-10) return; nx /= l; ny /= l; nz /= l; this.p.push(...a, ...b, ...c); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); this.c.push(...ca, ...cb, ...cc); this.m.push(m, m, m); }
  tube(pts, rs, sides = 5, m = M.bone, c0 = [1, 1, 1], c1 = c0) { // 뿔, 이빨, 갈비뼈, 손가락
    const P = pts.map(p => new T.Vector3(...p)), rings = []; let up = new T.Vector3(.3, .2, .9);
    P.forEach((p, i) => { const d = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize(); const x = new T.Vector3().crossVectors(d, up).normalize(), y = new T.Vector3().crossVectors(x, d); up = y.clone(); const r = rs[i] ?? rs[rs.length - 1]; rings.push(Array.from({ length: sides }, (_, k) => { const a = k / sides * 6.283; return p.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r).toArray(); })); });
    const col = i => { const t = i / (P.length - 1); return [mix(c0[0], c1[0], t), mix(c0[1], c1[1], t), mix(c0[2], c1[2], t), 1]; };
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) { const n = (k + 1) % sides, a = rings[i][k], b = rings[i][n], c = rings[i + 1][n], d = rings[i + 1][k], x = col(i), y = col(i + 1); this.tri(a, c, b, m, x, y, x); this.tri(a, d, c, m, x, y, y); }
    const e = rings[rings.length - 1], z = col(P.length - 1); for (let k = 1; k < sides - 1; k++) this.tri(e[0], e[k + 1], e[k], m, z, z, z); return this;
  }
  body(S, cell = .03, noise = 0, pick) { // surface nets
    (this.S ||= []).push(...S);
    let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const s of S) if (!s.cut) for (let i = 0; i < 3; i++) { const e = s.t ? [s.p[i] - Math.max(...s.r), s.p[i] + Math.max(...s.r)] : [Math.min(s.a[i] - s.ra, s.b[i] - s.rb), Math.max(s.a[i] + s.ra, s.b[i] + s.rb)]; lo[i] = Math.min(lo[i], e[0]); hi[i] = Math.max(hi[i], e[1]); }
    lo = lo.map(q => q - cell * 1.6); const n = hi.map((q, i) => Math.ceil((q + cell * 1.6 - lo[i]) / cell) + 1), [X, Y, Z] = n, D = new Float32Array(X * Y * Z), at = (x, y, z) => x + X * (y + Y * z);
    const nz = (x, y, z) => noise ? noise * (Math.sin(x * 31 + y * 17) * Math.sin(y * 37 - z * 23) + Math.sin(z * 41 + x * 13)) * .5 : 0;
    for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const a = lo[0] + x * cell, b = lo[1] + y * cell, c = lo[2] + z * cell; D[at(x, y, z)] = sdf(S, a, b, c) + nz(a, b, c); }
    const V = new Map(), g = [0, 0, 0], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
    for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
      let mask = 0; const d = []; for (let k = 0; k < 8; k++) { d[k] = D[at(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2))]; if (d[k] < 0) mask |= 1 << k; } if (!mask || mask === 255) continue;
      let c = 0; g[0] = g[1] = g[2] = 0; for (const [a, b] of E) if ((d[a] < 0) !== (d[b] < 0)) { const t = d[a] / (d[a] - d[b]); for (let q = 0; q < 3; q++) g[q] += mix(a >> q & 1, b >> q & 1, t); c++; }
      const p = [lo[0] + (x + g[0] / c) * cell, lo[1] + (y + g[1] / c) * cell, lo[2] + (z + g[2] / c) * cell];
      const e = .012, s0 = sdf(S, ...p), mt = R.m, co = [...R.c], gx = sdf(S, p[0] + e, p[1], p[2]) - s0, gy = sdf(S, p[0], p[1] + e, p[2]) - s0, gz = sdf(S, p[0], p[1], p[2] + e) - s0, l = len(gx, gy, gz) || 1;
      let ao = 1; for (const q of [.035, .09]) ao -= .55 * Math.max(0, 1 - sdf(S, p[0] + gx / l * q, p[1] + gy / l * q, p[2] + gz / l * q) / q); V.set(at(x, y, z), { p, m: mt, c: [...co, Math.max(.1, ao)] });
    }
    const quad = (a, b, c, d, f) => { [a, b, c, d] = [a, b, c, d].map(i => V.get(i)); if (!a || !b || !c || !d) return; if (pick && !pick((a.p[0] + c.p[0]) / 2, (a.p[1] + c.p[1]) / 2, (a.p[2] + c.p[2]) / 2)) return; if (!f) [b, d] = [d, b]; this.tri(a.p, b.p, c.p, a.m, a.c, b.c, c.c); this.tri(a.p, c.p, d.p, c.m, a.c, c.c, d.c); };
    for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) { const i = at(x, y, z), s = D[i] < 0; if (s !== D[i + 1] < 0) quad(i, i - X, i - X - X * Y, i - X * Y, s ? 1 : 0); if (s !== D[i + X] < 0) quad(i, i - X * Y, i - X * Y - 1, i - 1, s ? 1 : 0); if (s !== D[i + X * Y] < 0) quad(i, i - 1, i - 1 - X, i - X, s ? 1 : 0); }
    return this;
  }
  geo() { const g = new T.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('aCol', this.c, 4); f('aMat', this.m, 1); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.2; return g; }
}
