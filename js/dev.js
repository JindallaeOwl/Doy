// 개발자 메뉴: ` 키로 여닫는다. 여는 동안 게임은 멈춘다
const PI = Math.PI;
export const dev = { open: 0, god: 0, ammo: 0, freeze: 0 };
const PLACES = [ // [이름, 구역, x, z, 방향]. 좌표가 없으면 구역을 처음부터
  ['도살장 처음부터', 0], ['갈고리 홀', 0, 9, 21.5, PI], ['살점 방', 0, 42, 31.5, -PI / 2],
  ['납골당 처음부터', 1], ['뼈 미로', 1, 9, 16, PI], ['성당', 1, 27, 22.5, -PI / 2], ['피 호수', 1, 35, 39.5, PI], ['화로실', 1, 50.5, 41, 0], ['보스', 'boss'],
  ['뱃속 처음부터', 2], ['위장', 2, 12.5, 26, PI], ['창자', 2, 31, 37.5, -PI / 2], ['허파', 2, 54, 40, 0], ['심장실', 2, 44.5, 18.5, .8]], KEYS = '1234567890QWERT';
const FOES = [['A', '근접형'], ['B', '원거리형'], ['C', '기는 것'], ['D', '도살자'], ['E', '떠다니는 것'], ['F', '기생충']];
export function initDev({ jump, act, spawn, boss, onOpen, onClose }) {
  const css = document.createElement('style'); css.textContent = `#dev{position:fixed;inset:0;z-index:9;display:none;align-items:center;justify-content:center;background:#070606b8;color:#f7a02e;font:14px/1.3 "DungGeunMo","NeoDunggeunmo",ui-monospace,monospace;text-shadow:0 0 6px #b81d1699;cursor:default;user-select:none}
#dev.on{display:flex}#dev>div{columns:3 180px;column-gap:28px;box-sizing:border-box;width:min(94vw,740px);max-height:94vh;overflow:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;padding:20px;background:#14110f;border:2px solid #5e0b0d}#dev section{break-inside:avoid;padding-bottom:16px}#dev h2{margin:0 0 6px;font:inherit;color:#b81d16}
#dev button{display:flex;justify-content:space-between;gap:12px;width:100%;padding:6px 8px;border:0;background:none;color:inherit;font:inherit;text-shadow:inherit;text-align:left;cursor:pointer}#dev button:hover,#dev button:focus-visible{outline:0;background:#5e0b0d;color:#ffe79a}#dev i{font-style:normal;color:#887a6c}#dev .t{color:#ffe79a}`;
  document.head.append(css); const el = document.createElement('div'), box = document.createElement('div'), toggles = []; el.id = 'dev'; el.append(box); document.body.append(el);
  const sec = t => { const s = document.createElement('section'), h = document.createElement('h2'); h.textContent = t; s.append(h); box.append(s); return s; };
  const btn = (s, name, fn, key = '') => { const b = document.createElement('button'), i = document.createElement('i'); b.type = 'button'; b.append(name, i); i.textContent = key; b.onclick = fn; s.append(b); return i; };
  const close = () => { dev.open = 0; el.classList.remove('on'); document.activeElement?.blur?.(); onClose(); }, show = () => { dev.open = 1; el.classList.add('on'); onOpen(); el.querySelector('button').focus(); };
  const run = fn => () => { fn(); close(); }, go = PLACES.map(([, ...p]) => run(() => p[0] === 'boss' ? boss() : jump(...p)));
  let s = sec('이동'); PLACES.forEach(([n], i) => btn(s, n, go[i], KEYS[i]));
  s = sec('켜고 끄기'); for (const [k, n] of [['god', '무적'], ['ammo', '예비 탄약 무한'], ['freeze', '적 멈추기']]) { const i = btn(s, n, () => { dev[k] ^= 1; i.textContent = dev[k] ? '켜짐' : '꺼짐'; i.className = dev[k] ? 't' : ''; }, '꺼짐'); toggles.push(i); }
  s = sec('실행'); btn(s, '체력과 탄약 채우기', run(() => act('fill'))); btn(s, '적 모두 없애기', run(() => act('clear'))); btn(s, '출구 바로 열기', run(() => act('exit'))); btn(s, '저장 지우고 새 게임', run(() => act('new')));
  s = sec('앞에 소환'); for (const [k, n] of FOES) btn(s, n, run(() => spawn(k)));
  addEventListener('keydown', e => { // 메뉴가 열려 있으면 게임 쪽 입력으로 넘기지 않는다
    if (e.code === 'Backquote') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) dev.open ? close() : show(); return; } if (!dev.open) return; e.stopImmediatePropagation(); if (e.repeat && !/^Arrow/.test(e.code)) return;
    const d = KEYS.indexOf(/^(?:Digit|Numpad|Key)(.)$/.exec(e.code)?.[1] ?? '-'), B = [...el.querySelectorAll('button')], at = B.indexOf(document.activeElement);
    if (go[d]) { e.preventDefault(); go[d](); } else if (e.code === 'Escape') { e.preventDefault(); close(); } else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { e.preventDefault(); B[(at + (e.code === 'ArrowDown' ? 1 : -1) + B.length) % B.length].focus(); }
  }, true);
  for (const k of ['mousedown', 'mouseup', 'wheel']) el.addEventListener(k, e => e.stopPropagation()); el.addEventListener('click', e => { if (e.target === el) close(); });
}
