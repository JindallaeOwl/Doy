// 게임 전체가 공유하는 32색 팔레트. 모든 텍스처와 최종 화면이 이 색만 쓴다.
export const HEX = ('070606 14110f 221d1a 342d28 4a4039 675a50 887a6c ada08d d3c8ae ' +
  '1d0f08 331a0c 522a12 77411b 9c5e2a c08a45 ' +
  '1e0406 3a070a 5e0b0d 8a1110 b81d16 e03a22 ' +
  '6b3027 94503f bd7a5f dba88a ' +
  '1c2010 353a1a 565a26 80803a aeaa5c f7a02e ffe79a').split(' ');
export const PAL = HEX.map(h => [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)));
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
export function nearest(r, g, b) {
  let bi = 0, bd = 1e9;
  for (let i = 0; i < PAL.length; i++) {
    const p = PAL[i], dr = r - p[0], dg = g - p[1], db = b - p[2], rm = (r + p[0]) / 512;
    const d = (2 + rm) * dr * dr + 4 * dg * dg + (3 - rm) * db * db;
    if (d < bd) { bd = d; bi = i; }
  }
  return bi;
}
