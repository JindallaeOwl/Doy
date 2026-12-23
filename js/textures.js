// 인덱스 컬러 텍스처: 높이맵을 만들고 빛을 준 다음, 팔레트 램프에 디더링으로 양자화한다.
import * as T from 'three';
import { PAL, BAYER, nearest } from './palette.js';
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
function vn(x, y, p, q, s) { // 타일링 값 노이즈 (주기 p, q)
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const h = (a, b) => hash(mod(a, p), mod(b, q), s);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}
const fbm = (u, v, p, q, s, o = 4) => { let a = .5, r = 0, t = 0; for (let i = 0; i < o; i++) { r += a * vn(u * p, v * q, p, q, s + i); t += a; a *= .55; p *= 2; q *= 2; } return r / t; };
function cell(u, v, n, s) { // 보로노이 f1, f2
  const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9, id = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = mod(xi + i, n), cy = mod(yi + j, n), d = Math.hypot(xi + i + hash(cx, cy, s) - x, yi + j + hash(cx, cy, s + 7) - y); if (d < a) { b = a; a = d; id = hash(cx, cy, s + 3); } else if (d < b) b = d; }
  return [a, b, id];
}
const st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const R = { grey: [0, 1, 2, 3, 4, 5, 6, 7, 8], rust: [0, 9, 10, 11, 12, 13, 14], red: [0, 15, 16, 17, 18, 19, 20], flesh: [0, 15, 16, 21, 22, 23, 24], sick: [0, 25, 26, 27, 28, 29, 8], bone: [1, 2, 4, 5, 6, 7, 8], meat: [15, 16, 17, 18, 22, 23, 24], fire: [15, 17, 18, 19, 20, 30, 31] };
// f(u,v) → {h:높이, r:램프, v:밝기, e:강조}
function make(n, f, k = 1.5) {
  const H = new Float32Array(n * n), O = [], d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = f((x + .5) / n, (y + .5) / n, x, y); O.push(o); H[y * n + x] = o.h; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = O[y * n + x], g = (a, b) => H[mod(y + b, n) * n + mod(x + a, n)];
    const l = (g(1, 0) - g(-1, 0)) * -.5 * k + (g(0, 1) - g(0, -1)) * .8 * k;
    let v = o.v + l + (hash(x, y, 99) - .5) * .09;
    const r = R[o.r], q = v * (r.length - 1) + BAYER[(y & 3) * 4 + (x & 3)] * .85;
    const c = PAL[r[Math.min(r.length - 1, Math.max(0, Math.round(q)))]];
    d.set([c[0], c[1], c[2], 255], (y * n + x) * 4);
  }
  return d;
}
function arr(n, fs) {
  const d = new Uint8Array(n * n * 4 * fs.length); fs.forEach((f, i) => d.set(make(n, ...f), n * n * 4 * i));
  const t = new T.DataArrayTexture(d, n, n, fs.length); t.wrapS = t.wrapT = T.RepeatWrapping; t.userData = { avg: fs.map((_, l) => { const s = [0, 0, 0], o = l * n * n * 4; for (let i = 0; i < n * n; i++) for (let c = 0; c < 3; c++) s[c] += d[o + i * 4 + c]; return new T.Vector3(...s).divideScalar(n * n * 255); }) }; t.magFilter = T.NearestFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; // 가까이서는 도트 그대로, 멀리서는 미리 줄여 둔 그림
}
const stain = (o, u, v, s, a = .57) => { const b = fbm(u, v, 4, 3, s, 4); if (b > a) { o.r = 'red'; o.v = o.v * .55 + .06 + (b - a) * .8; } return o; };
let BP = null; // 뼈를 아무 각도로나 겹겹이 찍어 쌓는다. 가장자리는 이어 붙는다
function bonePile(x, y) {
  if (!BP) {
    const n = 128; BP = Array.from({ length: n * n }, () => ({ h: -.6, r: 'grey', v: -.02 })); let s = 4242; const q = (a, b) => { s = (s * 16807) % 2147483647; return a + s / 2147483647 * (b - a); };
    const N = 430; for (let k = 0; k < N; k++) {
      const lay = k / N, cx = q(0, n), cy = q(0, n), an = q(0, 6.283), c = Math.cos(an), d = Math.sin(an), t = q(0, 1), sk = t < .13 && lay > .2, end = !sk && t < .32, L = sk ? q(5.5, 8) : end ? 0 : q(5, 15), W = sk ? 0 : end ? q(2.2, 3.4) : q(1.2, 2.3), bend = q(-3, 3), tn = q(-.1, .13) + lay * .2 - .1, rr = q(0, 1) > .84 ? 'rust' : 'bone', B = Math.ceil(L + 8);
      for (let j = -B; j <= B; j++) for (let i = -B; i <= B; i++) {
        const a = i * c + j * d, b = -i * d + j * c; let v = null, r = rr;
        if (sk) { const X = a / L, Y = b / L, A = Math.abs(X), cr = Math.hypot(X, (Y - .2) / .85), jw = Math.max(A / .55, Math.abs(Y + .7) / .45), m = Math.min(cr, jw); if (m < 1) { v = .56 - m * m * .36; if (Math.hypot((A - .4) / .28, (Y + .05) / .27) < 1 || A < .12 && Y < -.34 && Y > -.58) { v = 0; r = 'red'; } else if (Y < -.72 && Math.floor(a) % 2) v = .1; } }
        else { const u = L ? a / L : 0, o = b - (L ? bend * (1 - u * u) : 0), kn = L ? W * (Math.abs(u) > .8 ? 1.65 : 1) : W, e = L ? Math.max(0, Math.abs(a) - L) : a, m = Math.hypot(o, e) / kn; if (m < 1) v = .5 - m * m * .4 - (end && m < .35 ? .22 : 0) + (o * c > 0 ? .07 : 0); }
        if (v !== null) BP[mod(Math.round(cy) + j, n) * n + mod(Math.round(cx) + i, n)] = { h: lay * .5, r, v: v + tn };
      }
    }
  } return BP[(y | 0) * 128 + (x | 0)];
}
export const WALL = { concrete: 0, plate: 1, tile: 2, floor: 3, flesh: 4, ceil: 5, grate: 6, fleshFloor: 7, step: 8, bones: 9, brick: 10, flag: 11, blood: 12, ember: 13, acid: 14, gut: 15, lung: 16 };
export const worldTex = () => arr(128, [
  [(u, v) => { // 0 콘크리트: 이음매, 흘러내린 얼룩
    const p = Math.min(mod(u * 2, 1), 1 - mod(u * 2, 1)), q = Math.min(mod(v * 2, 1), 1 - mod(v * 2, 1)), s = Math.min(p, q) < .018 ? -.25 : 0, f = fbm(u, v, 6, 6, 1, 5), dr = fbm(u, v, 24, 2, 5, 3);
    const c = cell(u, v, 5, 44), cr = c[1] - c[0] < .035 && f > .5 ? -.2 : 0;
    return stain({ h: f * .7 + s + cr, r: dr > .63 ? 'rust' : 'grey', v: .22 + f * .5 - st(.5, .75, dr) * .16 + s * .5 + cr * .6 }, u, v, 11, .69);
  }],
  [(u, v) => { // 1 녹슨 철판과 리벳
    const x = mod(u * 2, 1), y = mod(v * 2, 1), e = Math.min(x, 1 - x, y, 1 - y), f = fbm(u, v, 7, 7, 21, 5), rv = Math.hypot(mod(x * 4, 1) - .5, (Math.min(y, 1 - y) - .09) * 4), rs = Math.hypot((Math.min(x, 1 - x) - .09) * 4, mod(y * 4, 1) - .5), rr = Math.min(rv, rs) < .2 ? .35 : 0;
    const ru = f + fbm(u, v, 20, 3, 25, 3) * .35;
    return stain({ h: f * .4 + (e < .02 ? -.4 : 0) + rr, r: ru > .66 ? 'rust' : 'grey', v: (ru > .66 ? .28 : .2) + f * .38 + (e < .02 ? -.2 : 0) + rr * .25 }, u, v, 27, .7);
  }],
  [(u, v) => { // 2 도살장 타일
    const n = 10, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, e = Math.min(a, 1 - a, b, 1 - b), f = fbm(u, v, 5, 5, 31, 5), id = hash(i, j, 3), gone = id > .93;
    const gr = e < .085;
    return stain({ h: (gr || gone ? -.3 : 0) + f * .22, r: gone ? 'rust' : f > .6 ? 'sick' : 'bone', v: gr ? .06 : gone ? .2 : .3 + id * .14 + (f - .5) * .75 }, u, v, 36, .64);
  }],
  [(u, v) => { // 3 바닥
    const f = fbm(u, v, 7, 7, 51, 5), c = cell(u, v, 6, 52), cr = c[1] - c[0] < .05 ? -.22 : 0, x = mod(u * 2, 1), y = mod(v * 2, 1), e = Math.min(x, y) < .025 ? -.2 : 0;
    return stain({ h: f * .7 + cr + e, r: f > .62 ? 'rust' : 'grey', v: .14 + f * .45 + cr * .5 + e * .4 }, u, v, 57, .65);
  }],
  [(u, v) => { // 4 살점 벽: 근육 결, 혈관, 고름
    const w = fbm(u, v, 4, 4, 61, 4), fi = Math.sin((v * 5 + w * 3) * 6.283), c = cell(u + w * .1, v, 4, 63), ve = Math.abs(fbm(u, v, 5, 4, 66, 4) - .5) < .022 ? .5 : 0, pus = c[0] < .15 && c[2] > .55;
    return pus ? { h: 1.1 - c[0] * 4, r: 'sick', v: .78 - c[0] * 2.4 } : { h: fi * .1 + w * 1.3 + ve * .35 - (c[1] - c[0] < .09 ? .4 : 0), r: ve ? 'red' : 'flesh', v: .2 + w * .5 + fi * .07 + (ve ? .1 : 0) - (c[1] - c[0] < .09 ? .13 : 0) };
  }, 1.3],
  [(u, v) => { // 5 천장
    const f = fbm(u, v, 6, 6, 71, 5), b = mod(u * 4, 1), k = b < .22 ? .3 : 0, e = b < .03 || Math.abs(b - .22) < .03 ? -.35 : 0;
    return { h: f * .5 + k + e, r: f > .54 ? 'rust' : 'grey', v: .1 + f * .34 + k * .2 + e * .2 };
  }],
  [(u, v) => { // 6 배수 철망
    const a = mod((u + v) * 12, 1), b = mod((u - v) * 12, 1), g = Math.min(a, b) < .3, f = fbm(u, v, 6, 6, 81, 4);
    return { h: g ? .5 : 0, r: g && f > .5 ? 'rust' : g ? 'grey' : 'red', v: g ? .25 + f * .35 : .06 + f * .12 };
  }],
  [(u, v) => { // 7 살점 바닥
    const w = fbm(u, v, 5, 5, 91, 5), c = cell(u + w * .12, v + w * .08, 5, 92), e = c[1] - c[0];
    return { h: st(0, .35, e) * .8 + w * .4, r: c[2] > .8 ? 'red' : 'flesh', v: .1 + st(0, .4, e) * .24 + w * .3 };
  }, 1.3],
  [(u, v) => { // 8 계단 옆면
    const f = fbm(u, v, 8, 8, 95, 5), y = mod(v * 8, 1);
    return stain({ h: f * .5 + (y > .8 ? .25 : 0), r: 'grey', v: .18 + f * .42 + (y > .8 ? .12 : 0) }, u, v, 97, .63);
  }],
  [(u, v, x, y) => bonePile(x, y), .35], // 9 납골 벽의 바탕: 뒤엉킨 뼈더미
  [(u, v) => { // 10 검은 석재: 어긋나게 쌓은 큰 돌, 틈의 이끼와 흘러내린 피
    const y = v * 7, r = Math.floor(y), x = u * 4 + (r % 2) * .5 + hash(r, 0, 9) * .2, i = Math.floor(x), a = x - i, b = y - r, e = Math.min(Math.min(a, 1 - a) * 1.75, Math.min(b, 1 - b)), f = fbm(u, v, 8, 8, 211, 5), k = hash(mod(i, 4), r, 12), j = e < .07;
    return stain({ h: (j ? -.5 : st(.07, .2, e) * .25) + f * .8, r: f > .6 && e < .3 ? 'sick' : 'grey', v: j ? .02 : .12 + k * .12 + (f - .5) * .6 }, u, v, 217, .67);
  }],
  [(u, v) => { // 11 바닥 판석: 금 가고, 틈마다 뼛조각이 박혀 있다
    const c = cell(u, v, 5, 221), e = c[1] - c[0], f = fbm(u, v, 9, 9, 222, 5), b = cell(u, v, 17, 226), chip = b[0] < .24 && b[2] > .84;
    return stain(chip ? { h: .8 - b[0] * 2, r: 'bone', v: .62 - b[0] } : { h: st(0, .12, e) * .5 + f * .6, r: f > .63 ? 'rust' : 'grey', v: e < .06 ? .02 : .12 + c[2] * .1 + (f - .5) * .55 }, u, v, 227, .61);
  }],
  [(u, v) => { // 12 고인 피
    const w = fbm(u, v, 4, 4, 231, 4), f = fbm(u + w * .3, v - w * .2, 5, 5, 235, 4), r = Math.abs(f - .5);
    return { h: f * .8, r: 'red', v: .26 + (f - .5) * .55 + (r < .018 ? .34 : 0) };
  }, 1.1],
  [(u, v) => { // 13 쇠살대 아래의 숯불
    const x = mod(u * 16, 1), y = mod(v * 4, 1), g = x < .34 || y < .1, f = fbm(u, v, 7, 7, 241, 4), c = cell(u, v, 14, 242);
    return g ? { h: .8, r: 'grey', v: .1 + f * .2 } : { h: f * .5, r: 'fire', v: .42 + (f - .5) * 1.1 + (.4 - c[0]) * .5 };
  }, 1.1],
  [(u, v) => { // 14 위산: 누런 거품과 기름막
    const w = fbm(u, v, 4, 4, 251, 4), f = fbm(u + w * .3, v - w * .2, 5, 5, 255, 4), c = cell(u + w * .06, v, 11, 256), b = c[2] > .74 && Math.abs(c[0] - .27) < .06;
    return { h: f * .8, r: 'sick', v: b ? .92 : .34 + (f - .5) * .9 + (Math.abs(f - .5) < .016 ? .2 : 0) };
  }, 1.1],
  [(u, v) => { // 15 내장 벽: 겹겹이 접힌 주름, 번들거리는 점막, 실핏줄
    const w = fbm(u, v, 3, 3, 261, 4), y = (v * 7 + w * 2.6) % 1, k = 1 - Math.abs(y * 2 - 1), f = fbm(u, v, 14, 14, 264, 3), ve = Math.abs(fbm(u, v, 5, 5, 267, 4) - .5) < .02, ul = cell(u, v, 4, 269), sore = ul[2] > .7 && ul[0] < .2;
    return sore ? { h: ul[0] * 3 - .3, r: ul[0] < .1 ? 'red' : 'sick', v: .16 + ul[0] * 2 } : { h: st(0, .7, k) * 1.5 + f * .3, r: ve ? 'red' : k > .9 && f > .5 ? 'meat' : 'flesh', v: .1 + st(0, .8, k) * .42 + (f - .5) * .3 + (ve ? .06 : 0) };
  }, .9],
  [(u, v) => { // 16 허파: 젖은 분홍 꽈리 송이, 그 위로 갈라지는 핏줄과 그을린 얼룩
    const w = fbm(u, v, 4, 4, 271, 4), c = cell(u + w * .07, v + w * .07, 16, 272), lobe = cell(u + w * .16, v + w * .12, 3, 278), seam = lobe[1] - lobe[0] < .07, ve = Math.abs(fbm(u, v, 4, 4, 275, 5) - .5) < .024, tar = fbm(u, v, 3, 3, 281, 4), dome = Math.max(0, 1 - c[0] * 1.5);
    return { h: dome * .75 + w * 1.1 - (seam ? .6 : 0) + (ve ? .3 : 0), r: ve || seam ? 'red' : 'meat', v: seam ? .12 : ve ? .34 : .3 + dome * .3 + (w - .5) * .5 - st(.52, .72, tar) * .34 };
  }, 1.2]]);
