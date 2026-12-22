// 배경 음악: 전부 합성. 16분음표 단위로 미리 예약하고, 싸움의 세기에 따라 악기를 겹친다. 모든 곡은 지하실 울림(D)에 맞춘 프리지아 선법
// 상태 st: { lv 구역, heat 싸움의 세기 0~3, boss 0 없음 1 부르는 중 2 싸움 3 심장이 드러남, dead, paused }
const D2 = 73.42, st2 = n => 2 ** (n / 12);
const X = s => s.replace(/ /g, '').split('').map(c => c === 'x' ? 1 : c === 'o' ? .55 : 0);
// 리프: 숫자는 D에서의 반음. 그냥 숫자는 손바닥으로 막은 음, !는 울리는 파워코드, -는 이어짐, .는 쉼
const riff = s => { const t = s.trim().split(/\s+/); return t.map((c, i) => { if (c === '.' || c === '-') return null; let n = 1; while (t[i + n] === '-') n++; return { n: parseInt(c), open: c.endsWith('!'), len: n }; }); };
export const SONGS = {
  kill: { bpm: 126, div: 4, bars: 8, // 도살장: 쇳덩이와 기계 박자
    gtr: ['0 0 . 0 1! - 0 0 . 0 0 . 6! - 5! -', '0 0 . 0 1! - 0 0 . 0 3! - 1! - -1! -', '0 0 . 0 1! - 0 0 . 0 0 . 6! - 5! -', '0 . 0 0 . 0 8! - - 7! - - 1! - - -', '0 0 . 0 1! - 0 0 . 0 0 . 6! - 5! -', '0 0 . 0 1! - 0 0 . 0 3! - 1! - -1! -', '0! - - - - - 1! - - - - - 3! - 6! -', '5! - - - - - 1! - 0 0 0 0 1 1 -1 -1'].map(riff),
    k1: X('x.....x...x.....'), s1: X('........x.......'), k2: X('x..x..x...xx..x.'), s2: X('....x.......x..o'), h: X('x.o.x.o.x.o.x.oo'), c: X('......x.......x.'), k3: X('x.xxx.x.x.xxx.xx') },
  bone: { bpm: 138, div: 3, bars: 8, // 납골당: 세 잇단음으로 절뚝이는 행진과 합창
    gtr: ['0 . 0 0 . 0 1! - - 0 . 0', '0 . 0 0 . 0 6! - - 5! - -', '0 . 0 0 . 0 1! - - 0 . 0', '3! - - 1! - - 0 . 0 -1! - -', '0! - - - - 0 1! - - - - 1', '3! - - - - 3 1! - - - - 1', '0! - - - - 0 -2! - - - - -2', '-4! - - - - - 1! - - 1 1 1'].map(riff),
    ch: [0, 0, 1, 1, 0, 3, -2, -4], k1: X('x.....x..x..'), s1: X('......x.....'), k2: X('x.xx..x.xx.x'), s2: X('...x.....x..'), h: X('x.ox.ox.ox.o'), c: X('........x...'), k3: X('x.xx.xx.xx.x') },
  gut: { bpm: 104, div: 4, bars: 8, // 뱃속: 심장 박동(쿵-쿵) 위로 질척하게 끌리는 느린 리프
    gtr: ['0! - - - - - 1! - - - 0 0 . 0 -1! -', '0! - - - - - 6! - - - 5! - - - 1! -', '0! - - - - - 1! - - - 0 0 . 0 -1! -', '-2! - - - - - - - 1! - - 0 . 0 1 0', '0 . 0 0 1! - - - 0 . 0 0 3! - - -', '0 . 0 0 1! - - - 6! - - - 5! - - -', '-4! - - - - - - - -2! - - - - - - -', '1! - - - - - - - 0 0 1 1 0 0 -1 -1'].map(riff),
    ch: [0, 1, 0, -2, 0, 6, -4, 1], k1: X('x..o............'), s1: X('................'), k2: X('x..o....x..o....'), s2: X('........x.......'), h: X('x...o...x...o...'), c: X('............x...'), k3: X('x.xox.x.x.xox.xx') },
  boss: { bpm: 164, div: 4, bars: 8,
    gtr: ['0 0 0 0 1! - 0 0 0 0 6! - 5! - 1! -', '0 0 0 0 1! - 0 0 0 0 8! - 7! - 6! -', '0 0 0 0 1! - 0 0 0 0 6! - 5! - 1! -', '3! - - 1! - - 0! - - -1! - - 0 0 0 0', '0! - - - - - - - 1! - - - - - - -', '-2! - - - - - - - 1! - - - 0 0 1 1', '0! - - - - - - - 3! - - - - - - -', '6! - - - 5! - - - 1! - - - 0 1 0 -1'].map(riff),
    ch: [0, 0, 0, 1, 0, 1, 3, 6], k1: X('x...x...x...x...'), s1: X('....x.......x...'), k2: X('x.x.x.xxx.x.x.xx'), s2: X('....x.......x..o'), h: X('x...x...x...x...'), c: X('x...............'), k3: X('xxxxxxxxxxxxxxxx') },
};
const CHORD = { 0: [0, 3, 7], 1: [1, 5, 8], 3: [3, 7, 10], 6: [6, 10, 13], '-2': [-2, 1, 5], '-4': [-4, 0, 3] };
export function makeMusic(ac, dest) {
  const sr = ac.sampleRate, node = (k, o = {}) => { const n = ac['create' + k](); for (const p in o) n[p]?.setValueAtTime ? n[p].value = o[p] : n[p] = o[p]; return n; }, chain = (...a) => { a.reduce((p, q) => (p.connect(q), q)); return a[0]; };
  // ── 소리 재료: 한 번만 계산해 버퍼로 둔다. 8비트쯤으로 거칠게 깎아 옛 샘플 느낌을 낸다
  const buf = (sec, f, bits = 0) => { const n = sec * sr | 0, b = ac.createBuffer(1, n, sr), d = b.getChannelData(0); let m = 0; for (let i = 0; i < n; i++) { d[i] = f(i / sr, i); m = Math.max(m, Math.abs(d[i])); } for (let i = 0; i < n; i++) { d[i] *= Math.min(1, (n - i) / 200) / m; if (bits) d[i] = Math.round(d[i] * bits) / bits; } return b; }, N = () => Math.random() * 2 - 1, S = Math.sin, E = (t, k) => Math.exp(-t * k), TP = 6.28318;
  const pluck = (sec, g, a) => { const L = Math.floor(sr / D2 - .5), n = sec * sr | 0, b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), z = new Float32Array(L); let l = 0, m = 0; for (let i = 0; i < L; i++) { l += (N() - l) * .55; z[i] = l; } for (let i = 0, q = Math.floor(L * .13); i < L; i++) d[i] = z[i] - z[(i + q) % L]; for (let i = L + 1; i < n; i++) d[i] = g * (a * d[i - L] + (1 - a) * d[i - L - 1]); for (const v of d.subarray(0, 4000)) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / 400) / m; return { b, k: D2 * (L + 1 - a) / sr }; };
  const bell = [1, 1.51, 2.03, 2.74, 3.01, 4.17, 5.43], pipe = [1, 2.32, 3.87, 4.21, 6.13, 7.9]; let bp = 0, hp = 0;
  const B = {
    kick: buf(.42, t => S(TP * (46 * t + 5.2 * (1 - E(t, 38)))) * E(t, 9) + N() * E(t, 330) * .5, 100), snare: buf(.34, t => { const x = N(); hp += (x - hp) * .3; return (x - hp * .7) * E(t, 15) + S(TP * (178 * t + 1.1 * (1 - E(t, 40)))) * E(t, 20) * .9; }, 80), hat: buf(.07, t => { const x = N(), y = x - bp; bp = x; return y * E(t, 70); }, 40),
    crash: buf(1.9, t => { const x = N(); hp += (x - hp) * .25; return (x - hp) * E(t, 2.6) + S(TP * 3170 * t + 3 * S(TP * 2113 * t)) * E(t, 4) * .25; }, 90), clang: buf(1.1, t => pipe.reduce((s, r, i) => s + S(TP * 223 * r * t + i) * E(t, 5 + i * 2.6) / (1 + i * .35), 0) + N() * E(t, 160), 70), tom: buf(.6, t => S(TP * (62 * t + 1.7 * (1 - E(t, 22)))) * E(t, 7) + N() * E(t, 120) * .3, 100),
    bell: buf(5, t => bell.reduce((s, r, i) => s + S(TP * 146.83 * r * t) * E(t, .75 + i * .5) / (1 + i * .5), 0) + N() * E(t, 200) * .3), groan: buf(3.4, t => { const u = S(Math.PI * t / 3.4); return S(TP * (74 * t + 3 * S(t * 1.7)) + 5 * u * S(TP * 51.7 * t + 2 * S(t * 9))) * u * u; }, 60),
    mute: [0, 1].map(() => pluck(.34, .8, .62)), open: [0, 1].map(() => pluck(3.2, .985, .72)),
  };
  // ── 믹서
  const bus = node('Gain', { gain: .5 }), dk = node('Gain'), lp = node('BiquadFilter', { type: 'lowpass', frequency: 18000, Q: .3 }), cp = node('DynamicsCompressor', { threshold: -14, ratio: 4, attack: .004, release: .16 }); chain(bus, lp, cp, dk, node('Gain', { gain: .38 }), dest); // 총성과 울음소리보다 아래에 둔다
 
  const IR = ac.createBuffer(2, sr * 2.8 | 0, sr); for (let c = 0; c < 2; c++) { const d = IR.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; l += (N() - l) * (.08 + .45 * E(t, 2.5)); d[i] = l * E(t, 2.3) * Math.min(1, t * 90); } } const rv = node('Convolver', { buffer: IR }), rg = node('Gain', { gain: .9 }); chain(rv, rg, bus); const dr = node('Gain', { gain: .9 }), am = node('Gain', { gain: 1 }), wet = node('Gain', { gain: .16 }); dr.connect(bus); dr.connect(wet).connect(rv); am.connect(bus); am.connect(rv);
  const curve = k => { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(x * k + .12) - Math.tanh(.12); } return c; };
  const amp = pan => { const i = node('Gain', { gain: .5 }); chain(i, node('BiquadFilter', { type: 'highpass', frequency: 85 }), node('WaveShaper', { curve: curve(13), oversample: '2x' }), node('BiquadFilter', { type: 'peaking', frequency: 480, Q: .8, gain: -4 }), node('BiquadFilter', { type: 'peaking', frequency: 2100, Q: .9, gain: 4 }), node('BiquadFilter', { type: 'lowpass', frequency: 4300, Q: .8 }), node('BiquadFilter', { type: 'lowpass', frequency: 5200 }), node('Gain', { gain: .19 }), node('StereoPanner', { pan }), bus); return i; }, GT = [amp(-.75), amp(.75)];
  const bs = node('Gain', { gain: .6 }); chain(bs, node('WaveShaper', { curve: curve(3.5) }), node('BiquadFilter', { type: 'lowpass', frequency: 900 }), node('Gain', { gain: .27 }), bus);
  const play = (b, t, v, to, rate = 1, len = 0) => { const s = node('BufferSource', { buffer: b, playbackRate: rate }), g = node('Gain'); g.gain.setValueAtTime(v, t); if (len) { g.gain.setValueAtTime(v, t + len * .93); g.gain.linearRampToValueAtTime(0, t + len); } s.connect(g).connect(to); s.start(t); if (len) s.stop(t + len + .01); s.onended = () => g.disconnect(); };
  const chord = (n, t, len, open, v = 1) => { GT.forEach((a, i) => { const p = open ? B.open[i] : B.mute[i]; for (const [q, w] of open ? [[0, 1], [7, .8], [12, .5]] : [[0, 1], [7, .55]]) play(p.b, t + i * .007, v * w, a, st2(n + q) * p.k * (1 + (i ? .002 : -.002)), len); }); };
  const waves = {}, voice = (n, t, len, v, dark = 0) => { // 합창: 모음의 울림을 배음에 새긴 파형을 세 사람이 조금씩 어긋나게 부른다
    const f = D2 * 2 * st2(n), key = n + '|' + dark; if (!waves[key]) { const re = new Float32Array(32), im = new Float32Array(32); for (let k = 1; k < 32; k++) { const h = f * k; im[k] = (dark ? [[330, 110, 1], [720, 130, .4]] : [[560, 130, 1], [950, 150, .7], [2650, 300, .22]]).reduce((s, [c, w, a]) => s + a * Math.exp(-(((h - c) / w) ** 2) / 2), .05 / k); } waves[key] = ac.createPeriodicWave(re, im); }
    const g = node('Gain', { gain: 0 }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .3); g.gain.setValueAtTime(v, t + len * .65); g.gain.linearRampToValueAtTime(0, t + len); g.connect(am); for (let i = 0; i < 3; i++) { const o = node('Oscillator'); o.setPeriodicWave(waves[key]); o.frequency.setValueAtTime(f * (1 + (i - 1) * .004), t); for (let q = 0; q < len; q += .35) o.frequency.linearRampToValueAtTime(f * (1 + (i - 1) * .004 + N() * .004), t + q + .35); o.connect(g); o.start(t); o.stop(t + len + .02); if (!i) o.onended = () => g.disconnect(); }
  };
  // ── 진행
  const st = { lv: 0, heat: 0, boss: 0, dead: 0, paused: 0, on: 1 }; let mode = 'amb', lay = 0, step = 0, next = -1, amb = 0, calm = 0, tone = '', log = [];
  const want = () => st.boss >= 2 ? ['boss', st.boss === 3 ? 3 : 2] : st.boss === 1 ? ['call', 1] : st.heat > 0 ? [['kill', 'bone', 'gut'][st.lv] || 'kill', st.heat] : ['amb', 0];
  function ambient(t) { // 박자 없는 불길함: 먼 쇳소리, 신음, 합창, 종
    const r = Math.random(), R = a => a[Math.random() * a.length | 0]; if (st.lv === 2) { if (r < .45) for (let i = 0; i < 4; i++) { play(B.kick, t + i * 1.15, .5, am, .62); play(B.kick, t + i * 1.15 + .27, .3, am, .55); } else if (r < .75) play(B.groan, t, .17, am, R([.25, .3, .36])); else { voice(R([-12, -11]), t, 8, .06, 1); voice(R([-6, 1]), t + 2, 7, .045, 1); } } else if (st.lv) { if (r < .5) for (const n of CHORD[R([0, 0, 1, -2, -4])]) voice(n, t + Math.random() * .8, 7 + Math.random() * 2, .05, 1); else if (r < .72) play(B.bell, t, .13, am, st2(R([-12, -12, -11, -6]))); else if (r < .88) { voice(R([12, 13, 15]), t, 5, .022); voice(R([0, 1]), t + 1, 6, .05, 1); } else play(B.groan, t, .12, am, R([.4, .5, .63])); } else { if (r < .38) play(B.clang, t, .07 + Math.random() * .07, am, R([.35, .42, .5, .71])); else if (r < .68) play(B.groan, t, .15, am, R([.38, .5, .56, .75])); else if (r < .86) { voice(R([-12, -11]), t, 7, .07, 1); voice(R([-5, -6]), t + 1.5, 6, .045, 1); } else for (let i = 0; i < 3; i++) play(B.tom, t + i * R([.42, .55]), .2 - i * .05, am, .7); }
    amb = t + 3.2 + Math.random() * 4.5;
  }
  function beat(t) {
    const s = SONGS[mode], n = s.div * 4, dt = 60 / s.bpm / s.div, i = step % n, bar = Math.floor(step / n) % s.bars, on = i % s.div === 0, fill = bar === s.bars - 1 && i >= n * .75, k = (lay >= 3 ? s.k3 : lay === 2 ? s.k2 : s.k1)[i], sn = (lay >= 2 ? s.s2 : s.s1)[i];
    if (k) play(B.kick, t, k * (on ? .8 : .62), dr); if (sn || fill && lay >= 2) play(B.snare, t, (sn || .35 + .4 * (i / n)) * .6, dr, sn ? 1 : .94); if (lay >= 2 && s.h[i]) play(B.hat, t, s.h[i] * .2, dr, 1 + N() * .05); if (s.c[i] && bar % 2) play(B.clang, t, .15, dr, 1.1 + (bar % 3) * .1); if (lay === 1 && i === n - 2 && bar % 2) play(B.tom, t, .5, dr); if (i === 0 && bar % 4 === 0 && lay >= 2) play(B.crash, t, .3, dr);
    const g = s.gtr[bar][i]; if (g) { const len = g.len * dt; if (lay >= 2) chord(g.n, t, g.open ? len : Math.min(len, .2), g.open, .9); else if (g.open && bar % 2) chord(g.n, t, len, 1, .3); const o = B.open[0]; play(o.b, t, .8, bs, st2(g.n - 12) * o.k, g.open ? len : dt * .85); }
    if (s.ch && i === 0 && (lay >= 3 || mode === 'bone' || mode === 'gut' || bar >= 4)) for (const q of CHORD[s.ch[bar]]) voice(q + (lay >= 3 ? 12 : 0), t, dt * n * 1.15, lay >= 3 ? .045 : .06, lay < 2); if (lay >= 3 && mode === 'kill' && on) { const b = B.open[1]; play(b.b, t, .22, GT[bar % 2], st2(24 + [0, 1, 0, 6, 0, 1, 3, 1][(step / s.div | 0) % 8]) * b.k, dt * 3); }
    if (mode === 'bone' && i === 0 && bar % 4 === 0) play(B.bell, t, .16, am, .5); step++; return dt;
  }
  function call(t) { const i = step++ % 8, u = Math.min(1, step / 64); if (i === 0 || i === 1) play(B.tom, t, (i ? .45 : .75) * (.6 + .4 * u), dr, .62); if (i === 4) play(B.clang, t, .07 + .08 * u, am, .5); if (i === 0 && step % 16 === 1) for (const q of [0, 1, 6]) voice(q - (step % 32 === 1 ? 12 : 0), t, 5.6, .045 + .02 * u, 1); return .36; }
  const ring = (t, big) => { chord(0, t, big ? 3 : 2.4, 1, .8); play(B.kick, t, .9, dr); play(B.crash, t, .34, dr); if (big) { play(B.bell, t, .3, am, .5); play(B.bell, t + 1.6, .2, am, .5); } };
  function pump(now, ahead = .22) {
    const P = st.dead ? 'd' : st.paused ? 'p' : 'o'; if (P !== tone) { tone = P; const q = lp.frequency, g = bus.gain; for (const p of [q, g]) p.cancelScheduledValues(now); q.setTargetAtTime(P === 'd' ? 170 : P === 'p' ? 420 : 18000, now, P === 'd' ? .5 : .12); g.setTargetAtTime(!st.on ? 0 : P === 'd' ? .2 : P === 'p' ? .22 : .5, now, P === 'd' ? .9 : .12); }
    if (next < now) { next = now + .06; if (!amb) amb = now + 1.5; } 
    const q0 = mode === 'amb' || mode === 'call' ? 2.4 : 1; if (q0 !== pump.q) { pump.q = q0; am.gain.setTargetAtTime(q0, now, .4); }
    while (next < now + ahead) {
      const [m, l] = st.dead ? ['amb', 0] : want(), s = SONGS[mode], n = s ? s.div * 4 : 1, q = step % n, up = m !== 'amb' && (mode === 'amb' || mode === 'call' || m === 'boss' && mode !== 'boss');
      if (up && m !== mode) { mode = m; lay = l; step = 0; calm = 0; log.push([next, m, l]); if (m !== 'call') { play(B.crash, next, .36, dr); play(B.kick, next, .9, dr); } } // 싸움은 곧바로 터진다
      else if (s && (m === 'amb' || m === 'call' || m !== mode)) { calm ||= next; const wait = mode === 'boss' || m === 'call' ? 0 : st.dead ? 0 : 3.2; if (next - calm >= wait && (q === 0 || mode === 'boss' || st.dead)) { if (!st.dead) ring(next, mode === 'boss'); log.push([next, m, l]); amb = next + 4; mode = m; lay = l; step = 0; calm = 0; next += m === 'amb' ? .1 : 2.6; continue; } }
      else if (s) { calm = 0; if (l > lay && q % s.div === 0 || l < lay && q === 0 && Math.floor(step / n) % 2 === 0) { if (l > lay && l >= 2) play(B.crash, next, .26, dr); lay = l; log.push([next, m, l]); } }
      else if (mode === 'call' && m === 'amb') { mode = 'amb'; step = 0; }
      if (mode === 'amb') { if (next >= amb && !st.dead) ambient(next); next += .1; } else next += mode === 'call' ? call(next) : beat(next);
    }
  }
  return { st, pump, log, bus, set(o) { Object.assign(st, o); }, toggle() { st.on ^= 1; tone = ''; return st.on; }, duck(v, d) { if (!st.on) return; const t = ac.currentTime, g = dk.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, .008); g.setTargetAtTime(1, t + d, .14); } };
}
