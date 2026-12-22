// 터치 조작: 왼쪽은 엄지를 댄 자리에 생기는 스틱, 오른쪽은 둘러보기, 버튼은 글자 없이 아이콘만
export const pad = { ui: 0, away: 0, st: null, ins: { l: 0, r: 0, b: 0 }, down: {} };
const ART = {
  fire: ['.....#.....', '.....#.....', '...#####...', '..#.....#..', '..#.....#..', '###..#..###', '..#.....#..', '..#.....#..', '...#####...', '.....#.....', '.....#.....'],
  kick: ['.######....', '.######....', '.#####.....', '.######....', '.#####.....', '.######....', '.########..', '.##########', '.##########', '...........', '.###.######'],
  load: ['....####..#', '..##....###', '.#......###', '.#.....####', '#..........', '#.........#', '#.........#', '.#.......#.', '.#.......#.', '..##...##..', '....###....'],
  play: ['##.........', '####.......', '######.....', '########...', '##########.', '###########', '##########.', '########...', '######.....', '####.......', '##.........']
};
const B = { // 오른쪽 아래 모서리에서 잰 거리(엄지 하나로 닿는 범위)와 반지름. 아이패드 짧은 변 820 기준
  fire: [118, 215, 56], kick: [245, 190, 40], load: [205, 315, 36], arm: [78, 345, 42], heal: [78, 450, 36]
};
const unit = () => Math.max(.62, Math.min(1.05, Math.min(innerWidth, innerHeight) / 820)), shown = {};
const at = k => { const u = unit(), [x, y, r] = B[k]; return [innerWidth - pad.ins.r - x * u, innerHeight - pad.ins.b - y * u, r * u]; };
const RUN = 1.35, rad = () => 62 * unit();
let box; export function insets() { if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:0 env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; document.body.append(box); } const s = getComputedStyle(box), n = v => parseFloat(v) || 0; pad.ins = { l: n(s.paddingLeft), r: n(s.paddingRight), b: n(s.paddingBottom) }; }
export function initTouch(cv, key, g) {
  const T = new Map(), D = pad.down;
  const hit = (x, y) => { let b = null, m = 1.28; for (const k in B) { if (!shown[k]) continue; const [bx, by, r] = at(k), d = Math.hypot(x - bx, y - by) / r; if (d < m) { m = d; b = k; } } return b; };
  const free = o => { clearTimeout(o.hold); if (o.stick) { pad.st = null; key.tx = key.ty = key.run = 0; } if (o.b) { D[o.b] = 0; if (o.b === 'fire') key.fire = 0; } };
  const drop = () => { for (const o of T.values()) free(o); T.clear(); };
  cv.addEventListener('touchstart', e => {
    e.preventDefault(); const was = pad.away; pad.ui = 1; g.start(); if (was) { pad.away = 0; return; } if (g.over()) { drop(); return g.again(); }
    for (const t of e.changedTouches) {
      const x = t.clientX, y = t.clientY, b = hit(x, y), o = { x, y, b }; T.set(t.identifier, o);
      if (b) { D[b] = 1; if (b === 'fire') g.fire(); else if (b === 'kick') g.kick(); else if (b === 'load') g.load(); else if (b === 'heal') g.heal(); else g.armDown(); }
      else if (x < 70 && y < 70) o.hold = setTimeout(() => { drop(); g.dev(); }, 800); // 왼쪽 위 구석을 꾹 누르면 개발자 메뉴
      else if (x < innerWidth * .45 && !pad.st) { o.stick = 1; pad.st = { x, y, dx: 0, dy: 0 }; }
    }
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    e.preventDefault(); for (const t of e.changedTouches) {
      const o = T.get(t.identifier); if (!o) continue; const x = t.clientX, y = t.clientY, dx = x - o.x, dy = y - o.y; o.x = x; o.y = y;
      if (o.stick) { const s = pad.st, r = rad(); let ax = x - s.x, ay = y - s.y; const l = Math.hypot(ax, ay), m = r * RUN * 1.15; if (l > m) { s.x += ax - ax / l * m; s.y += ay - ay / l * m; ax *= m / l; ay *= m / l; } s.dx = ax; s.dy = ay; const q = Math.min(l, m), v = q < r * .16 ? 0 : Math.min(1, q / r) / (l || 1); key.tx = (l > m ? ax * l / m : ax) * v; key.ty = (l > m ? ay * l / m : ay) * v; key.run = q > r * RUN ? 1 : 0; }
      else if (o.b === 'arm') g.armMove(dx, dy);
      else if (!o.hold) g.look(dx, dy); // 발사 버튼을 누른 채 밀어도 조준이 따라온다
    }
  }, { passive: false });
  const end = e => { e.preventDefault(); if (e.type === 'touchend') g.start(); for (const t of e.changedTouches) { const o = T.get(t.identifier); if (!o) continue; T.delete(t.identifier); free(o); if (o.b === 'arm') g.armUp(e.type === 'touchend'); } };
  cv.addEventListener('touchend', end, { passive: false }); cv.addEventListener('touchcancel', end, { passive: false });
  for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, e => e.preventDefault(), { passive: false });
  addEventListener('blur', drop); addEventListener('resize', drop); document.addEventListener('visibilitychange', () => { if (document.hidden) { drop(); if (pad.ui && g.live()) pad.away = 1; } });
  pad.ui = +(matchMedia('(hover: none) and (pointer: coarse)').matches); pad.drop = drop; insets();
}
const rings = {}, small = {};
function ring(r) { return rings[r] ||= (() => { const c = document.createElement('canvas'), n = c.width = c.height = r * 2 + 3, x = c.getContext('2d'); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(i - r - 1, j - r - 1); if (Math.abs(d - r) < .6) { x.fillStyle = '#e03a22'; x.fillRect(i, j, 1, 1); } else if (d < r && (i + j) % 2 === 0) { x.fillStyle = '#070606'; x.fillRect(i, j, 1, 1); } } return c; })(); }
function mini(im, w, tall) { // 여백을 잘라내고 줄인다. 작아져도 보이도록 한 번 더 겹쳐 밝힌다
  if (!im?.complete || !im.width) return null; return (small[im.src + w] ||= (() => {
    const a = document.createElement('canvas'), n = a.width = im.width, m = a.height = im.height, y = a.getContext('2d', { willReadFrequently: true }); y.drawImage(im, 0, 0); const d = y.getImageData(0, 0, n, m).data; let x0 = n, x1 = 0, y0 = m, y1 = 0; for (let i = 0; i < n * m; i++) if (d[i * 4 + 3] > 40) { x0 = Math.min(x0, i % n); x1 = Math.max(x1, i % n); y0 = Math.min(y0, i / n | 0); y1 = Math.max(y1, i / n | 0); }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.min(w / bw, tall / bh), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bw * k)); c.height = Math.max(1, Math.round(bh * k)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, x0, y0, bw, bh, 0, 0, c.width, c.height); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .8; x.drawImage(c, 0, 0); return c;
  })());
}
export function art(h, k, cx, cy, s, col) { ART[k].forEach((row, j) => { h.fillStyle = col[Math.min(col.length - 1, j >> 2)]; for (let i = 0; i < 11; i++) if (row[i] === '#') h.fillRect(Math.round(cx - 5.5 * s) + i * s, Math.round(cy - 5.5 * s) + j * s, s, s); }); }
export const padKey = () => pad.ui ? [pad.away, ...Object.values(pad.down), pad.st && [pad.st.x, pad.st.y, pad.st.dx, pad.st.dy].map(v => v >> 1)].join() : '';
export function drawPad(h, px, st, icons, HOT, COOL) { // st: { arm, heal, load } 지금 띄울 것
  Object.assign(shown, { fire: 1, kick: 1, arm: 1, load: st.load, heal: st.heal });
  for (const k in B) { if (!shown[k]) continue; const [x, y, r] = at(k).map(v => Math.round(v / px)), on = pad.down[k], c = ring(r), i = k === 'arm' ? st.arm : k === 'heal' ? st.heal : null; h.globalAlpha = on ? 1 : .55; h.drawImage(c, x - r - 1, y - r - 1); h.globalAlpha = on ? 1 : .8;
    if (i) { const m = mini(icons['ic' + i], Math.round(r * (k === 'arm' ? 2.7 : 1.7)), r * 1.7); if (m) h.drawImage(m, x - (m.width >> 1), y - (m.height >> 1)); } else art(h, k, x, y, k === 'fire' && r > 14 ? 2 : 1, on ? HOT : COOL); }
  if (pad.st) { const s = pad.st, r = Math.round(rad() / px), x = Math.round(s.x / px), y = Math.round(s.y / px), k = Math.max(3, Math.round(r * .4)); h.globalAlpha = .45; h.drawImage(ring(r), x - r - 1, y - r - 1); h.globalAlpha = Math.hypot(s.dx, s.dy) > rad() * RUN ? 1 : .7; h.drawImage(ring(k), Math.round((s.x + s.dx) / px) - k - 1, Math.round((s.y + s.dy) / px) - k - 1); }
  h.globalAlpha = 1;
}