export const CLAY = { muscle: 0, rot: 1, bone: 2, gore: 3, glow: 4, organ: 5, metal: 6 };
export const clayTex = () => arr(64, [
  [(u, v) => { const w = fbm(u, v, 3, 3, 101, 3), f = Math.sin((u * 11 + w * 3.2) * 6.283), t = Math.abs(fbm(u, v, 3, 5, 104, 3) - .5) < .03; return { h: f * .22 + w * .5, r: t ? 'bone' : 'flesh', v: (t ? .56 : .5) + f * .085 + (w - .5) * .6 }; }, .7],
  [(u, v) => { const w = fbm(u, v, 4, 4, 111, 4), c = cell(u, v, 6, 112), ve = Math.abs(fbm(u, v, 3, 3, 115, 4) - .5) < .025, p = c[0] < .13 && c[2] > .72; return { h: w * .7 - (p ? .5 : 0), r: p ? 'red' : w > .62 ? 'sick' : ve || w < .4 ? 'flesh' : 'bone', v: p ? .42 : ve ? .42 : .46 + (w - .5) * .55 }; }, 1.2],
  [(u, v) => { const w = fbm(u, v, 10, 3, 121, 4), cr = fbm(u, v, 14, 4, 124, 3) > .64; return { h: w * .7 - (cr ? .3 : 0), r: 'bone', v: .56 + (w - .5) * .7 - (cr ? .3 : 0) }; }, 1.1],
  [(u, v) => { const w = fbm(u, v, 5, 5, 131, 4), c = cell(u, v, 7, 132); return { h: w - c[0] * .5, r: c[2] > .86 ? 'meat' : 'red', v: .42 + (w - .5) * .9 - c[0] * .12 }; }, 1.5],
  [() => ({ h: 0, r: 'bone', v: 1 }), 0],
  [(u, v) => { const w = fbm(u, v, 4, 4, 151, 4), ve = Math.abs(fbm(u, v, 4, 4, 155, 3) - .5) < .03; return { h: w, r: ve ? 'red' : 'meat', v: ve ? .42 : .55 + (w - .5) * .9 }; }, 1.3],
  [(u, v) => { const w = fbm(u, v, 6, 6, 161, 4); return { h: w, r: w > .7 ? 'rust' : 'grey', v: .3 + w * .42 }; }, 1.3]]);
export function lutTex() { // RGB → 가장 가까운 팔레트 색
  const n = 32, d = new Uint8Array(n * n * n * 4);
  for (let b = 0, i = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++, i += 4) d.set([...PAL[nearest(r * 255 / 31, g * 255 / 31, b * 255 / 31)], 255], i);
  const t = new T.Data3DTexture(d, n, n, n); t.minFilter = t.magFilter = T.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
