// 적 배치: 맵 표에 적힌 자리는 '이 방에 이만큼 위험하다'는 뜻으로만 쓴다. 종류, 수, 자리는 판마다 새로 뽑는다
import { F, C, N, SOLID, inExit, liquidAt } from './world.js';
const COST = { A: 2, B: 3, C: 1.6, D: 6, E: 2.2, F: 3 }, TALL = { A: 2, B: 2, C: 1.9, D: 2.2, E: 2.1, F: 2.3 };
const MOOD = { // 방의 성격마다 나오는 비율
  mix: { A: 3, B: 4, C: 3, E: 2, F: 2 }, swarm: { C: 6, A: 3, B: 1 }, rush: { A: 6, B: 2, C: 1, E: 1 }, brute: { B: 7, A: 2 }, air: { E: 6, B: 2, A: 1 }, nest: { F: 7, C: 2, E: 1 }
};
const last = {}, R = Math.random, pickW = w => { let r = R() * w.reduce((s, o) => s + o[1], 0); for (const [k, v] of w) if ((r -= v) <= 0) return k; return w[0]?.[0]; };
export const anyKind = lv => pickW(Object.entries({ A: 3, C: 3, B: 2, E: 2, D: 1, F: lv.soft ? 2 : 0 }));
function room(x, z, max, dry) { // 그 자리에서 오르내리며 걸어 다닐 수 있는 칸들. 턱 아래로 떨어져 갇히는 곳은 빠진다
  const s = Math.floor(z) * N + Math.floor(x), d = new Map([[s, 0]]), q = [s]; for (let h = 0; h < q.length; h++) { const i = q[h], l = d.get(i); if (l >= max) continue; for (const e of [1, -1, N, -N]) { const j = i + e; if (!d.has(j) && !(dry && liquidAt(j % N, Math.floor(j / N)) > -90) && F[j] < SOLID && Math.abs(F[j] - F[i]) < .44 && C[j] - F[j] > 1.9) { d.set(j, l + 1); q.push(j); } } } return q;
}
function place(k, slot, used, lv) {
  const [x0, z0] = slot, L = slot.room ||= room(x0, z0, 8);
  for (let t = 0; t < 40; t++) { const i = L[Math.floor(R() * L.length)], x = i % N + .5, z = Math.floor(i / N) + .5; if (C[i] - F[i] < TALL[k] || ![1, -1, N, -N].every(e => F[i + e] < SOLID && Math.abs(F[i + e] - F[i]) < .44) || inExit(x, z, 1) || liquidAt(x, z) > -90 && k !== 'E' && k !== 'F' || Math.hypot(x - lv.start[0], z - lv.start[2]) < 8.5 || used.some(u => Math.hypot(u[0] - x, u[1] - z) < 1.7)) continue; return [x, z]; }
  return used.some(u => Math.hypot(u[0] - x0, u[1] - z0) < 1) ? null : [x0, z0];
}
export function roll(lv, id) {
  const G = []; for (const [k, x, z, yaw] of lv.foes) { const g = G.at(-1), p = g?.slots.at(-1); if (p && Math.hypot(p[0] - x, p[1] - z) < 9.5) { g.slots.push([x, z, yaw]); g.cost += COST[k]; g.big += k === 'D'; } else G.push({ slots: [[x, z, yaw]], cost: COST[k], big: +(k === 'D') }); }
  const base = k => lv.foes.filter(f => f[0] === k).length, cap = { D: base('D') + 1, E: base('E') + 3, F: lv.soft ? base('F') + 2 : 0 }, n = {}, out = [], used = []; let carry = 0;
  G.forEach((g, gi) => {
    const key = id + '/' + gi, moods = ['mix', 'swarm', 'rush', 'air'].concat(g.cost > 6 && gi ? ['brute'] : [], lv.soft ? ['nest', 'nest'] : []).filter(m => m !== last[key]), mood = last[key] = moods[Math.floor(R() * moods.length)]; let left = g.cost + carry, c = 0, got = 0, big = 0; const want = Math.max(1, g.slots.length * (.8 + R() * .55)), max = Math.ceil(g.slots.length * 1.5) + 2; for (let q = 0; q < Math.max(1, g.big); q++) if (gi && R() < (g.big ? .72 : g.cost > 7 ? .14 : 0)) big++; // 도살자는 원래 지키던 방에 자주, 다른 방에는 가끔
    while (left > .8 && c < max) { const avg = left / Math.max(1, want - got), w = Object.entries(MOOD[mood]).filter(([k]) => k !== 'D' && COST[k] <= left + .7 && (n[k] || 0) < (cap[k] ?? 99)).map(([k, v]) => [k, v / (1 + (COST[k] - avg) ** 2 * 1.5)]); const k = big > 0 && left > 5 && (n.D || 0) < cap.D ? (big--, 'D') : w.length ? pickW(w) : left > 1.2 ? 'C' : null; if (!k) break; const s = g.slots[Math.floor(R() * g.slots.length)], p = place(k, s, used, lv); c++; if (!p) continue; got++; used.push(p); n[k] = (n[k] || 0) + 1; left -= COST[k]; out.push([k, ...p, R() < .5 ? s[2] : R() * 6.283]); }
    carry = left; // 남거나 넘친 만큼은 다음 방으로 넘겨 구역 전체의 위험도를 맞춘다
  }); return out;
}
// 체크포인트에서 다시 시작할 때: 코앞에 있던 적은 같은 방의 먼 자리로 물린다
export function retreat(k, x, z, yaw, px, pz) {
  if (Math.hypot(x - px, z - pz) >= 7) return [k, x, z, yaw]; const ok = room(x, z, 16).map(i => [i % N + .5, Math.floor(i / N) + .5, i]).filter(([a, b, i]) => Math.hypot(a - px, b - pz) >= 7.5 && C[i] - F[i] >= TALL[k] && [1, -1, N, -N].every(e => F[i + e] < SOLID && Math.abs(F[i + e] - F[i]) < .44) && !inExit(a, b, 1) && (liquidAt(a, b) < -90 || k === 'E' || k === 'F'));
  if (!ok.length) return [k, x, z, yaw]; const [a, b] = ok[Math.floor(R() * ok.length)]; return [k, a, b, yaw];
}
export const costOf = L => L.reduce((s, f) => s + COST[f[0]], 0);
// 아이템: 총량은 그대로 두고, 진행 순서가 비슷한 자리끼리 내용물을 섞은 뒤 그 자리 주변에서 새로 놓을 곳을 고른다
export function rollItems(lv, far, mix = true) {
  const at = L => L.map(o => { const x = o.x, z = o.z; return { ...o, d: far(x, z) }; }), all = at([...lv.boxes.map(([x, z, n]) => ({ x, z, n })), ...lv.meds.map(([k, x, z]) => ({ x, z, k }))]).sort((a, b) => a.d - b.d);
  const what = all.map((o, i) => ({ o, s: i + (mix ? R() * 4 : 0) })).sort((a, b) => a.s - b.s).map(q => q.o), used = [], out = { boxes: [], meds: [] };
  all.forEach((slot, i) => {
    const w = what[i], L = room(slot.x, slot.z, 7, 1); let p = null;
    for (let t = 0; t < 40 && !p; t++) { const c = L[Math.floor(R() * L.length)], x = c % N + .5 + (R() - .5) * .4, z = Math.floor(c / N) + .5 + (R() - .5) * .4; if (liquidAt(x, z) > -90 || inExit(x, z, .6) || Math.hypot(x - lv.start[0], z - lv.start[2]) < 2 || used.some(u => Math.hypot(u[0] - x, u[1] - z) < 2.2) || (lv.heaps || []).some(h => Math.hypot(h[0] - x, h[1] - z) < 1.1 * (h[2] || 1))) continue; p = [x, z]; }
    p ||= [slot.x, slot.z]; used.push(p); if (w.k) out.meds.push([w.k, ...p]); else out.boxes.push(w.n === undefined ? p : [...p, w.n]);
  }); return out;
}
