import * as T from 'three';
import { G, postMat, gunMat, clayMat } from './shaders.js';
import { roll, rollItems, anyKind, costOf, retreat } from './spawn.js';
import { Worm, initWorm } from './worm.js';
import { initBatch, batch } from './batch.js';
import { core, initCore, placeCore, stepCore, coreRay, hitCore, burstCore } from './core.js';
import { loadLevel, setExit, setLid, setPlug, lodWorld, inExit, route, liquidAt, ray, walk, support, floorAt, ceilAt, flow, light, sees, dist, caustic, N as WN, SOLID } from './world.js';
import { stepAll, bodies } from './physics.js';
import { initGore, stepGore, resetGore, clearRanges, gibs, guts, popGib, killGib, gib, spray, meat, drop, decal, wipe, V, rnd, I, dispose } from './gore.js';
import { Demon, initEnemies, enemies, limbs, shots } from './enemy.js';
import { fly, stuck, pins, initNails, stick, pin, stepPins, drawNails, resetNails } from './nails.js';
import { initFire, stepFire, fireLights, resetFire, throwMol, shatter, ignite, setTrace, cells, bottles } from './fire.js';
import { sfx, saw, startAudio, listener, music, toggleMusic, musicState } from './audio.js';
import { CLAY } from './textures.js';
import { LEVELS } from './levels.js';
import { dev, initDev } from './dev.js'; import { pad, initTouch, insets, padKey, drawPad, art } from './touch.js';
import { Boss, prepBoss } from './boss.js';
import { initProps, placeProps, flickProps, stepHang, hang } from './props.js';
T.ColorManagement.enabled = false;
const cv = document.getElementById('c'), hud = document.getElementById('h'), hx = hud.getContext('2d'), R = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false; R.setPixelRatio(1);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(72, 1, .04, 80), rt = new T.WebGLRenderTarget(480, 270, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), rg = new T.WebGLRenderTarget(480, 270, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }), one = new T.PerspectiveCamera(), full = m => { const s = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(1, 1), m); q.frustumCulled = false; s.add(q); return s; }, post = full(postMat), gunS = full(gunMat); cam.rotation.order = 'YXZ'; postMat.uniforms.uSrc.value = rt.texture;
let SW = 480, SH = 270, PX = 3; function size() { const w = innerWidth, h = innerHeight; SH = h > w ? 400 : 270; SW = Math.max(160, Math.min(720, Math.round(SH * w / h / 2) * 2)); R.setSize(SW * 3, SH * 3, false); rt.setSize(SW * 1.5, SH * 1.5); rg.setSize(SW, SH); G.uRes.value.set(SW * 1.5, SH * 1.5); G.uBase.value.set(SW, SH); postMat.uniforms.uGun.value = rg.texture; /* 3배 화면이면 1.5배 3D도 1배 총도 도트가 고르게 떨어진다 */ cam.aspect = w / h; cam.fov = h > w ? 84 : 72; cam.updateProjectionMatrix(); PX = Math.max(1, h / SH); hud.width = SW; hud.height = SH; hudKey = ''; } let hudKey = ''; addEventListener('resize', () => { size(); if (pad.ui) insets(); });
let lvI = 0, LV = LEVELS[0]; loadLevel(scene, LV); initGore(scene); initEnemies(scene); initProps(scene); initFire(scene); initCore(scene); initBatch(scene); initWorm(scene); scene.matrixWorldAutoUpdate = false; placeProps(LV); placeCore(LV); size();
const YU = V(0, 1, 0);
// ───── 플레이어
const P = { pos: V(9, 0, 3.4), eye: V(9, 1.6, 3.4), vel: V(), yaw: Math.PI, pitch: 0, hp: 100, mag: 8, res: 24, dbl: 2, nail: 80, syr: 1, ban: 1, mol: 1, regen: 0, heal: 0, hits: 0, h: 1.6, dead: 0, bob: 0, kick: 0, shake: 0, gore: 0, hurtA: 0, sx: 0, sy: 0, roll: 0,
  hurt(d, from) { if (P.dead || dev.god) return; P.hits++; P.hp = Math.max(0, P.hp - d); P.hurtA = Math.min(1, P.hurtA + .35 + d / 45); P.shake = Math.min(1, P.shake + .45); P.roll = rnd(.09); if (from) { const v = V().subVectors(P.pos, from).setY(0).normalize(); P.vel.addScaledVector(v, 3.5); } sfx('hurt'); if (P.hp <= 0) { P.dead = .001; sfx('die'); } } };
const tex = {}, tl = new T.TextureLoader(); const FR = ['idle', 'fire0', 'fire1', 'recover', 'pk0', 'pk1', 'pk2', 'pk3', 'load0', 'load1', 'load2', 'load3', 'sawi0', 'sawi1', 'sawr0', 'sawr1', 'sawr2', 'naili', 'nailf0', 'nailf1', 'nailf2', 'didle', 'dfire0', 'dfire1', 'drec', 'dopen0', 'dopen1', 'dload0', 'dload1', 'dopen2', 'dseat', 'dflk0', 'dflk1', 'dflk2', 'dflk3', 'dflk4', 'syi', 'syc', 'sy0', 'sy1', 'sy2', 'sy3', 'sy4', 'bai', 'ba0', 'ba1', 'ba2', 'ba3', 'ba4', 'ba5', 'ba6', 'ba7', 'moi', 'mo0', 'mo1', 'mo2', 'mo3', 'mo4', 'moh0', 'moh1', 'moh2', 'mot0', 'mot1', 'mot2', 'leg0', 'leg1', 'leg2', 'leg3']; const loading = Promise.all(FR.map(k => tl.loadAsync(`assets/weapon/${k}.png`).then(t => { t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; tex[k] = t; })));
const PUMP = [['pk0', .04, null, -40, -260, 0], ['pk1', .06, 'pumpA', -150, -900, -.3], ['pk2', .11], ['pk3', .06, 'pumpB', 190, 960, .5]]; // 당겨서 덜컥 멈추고(척) 밀어서 잠근다(컥)
const SEQ = {
  syr: [['syi', .1], ['syc', .17, 'medcap', 120, 160, 0], ['sy0', .16, 'dcloth', 0, 120, 0], ['sy1', .15, 'medstab', -80, -950, .45], ['sy2', .15, 'medpush', 0, -160, 0], ['sy3', .22, null, 0, -260, -.12], ['sy4', .13, 'medpull', 160, 420, .15]], // 틱, 푹, 쭈욱
  ban: [['bai', .1], ['ba0', .3, 'dcloth', 0, 100, 0], ['ba1', .27, 'medwrap', -80, 260, .06], ['ba2', .23, null, 80, -300, 0], ['ba3', .25, 'medwrap', -80, 260, .06], ['ba4', .22, null, 80, -300, 0], ['ba5', .25, 'medwrap', -80, 260, .06], ['ba6', .4, 'medtear', 60, 480, .18], ['ba7', .4, 'medtie', 0, -520, -.12]], // 휙, 휙, 휙, 찌익
  mol: [['moi', .05], ['mo0', .13, 'dcloth', 0, 140, 0], ['mo1', .13, 'ligopen', 70, 190, .05], ['mo2', .14, 'ligflint', 40, 90, 0], ['mo3', .2, 'ligcatch', 0, 60, 0], ['mo4', .08]], molt: [['mot0', .14, 'dcloth', 160, -320, -.3], ['mot1', .08, 'dwhip', -340, 760, .6], ['mot2', .15]], // 찰칵, 칙, 화륵 → 젖혔다 던진다
  fire: [['fire0', .05, null, 60, -520, 0], ['fire1', .06], ['recover', .12], ...PUMP, ['idle', .15, null, -30, -300, -.06]], cock: [...PUMP, ['idle', .06, null, -30, -300, -.06]],
  load: [['load0', .09], ['load1', .07, 'shslide', 60, 60, 0], ['load2', .055, null, 110, 720, .2], ['load3', .125]],
  dfire: [['dfire0', .06], ['dfire1', .08], ['drec', .14], ['didle', .1]], // [그림, 머무는 시간, 소리, 총이 튕기는 속도 x·y, 화면이 튕기는 정도]  움직임은 1~2프레임, 멈춤은 길게
  dload: [['didle', .09, 'dlatch', 130, -330, .14], ['dopen0', .034], ['dopen2', .05, 'ddrop', -260, -1250, -.5], ['dopen1', .17, 'dping'], ['dload0', .13, 'dslide', 90, 60, 0], ['dload1', .15, 'dseat', 90, 640, .24], ['dseat', .06, null, -90, -200, 0],
    // 왼손을 떼고 한 손으로: 내렸다가(예비) → 확 채 올리면 → 관성으로 총열이 닫힌다 → 왼손이 다시 받친다
    ['dflk0', .06], ['dflk1', .15, 'dcloth', -60, -520, -.3], ['dflk2', .034, 'dwhip', 60, 500, .25], ['dflk3', .034], ['dflk4', .13, 'dclose', 330, 1100, .95], ['didle', .11, 'dgrip', -60, -420, -.12]] }; const gun = { q: null, i: 0, t: 0, f: 'idle', load: 0, want: 0, w: 'shot', sw: 0, cut: 0, ct: 0, next: null, jx: 0, jy: 0, vx: 0, vy: 0 };
const firing = () => key.fire || key.sp;
// 무기 교체: 내렸다가 새 무기를 올린다. 탄환이 실제로 들어간 뒤의 장전만 유지된다
const MED = { syr: 2, ban: 3, mol: 3 }, heals = w => w === 'syr' || w === 'ban'; // 손에 드는 소모품과 최대 소지 수
function swap(w) { if (P.dead || gun.next || w === gun.w) return; if (MED[w]) { if (!P[w]) { sfx('dry'); return; } if (heals(w)) gun.med = w; } if (!MED[gun.w]) gun.last = gun.w; gun.next = w; gun.lit = 0; gun.sw = .3; gun.q = null; if (gun.w === 'shot') gun.f = 'idle'; sfx('load'); }
const ORD = ['shot', 'dbl', 'nail', 'saw'], cycle = k => { const o = ORD, i = o.indexOf(gun.w); swap(i < 0 ? gun.last || 'shot' : o[(i + k + o.length) % o.length]); }, spare = () => P.nail > 0 ? 'nail' : P.dbl > 0 ? 'dbl' : P.mag > 0 ? 'shot' : 'saw';
const play = k => { gun.q = SEQ[k]; gun.name = k; gun.i = 0; gun.t = 0; enter(); }; function enter() { const s = gun.q[gun.i]; gun.f = s[0]; if (s[3] !== undefined) { gun.vx += s[3]; gun.vy += s[4]; P.kick += s[5]; P.roll += s[5] * .018; } if (s[0] === 'dopen2') for (; gun.sp > 0; gun.sp--) shellOut(); if (s[0] === 'dload1') { const n = Math.min(2 - P.dbl, P.res); P.dbl += n; P.res -= n; } if (MED[gun.name]) medStep(s[0]); if (s[2]) sfx(s[2], null, { pumpA: .55, pumpB: .68, shslide: 2 }[s[2]] || 1); if (s[0] === 'pk1' && gun.name === 'fire') shellOut(); if (gun.name === 'load' && gun.i === 2) { sfx('shseat' + P.mag, null, 1.5); P.mag++; P.res--; if (P.mag === 8 || !P.res) { gun.vy += 420; P.kick += .22; } } }
function shellOut() { const o = V(.16, -.18, -.35).applyEuler(cam.rotation).add(P.eye), v = V(2.2 + rnd(.4), 2, rnd(.4)).applyEuler(cam.rotation); gib('shell', o, v, { r: .014, wet: 0, snd: 'bone' }); }
// 힐템: 쏘는 대신 내 몸에 쓴다. 다 쓰면 들고 있던 무기로 돌아간다. 붕대는 맞으면 끊기지만 감은 만큼은 회복된다
function medStep(f) {
  if (f === 'syc') { const o = V(.1, -.2, -.45).applyEuler(cam.rotation).add(P.eye); gib('shell', o, V(-1.4, 1.6, -.6).applyEuler(cam.rotation), { r: .01, s: .7, wet: 0, snd: 'bone' }); } if (f === 'sy1') { P.syr--; P.gore = Math.min(1, P.gore + .06); } if (f === 'sy2') { P.regen += 40; P.beat = 2.6; } if (f === 'sy3') P.heal = 1;
  if (f === 'ba1') P.ban--; if (/ba[1-6]/.test(f)) { P.regen += 10; P.heal = Math.max(P.heal, .16); }
}
// 화염병: 누르면 불을 붙이고, 누르고 있는 동안 들고 겨누다가, 떼면 던진다
function stepMol(dt) {
  if (gun.q) { gun.t += dt; while (gun.q && gun.t >= gun.q[gun.i][1]) { gun.t -= gun.q[gun.i][1]; if (++gun.i >= gun.q.length) { const n = gun.name; gun.q = null; if (n === 'mol') { gun.lit = 1; gun.t = 0; } else return swap(gun.last || 'shot'); } else { enter(); if (gun.f === 'mot1') { P.mol--; gun.lit = 0; const f = V(0, 0, -1).applyEuler(cam.rotation), o = V(-.02, .02, -.35).applyEuler(cam.rotation).add(P.eye); throwMol(o, f.multiplyScalar(13.5).add(V(P.vel.x * .5, 2.6, P.vel.z * .5))); alarm(9); } } } if (gun.q) return; }
  const on = !P.dead && (key.fire || key.sp); if (gun.lit) { gun.t += dt; gun.f = 'moh' + Math.floor(gun.t * 12) % 3; if (Math.random() < dt * 5) sfx('crackle', null, .35); if (!on && !P.dead) play('molt'); return; }
  gun.f = 'moi'; if (on || !P.dead && gun.want > 0) { if (!P.mol) swap(gun.last || 'shot'); else play('mol'); } gun.want = 0;
}
function stepMed(dt) {
  if (gun.w === 'mol') return stepMol(dt); const w = gun.w; if (gun.q) { if (w === 'ban' && P.hits !== gun.hits) { gun.q = null; gun.f = 'bai'; sfx('rip', null, .7); swap(gun.last || 'shot'); return; } gun.t += dt; while (gun.q && gun.t >= gun.q[gun.i][1]) { gun.t -= gun.q[gun.i][1]; if (++gun.i >= gun.q.length) { gun.q = null; if (w === 'syr') gib('syr', V(.12, -.12, -.4).applyEuler(cam.rotation).add(P.eye), V(2.4, 1.6, -1).applyEuler(cam.rotation), { r: .02, wet: 0, snd: 'bone', burst: 0 }); swap(gun.last || 'shot'); } else enter(); } return; }
  gun.f = w === 'syr' ? 'syi' : 'bai'; if (!P.dead && (key.fire || key.sp || gun.want > 0)) { if (P.hp + P.regen >= 100 || !P[w]) { if (!gun.dry) sfx('dry'); gun.dry = 1; } else { gun.hits = P.hits; play(w); } } else gun.dry = 0; gun.want = 0;
}
function stepGun(dt) {
  gun.vx += (-820 * gun.jx - 30 * gun.vx) * dt; gun.vy += (-820 * gun.jy - 30 * gun.vy) * dt; gun.jx += gun.vx * dt; gun.jy += gun.vy * dt; // 덜컥 튕겼다 한 번 되튀는 스프링
  if (leg.i >= 0) { saw(gun.w === 'saw' ? 1 : 0); return; } // 차는 동안 손은 멈춘다
  if (gun.sw > 0) { gun.sw -= dt; if (gun.next && gun.sw < .15) { gun.w = gun.next; gun.next = null; gun.f = { saw: 'sawi0', nail: 'naili', shot: 'idle', dbl: 'didle', syr: 'syi', ban: 'bai', mol: 'moi' }[gun.w]; gun.nt = 0; if (gun.w === 'saw') sfx('pull'); } key.reload = 0; gun.want = 0; if (gun.sw > 0) { saw(gun.w === 'saw' && !gun.next ? 1 : 0); return; } }
  if (gun.w === 'saw') { stepSaw(dt); key.reload = 0; return; } saw(0);
  if (gun.w === 'nail') { stepNail(dt); key.reload = 0; return; } if (MED[gun.w]) { stepMed(dt); key.reload = 0; return; }
  if (gun.w === 'dbl') { // 두 발을 한꺼번에. 쏘고 나면 꺾어서 탄피를 빼고 다시 채운다
    if (gun.q) { gun.t += dt; while (gun.q && gun.t >= gun.q[gun.i][1]) { gun.t -= gun.q[gun.i][1]; if (++gun.i >= gun.q.length) { gun.q = null; gun.f = 'didle'; } else enter(); } }
    if (!gun.q && !P.dead) { const w = firing() || gun.want > 0; if (P.dbl > 0 && w) { gun.want = 0; shootDbl(); } else if (P.res > 0 && (P.dbl === 0 || P.dbl < 2 && key.reload)) play('dload'); else if (w) { if (!gun.dry) sfx('dry'); gun.dry = 1; gun.want = 0; swap(spare()); } else gun.dry = 0; } key.reload = 0; gun.want -= dt; return; }
  if (gun.q) { gun.t += dt; while (gun.q && gun.t >= gun.q[gun.i][1]) { gun.t -= gun.q[gun.i][1]; if (++gun.i >= gun.q.length) { const n = gun.name; gun.q = null; gun.f = 'idle'; if (n === 'load') { if (P.mag < 8 && P.res > 0 && !(firing() && P.mag > 0)) play('load'); else play('cock'); } } else enter(); } }
  if (!gun.q && !P.dead) { if (firing() || gun.want > 0) { if (P.mag > 0) shoot(); else if (P.res > 0) play('load'); else { if (gun.want > 0 || !gun.dry) sfx('dry'); gun.dry = 1; swap(spare()); } gun.want = 0; } else { gun.dry = 0; if (key.reload && P.mag < 8 && P.res > 0) play('load'); } } key.reload = 0; gun.want -= dt;
}
let stop = 0, muzzle = 0; const D0 = V();
// ───── 발차기: 무엇을 들고 있든 나간다. 산 적은 밀쳐내고, 시체와 살점과 떨어진 머리는 걷어찬다
const KICK = [['leg0', .075], ['leg1', .035], ['leg2', .13], ['leg3', .07], ['leg0', .07]], leg = { i: -1, t: 0, cd: 0, want: 0, x: 0, y: 0, vx: 0, vy: 0 };
function stepKick(dt) {
  leg.cd -= dt; leg.want -= dt; leg.vx += (-900 * leg.x - 32 * leg.vx) * dt; leg.vy += (-900 * leg.y - 32 * leg.vy) * dt; leg.x += leg.vx * dt; leg.y += leg.vy * dt; if (P.dead) { leg.i = -1; return; }
  if (leg.i < 0) { if (leg.want > 0 && leg.cd <= 0) { leg.i = leg.t = leg.want = 0; leg.cd = .6; sfx('kick'); } return; }
  leg.t += dt; while (leg.i >= 0 && leg.t >= KICK[leg.i][1]) { leg.t -= KICK[leg.i][1]; if (++leg.i >= KICK.length) leg.i = -1; else if (leg.i === 2) kickHit(); }
}
function kickHit() {
  cam.updateMatrixWorld(); const f = V(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), es = new Map(), done = new Set(); let hit = 0, wall = null, live = 0; P.vel.addScaledVector(f, 2.4); alarm(7);
  const one = (b, d) => { b.blunt = 1; if (b.e) { if (!es.has(b.e)) { es.set(b.e, b); b.d = d; } } else if (b.limb || b.g) ; else if (b.o) { if (!done.has(b.o)) { done.add(b.o); impact(b, d, 10, 2); hit = 1; } } else if (b.core || b.q) { impact(b, d, 20); hit = 1; } else if (b.w && (!wall || b.t < wall.t)) wall = b; };
  for (const [x, y] of [[0, 0], [-.16, -.05], [.16, -.05], [0, -.3], [0, -.62]]) { const d = V(x, y, -1).normalize().applyEuler(cam.rotation); one(trace(d, 2), d); } const lo = V(P.pos.x, P.pos.y + .75, P.pos.z); for (const x of [-.13, .13]) { const d = V(x, 0, -1).normalize().applyAxisAngle(YU, P.yaw); one(trace(d, 1.9, lo), d); }
  if (![...es.keys()].some(e => e.mode !== 'rag')) for (const e of enemies) { // 낮게 기거나 살짝 비켜 선 적도 놓치지 않는다
    if (e.mode === 'rag' || e.boss || e.under) continue; const x = e.pos.x - P.pos.x, z = e.pos.z - P.pos.z, a = x * f.x + z * f.z; if (a < .2 || a > 1.9 || Math.abs(x * f.z - z * f.x) > .55) continue;
    for (const i of [1, 2, 0, 3]) { const d = V().subVectors(e.R[i], P.eye).normalize(), b = trace(d, 2.4); if (b.e === e) { one(b, d); break; } }
  }
  for (const [e, b] of es) { const was = e.mode !== 'rag'; if (was) { live = 1; impact(b, b.d, e.boss ? 18 : 30, 1); e.after(f); } if (e.shove && !e.gone) e.shove(f, was && e.mode === 'rag' ? 1.25 : 1); hit = 1; done.add(e); }
  // 발치에 널린 것은 조준하지 않아도 함께 차인다
  const foot = p => { const x = p.x - P.pos.x, z = p.z - P.pos.z, a = x * f.x + z * f.z; return a > -.1 && a < 1.75 && Math.abs(x * f.z - z * f.x) < .5 && p.y > P.pos.y - .5 && p.y < P.pos.y + 1.7 && !(wall && a > wall.t + .3); };
  for (const e of enemies) if (e.mode === 'rag' && e.shove && !done.has(e) && e.b.p.some((p, i) => !e.b.off[i] && foot(p))) { e.shove(f, 1); hit = 1; }
  for (const l of limbs) if (l.b.p.some(foot)) { l.b.pushAll(V(f.x * 7 + rnd(1), 3.4, f.z * 7 + rnd(1))); hit = 1; }
  for (const g of gibs) if (!g.ammo && !g.med && foot(g.b.p[0])) { const s = g.name === 'head' ? 1.45 : 1; g.b.push(0, V((f.x * 7.5 + rnd(.8)) * s, 3.2 * s + Math.max(0, P.pitch) * 4, (f.z * 7.5 + rnd(.8)) * s)); g.av?.set(rnd(14), rnd(6), rnd(14)); hit = 1; }
  if (hit) { sfx('kickhit'); stop = live ? .07 : .035; P.shake = Math.min(1, P.shake + (live ? .6 : .35)); P.gore = Math.min(1, P.gore + (live ? .07 : .02)); leg.vy -= 420; leg.vx += rnd(160); } else if (wall) { impact(wall, f, 0); sfx('kickw', wall.at); P.shake = Math.min(1, P.shake + .5); P.vel.addScaledVector(f, -5); leg.vy -= 520; }
}

function trace(d, max, o = P.eye) { // 광선이 처음 닿는 것: 적, 팔다리, 조각, 갈고리, 안구, 벽
  const w = ray(o, d, max); let best = w && w.t < max ? { t: w.t, w } : { t: max };
  for (const e of enemies) { const h = e.raycast(o, d, best.t); if (h && h.t < best.t) best = h; } for (const l of limbs) { const h = l.raycast(o, d, best.t); if (h && h.t < best.t) best = h; }
  for (const g of gibs) { if (!g.wet && g.name !== 'jaw') continue; const v = V().subVectors(g.b.p[0], o), b = v.dot(d); if (b > 0 && b < best.t && v.lengthSq() - b * b < (g.r * 1.3) ** 2 + .0006) best = { t: b, g }; } for (const c of hang) for (let j = 2; j < c.r.b.p.length; j++) { const v = V().subVectors(c.r.b.p[j], o), b = v.dot(d), rr = j === c.n ? .24 : j === c.n - 1 && c.car ? .16 : .035; if (b > 0 && b < best.t && v.lengthSq() - b * b < rr * rr) best = { t: Math.max(0, b - rr * .7), o: c, j }; }
  { const h = coreRay(o, d, best.t); if (h) best = h; }
  for (const q of shots) if (q.eye) { const v = V().subVectors(q.p, o), b = v.dot(d); if (b > 0 && b < best.t && v.lengthSq() - b * b < .05) best = { t: b, q }; }
  best.at = V().copy(o).addScaledVector(d, best.t); return best;
}
setTrace(trace);
function impact(best, d, dmg, k = 1) { // k: 밀어내는 힘
  const at = best.at; if (best.core) { if (hitCore(at, d, dmg)) openExit(); } else if (best.q) { const j = shots.indexOf(best.q); if (j >= 0) shots.splice(j, 1); sfx('burst', at, .8); spray(at, d, 24, 3.5, 1, .02); meat(at, V(d.x * 2, 1.5, d.z * 2), 3, .7); } else if (best.e) best.e.hurt(best, d, dmg, k); else if (best.limb) best.limb.hurt(best, d); else if (best.g) { best.g.b.push(0, V(d.x * 4 * k, 2.4 * k, d.z * 4 * k)); if (--best.g.hp <= 0 && best.g.burst && best.g.name !== 'jaw') popGib(best.g, d); }
  else if (best.o) { best.o.r.b.push(best.j, V().copy(d).multiplyScalar((best.o.car ? 1.1 : 3) * k)); if (best.o.car && best.j >= best.o.n - 1) { spray(at, d.clone().negate(), 5, 2.4, .8); const m = best.o.car, h = at.clone().applyMatrix4(m.matrix.clone().invert()), u = m.material.uniforms; if (u.uNH.value < 10) u.uHole.value[u.uNH.value++].set(h.x, h.y, h.z, .045); } else sfx('shell', at); }
  else if (best.w) { const n = best.w.n; for (let q = 0; q < 4; q++) drop(at, V(n.x * 2 + rnd(1.6), n.y * 2 + rnd(1.6) + .6, n.z * 2 + rnd(1.6)), .012, 2); }
}
function shoot() {
  P.mag--; play('fire'); sfx('shot'); muzzle = 1; P.kick = 1; P.shake = Math.min(1, P.shake + .4); cam.updateMatrixWorld(); const hitE = new Set(); let near = 0; D0.set(0, 0, -1).applyEuler(cam.rotation);
  for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283, r = i ? .016 + .044 * Math.sqrt(Math.random()) : 0, d = V(Math.cos(a) * r * 1.15, Math.sin(a) * r * .85, -1).normalize().applyEuler(cam.rotation), best = trace(d, 50); impact(best, d, 16 * Math.max(.45, Math.min(1, 1.25 - best.t / 22))); if (best.e) { hitE.add(best.e); if (best.t < 2.6) near += .035; } }
  for (const e of hitE) e.after(D0.clone().setY(0).normalize()); if (hitE.size) stop = [...hitE].some(e => e.mode === 'rag') ? .062 : .042; P.gore = Math.min(1, P.gore + near); alarm(20);
}
function shootDbl() {
  const sh = P.dbl; P.dbl = 0; gun.sp = sh; play('dfire'); sfx('dshot'); muzzle = 1.5; P.kick = 1.7; P.shake = 1; cam.updateMatrixWorld(); const hits = new Map(); let near = 0; D0.set(0, 0, -1).applyEuler(cam.rotation); P.vel.x -= D0.x * 2.6 * sh; P.vel.z -= D0.z * 2.6 * sh;
  for (let i = 0; i < 11 * sh; i++) { const a = Math.random() * 6.283, r = .1 * Math.sqrt(Math.random()), d = V(Math.cos(a) * r * 1.25, Math.sin(a) * r * .8, -1).normalize().applyEuler(cam.rotation), b = trace(d, 50); impact(b, d, 15 * Math.max(.3, Math.min(1, 1.3 - b.t / 11)), 1.25); if (b.e) { const h = hits.get(b.e) || [0, 9]; h[0]++; h[1] = Math.min(h[1], b.t); hits.set(b.e, h); if (b.t < 2.8) near += .03; } }
  const f = D0.clone().setY(0).normalize(); for (const [e, [n, t]] of hits) { const was = e.mode !== 'rag'; e.after(f); if (was && e.mode === 'rag' && t < 3.6 && n >= 9 && !e.D.float) e.halve(f); } if (hits.size) stop = .075; P.gore = Math.min(1, P.gore + near); alarm(26);
}
const alarm = r => { for (const e of enemies) if (e.mode === 'sleep' && e.pos.distanceTo(P.pos) < r) e.wake(); };
// ───── 네일건: 못은 실제로 날아가는 투사체다. 죽은 살에 맞으면 꿰어서 뒤쪽 벽까지 끌고 간다
function stepNail(dt) {
  gun.nt = Math.max(0, (gun.nt || 0) - dt); gun.fr = Math.max(0, (gun.fr || 0) - dt); const want = !P.dead && (firing() || gun.want > 0); gun.want -= dt;
  if (want && gun.nt <= 0) { if (P.nail > 0) { P.nail--; gun.nt = .09; gun.fr = .09; gun.n = (gun.n || 0) + 1; gun.want = 0; gun.dry = 0; sfx('nail'); muzzle = Math.max(muzzle, .45); P.kick = Math.min(1, P.kick + .2); P.shake = Math.min(1, P.shake + .1); alarm(14);
      const d = V(rnd(.011), rnd(.011), -1).normalize().applyEuler(cam.rotation), a = V(); light(P.eye, a); fly.push({ p: P.eye.clone(), d, l: 0, a, o: V(.07, -.13, -.3).applyEuler(cam.rotation) }); }
    else { if (!gun.dry) sfx('dry'); gun.dry = 1; gun.want = 0; swap(P.mag + P.res > 0 ? 'shot' : spare()); } }
  gun.f = gun.fr > .05 ? 'nailf0' : gun.fr > 0 ? 'nailf1' : gun.nt > 0 ? 'nailf2' : 'naili';
}
const near = (b, p) => { let k = 0, m = 9; b.p.forEach((q, i) => { const l = q.distanceTo(p); if (l < m && !b.off[i]) { m = l; k = i; } }); return k; };
const FLY = { v: 24, trail: 1, floor: 1 }; // 못에 떨어져 나간 머리와 팔다리는 못의 궤적 그대로 날아가 꽂힌다
function nailHit(b, d) {
  const at = b.at; if (b.w) { stick(at, d); sfx('nailw', at, .8); for (let q = 0; q < 3; q++) drop(at, V(b.w.n.x * 2 + rnd(1.4), b.w.n.y * 2 + rnd(1.4) + .5, b.w.n.z * 2 + rnd(1.4)), .01, 2); return; }
  if (b.q) return impact(b, d, 12, .4); sfx('nailf', at, .9);
  if (b.e) { const e = b.e, n0 = new Set(limbs), g0 = new Set(gibs), m = b.m; impact(b, d, 13, .5); stick(at, d, m); e.after(V(d.x, 0, d.z).normalize(), 1); if (e.gone) return; if (e.boss) ; else if (e.mode === 'rag' && e.nd) pin(e.b, near(e.b, at), d); else e.nl = { t: G.uTime.value, d: d.clone() }; for (const l of limbs) if (!n0.has(l)) { if (pin(l.b, 1, d, 14, 0, FLY)) stick(l.b.p[1], d, Object.values(l.ms)[0]); } for (const g of gibs) if (!g0.has(g) && /head|hand|foot/.test(g.name)) { if (!pin(g.b, 0, d, 30, 0, FLY)) continue; g.av.set(0, 0, 0); g.g.position.copy(g.b.p[0]); g.g.children[0].quaternion.copy(g.roll); if (g.pv) g.g.children[0].position.copy(g.pv).applyQuaternion(g.roll).negate(); stick(g.b.p[0], d, g.name === 'head' ? g.g.children[0].children[0] : g.g.children[0]); } return; }
  if (b.limb) { const l = b.limb; stick(at, d, Object.values(l.ms)[b.i && Object.values(l.ms)[1] ? 1 : 0]); if (pin(l.b, b.i, d)) spray(at, d, 5, 3, .7); else impact(b, d, 13, .4); return; }
  if (b.g) { if (b.g.name !== 'shell' && pin(b.g.b, 0, d)) { stick(b.g.b.p[0], d, b.g.g.children[0]); spray(at, d, 5, 3, .7); } else impact(b, d, 13, .4); return; }
  if (b.o) { impact(b, d, 13, .5); if (b.o.car && b.j >= b.o.n - 1) stick(at, d, b.o.car); }
}
// 못을 맞고 숨이 끊긴 적은 가슴 위쪽이 꿰여 벽에 매달린다
function hangDead() { for (const e of enemies) if (e.mode === 'rag' && !e.nd) { e.nd = 1; if (!e.nl || G.uTime.value - e.nl.t > 2.2) continue; const d = e.nl.d.setY(e.nl.d.y * .2).normalize(); if (pin(e.b, 2, d, 6, e.pos.y + 1.15)) { stick(e.b.p[2], d, e.parts.cL || e.parts.cR || e.parts.pe); e.b.pushAll(V(d.x * 3, .6, d.z * 3)); } } }
function stepFly(dt) { hangDead(); for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i], s = 44 * dt, b = trace(f.d, s, f.p); if (b.e || b.limb || b.g || b.o || b.q || b.w || b.core) { fly.splice(i, 1); if (b.core) impact(b, f.d, 14); else nailHit(b, f.d); continue; } f.p.addScaledVector(f.d, s); if ((f.l += s) > 60) fly.splice(i, 1); } }
// ───── 전기톱: 0.07초마다 날의 폭만큼 광선 다섯 개로 긁는다. 맞은 자리만 깎이므로 겨눈 관절이 잘린다
function stepSaw(dt) {
  const on = !P.dead && (firing() || gun.want > 0); gun.want -= dt; gun.ft = (gun.ft || 0) + dt; gun.cut = Math.max(0, gun.cut - dt); gun.rev = Math.max(0, Math.min(1, (gun.rev || 0) + (on ? dt * 7 : -dt * 5)));
  gun.f = on ? 'sawr' + (Math.floor(gun.ft * 30) % 3) : 'sawi' + (Math.floor(gun.ft * 13) % 2); saw(P.dead ? 0 : gun.cut > 0 ? 3 : on ? 2 : 1); if (!on) { gun.ct = 0; return; }
  P.shake = Math.max(P.shake, gun.cut > 0 ? .5 : .2); if ((gun.ct += dt) < .07 || gun.rev < .6) return; gun.ct = 0; alarm(11); D0.set(0, 0, -1).applyEuler(cam.rotation); const hitE = new Set(); let flesh = 0;
  for (let i = -2; i <= 2; i++) { const d = V(i * .035 + rnd(.012), i * .055 + rnd(.015), -1).normalize().applyEuler(cam.rotation), b = trace(d, 1.95); if (!b.e && !b.limb && !b.g && !b.o && !b.q && !b.w && !b.core) continue; if (b.w && i % 2) continue; impact(b, d, 4.6, .12); if (b.w) { if (i === 0) sfx('grind', b.at, .7); } else flesh = 1; if (b.e) { hitE.add(b.e); spray(b.at, V().subVectors(P.eye, b.at).normalize(), 2, 3.4, .9, .02); if (Math.random() < .12) meat(b.at, V(-d.x * 2 + rnd(1), 2, -d.z * 2 + rnd(1)), 1, .6); } }
  for (const e of hitE) e.after(D0.clone().setY(0).normalize(), 1); if (flesh) { gun.cut = .14; P.gore = Math.min(1, P.gore + .022); sfx('chew', null, .55); P.vel.multiplyScalar(.8); }
}
// ───── 보급: 바닥의 탄약통, 그리고 떨어진 심장을 밟으면 체력이 찬다
const boxes = []; function box(x, z, n = 6, p, v) { const y = floorAt(x, z); const o = gib(n <= 6 ? 'boxS' : n <= 9 ? 'box' : 'boxL', p || V(x, y + .12, z), v || V(), { r: .07, wet: 0, snd: 'bone', keep: 1, burst: 0 }); o.b.fric = .9; o.b.bounce = .1; o.ammo = n; o.roll.setFromAxisAngle(YU, rnd(3)); o.av.set(0, 0, 0); { const m = o.g.children[0], u = m.material.uniforms; m.position.y = -.07; u.uBlood.value = .035; u.uDens.value = 84; u.uWob.value = .0012; u.uGrid.value = 1; } o.flat = 1; boxes.push(o); }
function med(k, x, z, p, v) { const o = gib('g' + k, p || V(x, floorAt(x, z) + .12, z), v || V(), { r: .07, s: k === 'mol' ? 1.4 : 1.2, wet: 0, snd: 'bone', keep: 1, burst: 0 }), c = o.g.children[0], u = c.material.uniforms; o.b.fric = .9; o.b.bounce = .1; o.med = k; o.roll.setFromAxisAngle(YU, rnd(3)); o.av.set(0, 0, 0); c.position.y = -.07; u.uBlood.value = k === 'ban' ? .06 : .03; u.uDens.value = 84; u.uWob.value = .0012; u.uGrid.value = 1; o.flat = 1; }
function pick() { if (P.dead) return; for (const g of [...gibs]) { const p = g.b.p[0], d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z), y = p.y - P.pos.y; if (g.med) { g.av.set(0, 0, 0); if (d < .8 && y < 1 && y > -.6 && P[g.med] < MED[g.med]) { P[g.med]++; sfx('medpick'); killGib(g); } } else if (g.ammo) { g.av.set(0, 0, 0); if (d < .8 && y < 1 && y > -.6 && (P.res < 64 || P.nail < 200)) { P.res = Math.min(64, P.res + g.ammo); P.nail = Math.min(200, P.nail + g.ammo * 4); sfx('pick'); killGib(g); } } else if (g.name === 'heart' && g.t > .7 && d < .5 && y < .5 && P.hp < 100) { P.hp = Math.min(100, P.hp + 15); sfx('eat'); popGib(g, YU); P.heal = .5; } else if (d < .32 && y < .3 && y > -.3 && P.vel.lengthSq() > 1) g.b.push(0, V(P.vel.x * .5, .6, P.vel.z * .5)); } }
// ───── 배치와 웨이브
const make = (k, ...a) => k === 'F' ? new Worm(...a) : new Demon(k, ...a);
let wave = 0, waveT = 0; const wavesOnDie = e => { e.onDie = q => { const p = q.pos.clone(); p.y += .7; if (Math.random() < .7 || P.res + P.mag < 10 && P.nail < 40) box(p.x, p.z, { B: 8, D: 14 }[q.k] || 5, p, V(rnd(1), 2.6, rnd(1))); if (q.k === 'B' && Math.random() < .3) med('mol', 0, 0, p.clone(), V(rnd(1.5), 3, rnd(1.5))); if (q.k === 'D' && Math.random() < .5) med('ban', 0, 0, p.clone(), V(rnd(1.5), 3, rnd(1.5))); }; return e; };
function newItems() { flow(LV.start[0], LV.start[2]); const d = Int16Array.from(dist); flowT = 0; return rollItems(LV, (x, z) => { const v = d[Math.floor(z) * WN + Math.floor(x)]; return v < 0 ? 999 : v; }, !boss.seen); }
function populate() {
  if (ck && !boss.seen) { flow(P.pos.x, P.pos.z); for (const b of ck.boxes) box(...b); for (const m of ck.meds) med(...m); for (const f of ck.foes) born(...retreat(...f, ck.at[0], ck.at[1])); return; }
  const it = newItems(); for (const b of it.boxes) box(...b); for (const m of it.meds) med(...m); if (boss.seen) return;
  for (const [k, x, z, y] of roll(LV, lvI)) born(k, x, z, y);
  LV.spawn.map(s => [Math.random(), s]).sort((a, b) => a[0] - b[0]).slice(0, Math.min(loops * 3, 9)).forEach(([, s]) => { if (Math.hypot(s[0] - P.pos.x, s[1] - P.pos.z) > 9) born(anyKind(LV), ...s, rnd(3)); });
}
const born = (k, x, z, y) => { wavesOnDie(make(k, x, z, y)).lair = [x, z, y]; };
// ───── 구역 이동: 모두 죽이면 바닥이 찢어지고, 피가 그쪽으로 흐른다. 뛰어내리면 다음 구역
const exit = { on: 0, t: 0, lid: 0, path: [], call: 0, fade: 0, go: 0 }; let loops = 0, kit = null; const HX = () => LV.core && core.st === 1; const boss = { st: 0, t: 0, seen: 0, e: null }; // st: 0 없음, 1 바닥 아래에서 부르는 중, 2 싸우는 중, 3 죽음
const exV = () => V(LV.exit.x + 1.5, LV.exit.y, LV.exit.z + 1.5);
function openExit() {
  if (exit.on) return; save(1); burstCore();
  exit.on = 1; exit.t = boss.st === 3 ? 2 : 0; exit.call = 3; setPlug(0); exit.path = route(P.pos.x, P.pos.z); setExit(1); const { x, z } = LV.exit, c = exV(); wipe(x - .6, z - .6, x + 3.6, z + 3.6);
  for (const b of bodies) if (inExit(b.p[0].x, b.p[0].z, .6)) b.wake(); sfx('maw', c, 2.5); P.shake = Math.min(1, P.shake + Math.max(.25, 1 - c.distanceTo(P.pos) / 26)); for (let i = 0; i < 5; i++) spray(V(c.x + rnd(1.2), c.y + .1, c.z + rnd(1.2)), YU, 16, 4.5, .8, .03);
}
const trail = (t, dt) => {
  if (exit.path.length && Math.floor(t * 26) !== Math.floor((t - dt) * 26) && t > .8) { const [x, z] = exit.path.shift(); if (!inExit(x, z)) for (let i = 0; i < 2; i++) { const p = V(x + rnd(.22), 0, z + rnd(.22)); p.y = floorAt(p.x, p.z); if (p.y < SOLID && liquidAt(p.x, p.z) < -90) decal(p, YU, rnd(.16, .34)); } }
};
const LS = [0, .1, .1, .32, .28, .28, .62, .57, .9, 1, .96, 1]; // 찢어지는 박자: 버티다 확 벌어진다
function stepExit(dt) {
  if (exit.go) { exit.go += dt; exit.fade = Math.min(1, exit.go / .55); if (exit.go > 1.15) nextLevel(); return; } exit.fade = Math.max(0, exit.fade - dt * 1.4); if (!exit.on) return; exit.t += dt;
  const k = LS[Math.min(LS.length - 1, Math.floor(exit.t * 9))]; if (k !== exit.lid) setLid(exit.lid = k);
  trail(exit.t, dt);
  if ((exit.call -= dt) < 0) { exit.call = 3.6; const c = exV(); sfx('mawcall', c, 3); if (c.distanceTo(P.pos) < 20) spray(V(c.x + rnd(.8), c.y - .5, c.z + rnd(.8)), YU, 7, 4.2, .5, .028); }
  if (inExit(P.pos.x, P.pos.z) && P.pos.y < LV.exit.y - 1.2) { exit.go = .001; if (!P.dead) sfx('fall'); }
  for (const e of [...enemies]) if (e.pos.y < LV.exit.y - 4) e.kill();
}
// 심장: 드러난 뒤 가까이서 오래 머물면(탄약이 없어도) 제풀에 터진다
let foes0 = 1; function stepHeart(dt) {
  if (!core.m) return; const n = enemies.filter(e => e.mode !== 'rag').length; foes0 = Math.max(foes0, n); stepCore(dt, n / foes0, P.eye);
  if (HX()) { trail(core.t, dt); if (Math.hypot(P.pos.x - core.at.x, P.pos.z - core.at.z) < 9 && !P.dead && (core.near += dt) > 22) openExit(); }
}
// 보스: 남은 적이 없으면 화로 바닥 아래에서 부르고, 방에 들어서면 뚜껑을 찢고 솟는다
function stepBoss(dt) {
  if (!LV.boss || !boss.st) return; boss.t += dt; const { x, z, y } = LV.exit, c = exV(), [x0, z0, x1, z1] = LV.boss.room, p = P.pos;
  if (boss.st === 1) {
    trail(boss.t, dt); if ((exit.call -= dt) < 0) { exit.call = 2.6; sfx('mawcall', c, 3); sfx('slamX', c, 1.2); boss.j = .5; if (c.distanceTo(p) < 18) P.shake = Math.max(P.shake, .3); } boss.j = Math.max(0, (boss.j || 0) - dt); const k = boss.j > 0 ? -.05 * Math.abs(Math.sin(Math.floor(boss.j * 14))) : 0; if (k !== exit.lid) setLid(exit.lid = k);
    if (!P.dead && p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && Math.hypot(p.x - c.x, p.z - c.z) < 9.5) startBoss();
  } else if (boss.st === 2) { const k = LS[Math.min(LS.length - 1, Math.floor(boss.t * 9))]; if (k !== exit.lid) setLid(exit.lid = k); }
}
function startBoss() {
  const c = exV(), { x, z } = LV.exit; Object.assign(boss, { st: 2, t: 0, seen: 1 }); ck = null; save(); exit.path = []; setExit(1); setPlug(1); wipe(x - .3, z - .3, x + 3.3, z + 3.3); for (const b of bodies) if (inExit(b.p[0].x, b.p[0].z, .6)) b.wake(); sfx('maw', c, 3); sfx('roarX', c, 3); P.shake = 1;
  if (inExit(P.pos.x, P.pos.z, .4)) { const d = V(P.pos.x - c.x, 0, P.pos.z - c.z); if (d.lengthSq() < .01) d.z = 1; const m = Math.max(Math.abs(d.x), Math.abs(d.z)); P.pos.x = c.x + d.x / m * 1.95; P.pos.z = c.z + d.z / m * 1.95; P.vel.copy(d.normalize().multiplyScalar(8)); }
  for (let i = 0; i < 6; i++) spray(V(c.x + rnd(1.3), c.y + .1, c.z + rnd(1.3)), YU, 18, 6, .8, .034); const jets = []; for (let j = z - 2; j < z + 5; j++) for (let i = x - 2; i < x + 5; i++) if ((i === x - 2 || i === x + 4 || j === z - 2 || j === z + 4) && (i + j) % 2 === 0) jets.push([i + .5, j + .5]);
  boss.e = new Boss(c.x, c.y, c.z, { jets,
    birth: (o, a) => { for (let d = 2.9; d < 5; d += .4) { const q = V(o.x + Math.sin(a) * d, 0, o.z + Math.cos(a) * d), f = floorAt(q.x, q.z); if (f < SOLID && Math.abs(f - o.y) < .5) { const e = wavesOnDie(new Demon('C', q.x, q.z, a)); e.mode = 'hunt'; e.cool = .7; return; } } },
    loot: (p, n) => { const k = ['ban', 'syr'][boss.gift = (boss.gift ?? -1) + 1]; if (k) med(k, 0, 0, V(p.x, Math.max(p.y, c.y + .5), p.z), V(P.pos.x - p.x, 0, P.pos.z - p.z).normalize().multiplyScalar(3).setY(3.4)); for (let i = 0; i < n; i++) box(p.x, p.z, 8, V(p.x, Math.max(p.y, c.y + .5), p.z), V(P.pos.x - p.x, 0, P.pos.z - p.z).normalize().multiplyScalar(rnd(2.5, 5)).add(V(rnd(2), 3.2, rnd(2)))); },
    onDead: () => { boss.st = 3; boss.e = null; openExit(); waveT = 0; } });
  boss.e.yaw = Math.atan2(P.pos.x - c.x, P.pos.z - c.z);
}
// ───── 체크포인트: 구역에 들어설 때, 구역을 비웠을 때, 보스가 솟을 때 브라우저에 남긴다. 새로고침하면 거기서 이어진다
const SAVE = 'dosaljang', CAP = { mag: 8, dbl: 2, res: 64, nail: 200, syr: 2, ban: 3, mol: 3 }, noSave = new URLSearchParams(location.search).has('test');
function save(cleared) { if (noSave) return; const last = lvI === LEVELS.length - 1, d = cleared ? { lv: (lvI + 1) % LEVELS.length, loops: loops + (last ? 1 : 0), boss: 0, kit: { mag: 8, dbl: 2, res: Math.max(20, P.res), nail: Math.max(60, P.nail), syr: P.syr, ban: P.ban, mol: P.mol } } : { lv: lvI, loops, boss: boss.seen, kit, ck }; try { localStorage.setItem(SAVE, JSON.stringify({ v: 1, ...d })); } catch { } }
function restore() {
  if (noSave) return false; let d; try { d = JSON.parse(localStorage.getItem(SAVE)); } catch { } if (d?.v !== 1 || !LEVELS[d.lv]) return false;
  kit = null; if (d.kit) { kit = {}; for (const k in CAP) { const n = Math.floor(d.kit[k]); if (Number.isFinite(n)) kit[k] = Math.max(0, Math.min(CAP[k], n)); } } loops = Math.max(0, Math.floor(d.loops) || 0); place(d.lv); boss.seen = d.boss && LV.boss ? 1 : 0; ck = boss.seen ? null : readCk(d.ck); reset(); exit.fade = 1; return true;
}
// 구역 안의 큰 방에 처음 들어설 때마다 남은 적과 아이템까지 함께 남긴다
let ck = null, seen = [], ckDue = 0;
function stepCk() {
  if (P.dead || exit.on || exit.go || boss.st > 1 || boss.seen || !started || P.vy || P.wet || inExit(P.pos.x, P.pos.z, .6)) return; const { x, z } = P.pos, i = LV.cp.findIndex(([a, b, c, d], i) => !seen.includes(i) && x > a && x < c && z > b && z < d); if (i < 0 && !ckDue) return; if (i >= 0) seen.push(i); ckDue = 0;
  const r = v => Math.round(v * 100) / 100, at = g => [r(g.b.p[0].x), r(g.b.p[0].z)]; kit = { mag: 8, dbl: 2, res: Math.max(20, P.res), nail: Math.max(60, P.nail), syr: P.syr, ban: P.ban, mol: P.mol };
  ck = { at: [r(x), r(z), r(P.yaw)], seen: [...seen], foes: enemies.filter(e => e.mode !== 'rag' && !e.boss && !(e.doom < 9)).map(e => [e.k, ...(e.lair || [e.pos.x, e.pos.z, e.yaw]).map(r)]), boxes: gibs.filter(g => g.ammo).map(g => [...at(g), g.ammo]), meds: gibs.filter(g => g.med).map(g => [g.med, ...at(g)]) }; save(); P.ck = 1; sfx('ckpt');
}
function readCk(c) { // 저장된 값이 망가졌거나 중간 저장이 없는 구역이면 처음부터 시작한다
  if (!LV.cp.length) return null;
  try { const n = (...a) => a.every(Number.isFinite), on = (x, z) => n(x, z) && x > 0 && z > 0 && x < WN && z < WN && floorAt(x, z) < SOLID; if (!on(c.at[0], c.at[1]) || !n(c.at[2])) return null;
    return { at: c.at.slice(0, 3), seen: c.seen.filter(i => LV.cp[i]), foes: c.foes.filter(f => /^[A-F]$/.test(f[0]) && on(f[1], f[2]) && n(f[3])).slice(0, 60), boxes: c.boxes.filter(b => on(b[0], b[1]) && n(b[2])).slice(0, 60), meds: c.meds.filter(m => /^(syr|ban|mol)$/.test(m[0]) && on(m[1], m[2])).slice(0, 60) }; } catch { return null; }
}
function place(i) { ck = null; lvI = i; LV = LEVELS[i]; boss.seen = 0; clearWorld(); if (LV.boss) prepBoss(); loadLevel(scene, LV); placeProps(LV); }
function newGame() { kit = null; loops = 0; place(0); reset(); exit.fade = 1; }
function nextLevel() { if (P.dead) return reset(); if (lvI === LEVELS.length - 1) loops++; go((lvI + 1) % LEVELS.length); }
function go(i) { // 체력과 탄약은 그대로 들고 간다. 죽으면 이 구역에 들어올 때 상태로 되돌아온다
  place(i); Object.assign(P, { hp: Math.max(60, P.hp), mag: 8, dbl: 2, res: Math.max(20, P.res), nail: Math.max(60, P.nail) }); kit = { mag: 8, dbl: 2, res: P.res, nail: P.nail, syr: P.syr, ban: P.ban, mol: P.mol }; save(); arrive(); exit.fade = 1;
}
function clearWorld() { resetNails(); resetFire(); gun.lit = 0; for (const e of [...enemies]) e.kill(); while (limbs.length) limbs.pop().kill(); shots.length = 0; boxes.length = 0; resetGore(); setExit(0); setLid(0); setPlug(0); Object.assign(boss, { st: 0, t: 0, e: null, gift: undefined }); Object.assign(exit, { on: 0, t: 0, lid: 0, path: [], go: 0 }); }
function arrive() { seen = ck ? [...ck.seen] : []; ckDue = 0; const [x, y, z, yaw] = boss.seen ? LV.boss.again : ck ? [ck.at[0], floorAt(ck.at[0], ck.at[1]), ck.at[1], ck.at[2]] : LV.start; Object.assign(P, { yaw, pitch: 0, vy: 0, sm: 0 }); P.pos.set(x, y, z); P.vel.set(0, 0, 0); placeCore(LV); foes0 = 1; P.acid = 0; wave = 0; waveT = 0; flowT = 0; populate(); }
function waves(dt) { const live = enemies.filter(e => e.mode !== 'rag'); if (!live.length && !exit.go) waveT += dt; if (!live.length && !exit.on && waveT > 1.6) { waveT = 0; if (LV.core && core.m) { if (!core.st) { core.st = 1; core.t = 0; ckDue = 1; sfx('mawcall', core.at, 3); sfx('rip', core.at, 2); exit.path = route(P.pos.x, P.pos.z); } } else if (!LV.boss) openExit(); else if (!boss.st) { boss.st = 1; boss.t = 0; ckDue = 1; exit.call = .2; exit.path = route(P.pos.x, P.pos.z); } } if (!live.length && exit.on && waveT > 40 && !P.dead) { wave++; waveT = 0; const far = LV.spawn.map(s => ({ s, d: Math.hypot(s[0] - P.pos.x, s[1] - P.pos.z) })).filter(o => o.d > 9 && !sees(V(o.s[0], floorAt(...o.s) + 1.2, o.s[1]), P.eye)).sort((a, b) => a.d - b.d + rnd(8)); const n = Math.min(far.length, 3 + wave, 8); for (let i = 0; i < n; i++) { const e = wavesOnDie(make(anyKind(LV), ...far[i].s, rnd(3))); e.k === 'F' ? e.wake() : e.mode = 'hunt'; } } const rag = enemies.filter(e => e.mode === 'rag').sort((a, b) => a.deadAt - b.deadAt); if (rag.length > 8) { const o = rag[0]; if (o.pos.distanceTo(P.pos) > 6 || rag.length > 11) { for (let i = guts.length - 1; i >= 0; i--) if (guts[i].pin && guts[i].b.p[0].distanceTo(o.R[0]) < .4) { guts[i].kill(); guts.splice(i, 1); } o.kill(); } } }
function reset() { clearWorld(); Object.assign(P, { hp: 100, mag: 8, res: 24, dbl: 2, nail: 80, syr: 1, ban: 1, mol: 1, regen: 0, heal: 0, beat: 0, dead: 0, hurtA: 0, gore: 0, roll: 0, shake: 0, h: 1.6 }, kit); if (boss.seen) { P.res = Math.max(40, P.res); P.nail = Math.max(140, P.nail); P.syr = Math.max(1, P.syr); P.ban = Math.max(1, P.ban); } gun.last = 'shot'; closeWheel(); gun.q = null; gun.f = 'idle'; gun.w = 'shot'; gun.next = null; gun.sw = gun.cut = 0; exit.fade = 0; save(); arrive(); }
// ───── 개발자 메뉴
initDev({
  jump(i, x, z, yaw) { if (P.dead) reset(); if (x === undefined || i !== lvI || exit.go) go(i); if (x === undefined) return; P.pos.set(x, floorAt(x, z), z); P.vel.set(0, 0, 0); Object.assign(P, { yaw, pitch: 0, vy: 0, sm: 0 }); flowT = 0; },
  boss() { if (P.dead) reset(); go(1); for (const e of [...enemies]) e.kill(); const [x, y, z, yaw] = LV.boss.again; P.pos.set(x, y, z); Object.assign(P, { yaw, vy: 0, sm: 0, res: Math.max(40, P.res), nail: Math.max(140, P.nail) }); boss.st = 1; boss.t = 0; boss.seen = 1; exit.call = .2; },
  act(k) { if (k === 'new') newGame(); else if (k === 'fill') { if (P.dead) reset(); Object.assign(P, { hp: 100, mag: 8, dbl: 2, res: 64, nail: 200, syr: 2, ban: 3, mol: 3 }); } else { for (const e of [...enemies]) if (e.mode !== 'rag') e.kill(); if (boss.e) { boss.st = 3; boss.e = null; } if (k === 'exit' && !exit.on) { if (LV.boss) boss.st = 3; openExit(); waveT = 0; } } },
  spawn(k) { const f = V(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); for (let d = 5; d > 1; d -= .5) { const p = P.pos.clone().addScaledVector(f, d), y = floorAt(p.x, p.z); if (y < SOLID && Math.abs(y - P.pos.y) < 1.5 && sees(P.eye, V(p.x, y + 1.2, p.z))) { wavesOnDie(make(k, p.x, p.z, P.yaw + Math.PI)).mode = 'hunt'; return; } } },
  onOpen() { for (const k in key) key[k] = 0; if (locked) document.exitPointerLock(); }, onClose() { startAudio(); started = 1; acc = 0; if (!touch) lock(); }
});
// ───── 탭: 꾹 누르면 시간이 느려지고 가진 것들이 둥글게 뜬다. 짧게 누르면 힐템과 무기를 오간다
const WHEEL = ['shot', 'saw', 'nail', 'dbl', 'mol', 'syr', 'ban'], wh = { on: 0, down: 0, sel: 0, x: 0, y: 0, t: 0 }, icons = {}; for (const k of WHEEL) for (const q of ['ic', 'sic']) { const i = icons[q + k] = new Image(); i.src = `assets/weapon/${q + k}.png`; }
const stock = k => k === 'shot' ? P.mag + P.res : k === 'dbl' ? P.dbl + P.res : k === 'saw' ? -1 : P[k];
function closeWheel(take) { const was = wh.on; wh.on = wh.down = 0; if (was && take && WHEEL[wh.sel] !== gun.w) swap(WHEEL[wh.sel]); }
function tapTab() { if (heals(gun.w)) return swap(gun.last || 'shot'); const k = P[gun.med] ? gun.med : P.syr ? 'syr' : P.ban ? 'ban' : gun.last; if (k) swap(k); }
function stepWheel() { if (P.dead || dev.open || exit.go) return closeWheel(); if (wh.down && !wh.on && performance.now() - wh.down > 190) { wh.on = 1; wh.t = performance.now(); wh.x = wh.y = 0; wh.sel = Math.max(0, WHEEL.indexOf(gun.next || gun.w)); key.fire = key.sp = 0; sfx('whopen'); } }
function aimWheel(dx, dy) { wh.x += dx; wh.y += dy; const l = Math.hypot(wh.x, wh.y); if (l > 60) { wh.x *= 60 / l; wh.y *= 60 / l; } if (l < 16) return; const n = WHEEL.length, i = (Math.round((Math.atan2(wh.y, wh.x) + Math.PI / 2) / (Math.PI * 2) * n) + n) % n; wh.mv = 1; if (i !== wh.sel) { wh.sel = i; sfx('whtick'); } }
function drawWheel() {
  const e = Math.min(1, (performance.now() - wh.t) / 110), k = .55 + .45 * Math.ceil(e * 3) / 3, rx = Math.min(SW * .34, 148) * k, ry = Math.min(SH * .33, 92) * k, bob = Math.floor(performance.now() / 110) % 4; hx.imageSmoothingEnabled = false;
  WHEEL.forEach((w, i) => { const a = i / WHEEL.length * Math.PI * 2 - Math.PI / 2, on = i === wh.sel, im = icons[(on ? 'ic' : 'sic') + w], n = stock(w), x = Math.round(SW / 2 + Math.cos(a) * rx), y = Math.round(SH / 2 + Math.sin(a) * ry) + (on ? [0, -1, -2, -1][bob] : 0); hx.globalAlpha = !n ? .22 : on ? 1 : .8; if (im.complete) hx.drawImage(im, x - (im.width >> 1), y - (im.height >> 1)); hx.globalAlpha = 1; if (on && n >= 0) glyph(n, x - String(n).length * 6 + 1, y + 27, 2, n ? RED : LOW); });
}
// ───── 입력
const key = { fire: 0, reload: 0 }; let started = 0, locked = 0, hadLock = 0, touch = 0; const map = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
addEventListener('keydown', e => { if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat && started && !P.dead) { wh.down = performance.now(); wh.ts = e.timeStamp; wh.mv = 0; } return; } if (map[e.code]) { key[map[e.code]] = 1; e.preventDefault(); } if (e.code === 'KeyM' && !e.repeat) toggleMusic(); if (e.code === 'KeyF' && !e.repeat && started) leg.want = .3; if (e.code === 'KeyR' && !e.repeat) { if (P.dead > 1) reset(); else key.reload = 1; } if (e.code === 'Space') { e.preventDefault(); if (e.repeat) return; startAudio(); const go = started && (locked || !hadLock || touch); if (!started || !locked && !touch) { started = 1; lock(); } if (go) { key.sp = 1; gun.want = .25; } } if (e.code === 'Digit1') swap('shot'); if (e.code === 'Digit2') swap('saw'); if (e.code === 'Digit3') swap('nail'); if (e.code === 'Digit4') swap('dbl'); if (e.code === 'Digit5') swap('syr'); if (e.code === 'Digit6') swap('ban'); if (e.code === 'Digit7' || e.code === 'KeyG') swap('mol'); if (e.code === 'KeyQ' && !e.repeat) cycle(1); });
addEventListener('wheel', e => { if (started && Math.abs(e.deltaY) > 3) cycle(Math.sign(e.deltaY)); }, { passive: true }); addEventListener('keyup', e => { if (e.code === 'Tab') { e.preventDefault(); if (wh.down && e.timeStamp - wh.ts < (wh.mv ? 200 : 380)) { closeWheel(); tapTab(); } else closeWheel(1); return; } if (map[e.code]) key[map[e.code]] = 0; if (e.code === 'Space') key.sp = 0; }); addEventListener('blur', () => { closeWheel(); for (const k in key) key[k] = 0; });
const lock = () => { try { const p = cv.requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.(() => { try { cv.requestPointerLock()?.catch?.(() => { }); } catch { } }); } catch { } };
addEventListener('mousedown', e => { touch = pad.ui = pad.away = 0; startAudio(); if (!started || !locked) { const first = !started; started = 1; lock(); if (first || hadLock) return; } if (e.button === 0) { if (wh.on) return closeWheel(1); key.fire = 1; gun.want = .25; } }); addEventListener('mouseup', () => key.fire = 0); addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === cv; if (locked) hadLock = 1; else key.fire = key.sp = 0; });
const look = (dx, dy) => { P.yaw -= dx; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - dy)); P.sx += dx * 60; P.sy += dy * 60; }; addEventListener('mousemove', e => { if (started && !P.dead && (locked || !hadLock) && Math.abs(e.movementX) < 300) wh.on ? aimWheel(e.movementX, e.movementY) : look(e.movementX * .0021, e.movementY * .0021); });
// 터치로는 미세 조준이 어려우니, 조준점이 적 위를 지날 때만 회전을 늦춘다. 조준을 대신 끌어당기지는 않는다
const sticky = () => { for (const e of enemies) { if (e.mode === 'rag') continue; const x = e.pos.x - P.eye.x, z = e.pos.z - P.eye.z, d = Math.hypot(x, z); if (d > 20 || d < .5) continue; let a = Math.atan2(-x, -z) - P.yaw; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a < Math.atan(.55 / d) + .015 && sees(P.eye, V(e.pos.x, e.pos.y + 1, e.pos.z))) return .55; } return 1; };
initTouch(cv, key, {
  start() { touch = 1; started = 1; startAudio(); }, live: () => started && !P.dead, over: () => P.dead > 1, again: () => reset(), dev: () => dispatchEvent(new KeyboardEvent('keydown', { code: 'Backquote' })),
  look(dx, dy) { if (P.dead || wh.on) return; const k = sticky(), f = 1 + Math.min(.6, Math.hypot(dx, dy) / 60); look(dx * .0056 * k * f, dy * .0044 * k * f); },
  fire() { if (P.dead) return; key.fire = 1; gun.want = .25; }, kick() { leg.want = .3; }, load() { key.reload = 1; }, heal() { if (!P.dead) tapTab(); },
  armDown() { if (!P.dead) { wh.down = performance.now(); wh.mv = 0; } }, armMove(dx, dy) { if (wh.on) aimWheel(dx, dy); }, armUp(ok) { if (wh.on) closeWheel(ok); else { const d = wh.down; closeWheel(); if (d && ok) cycle(1); } }
});
function stepPlayer(dt) {
  if (P.dead) { P.dead += dt; P.h = Math.max(.22, P.h - dt * P.dead * 5); P.roll += (.6 - P.roll) * Math.min(1, dt * 3); P.vel.multiplyScalar(Math.exp(-dt * 4)); }
  else { const ix = (key.r || 0) - (key.l || 0) + (key.tx || 0), iz = (key.f || 0) - (key.b || 0) - (key.ty || 0), l = Math.max(1, Math.hypot(ix, iz)), sp = (key.run ? 6.6 : 4.5) * (P.wet ? .72 : 1) * (gun.w === 'ban' && gun.q ? .45 : 1), s = Math.sin(P.yaw), c = Math.cos(P.yaw), wx = (ix * c - iz * s) / l * sp, wz = (-ix * s - iz * c) / l * sp, k = 1 - Math.exp(-dt * (ix || iz ? 11 : 9)); P.vel.x += (wx - P.vel.x) * k; P.vel.z += (wz - P.vel.z) * k; P.roll *= Math.exp(-dt * 7); }
  walk(P.pos, P.vel.x * dt, P.vel.z * dt, .28, P.pos.y); for (const e of enemies) if (e.mode !== 'rag') { const x = P.pos.x - e.pos.x, z = P.pos.z - e.pos.z, d = Math.hypot(x, z), r = .3 + e.D.r; if (d < r && d > .01) walk(P.pos, x / d * (r - d), z / d * (r - d), .28, P.pos.y); }
  const f = support(P.pos.x, P.pos.z, .2), oy = P.pos.y; { const l = liquidAt(P.pos.x, P.pos.z), w = l > -90 && P.pos.y < l - .05; if (w && !P.wet) { sfx('plop', null, Math.min(1.6, .5 + (P.vy || 0) * .12)); spray(V(P.pos.x, l + .05, P.pos.z), YU, P.vy > 3 ? 44 : 9, P.vy > 3 ? 4.6 : 2.2, .7, .024, caustic); } P.wet = w; if (w && caustic && !P.dead) { if ((P.acid -= dt) < 0) { P.acid = .6; P.hurt(4); sfx('hiss', null, .5); spray(V(P.pos.x, l + .05, P.pos.z), YU, 6, 1.8, .6, .02, 1); } } else P.acid = Math.min(P.acid || 0, .25); } if (f > -50) { if (P.pos.y > f) { P.vy = (P.vy || 0) + 18 * dt; P.pos.y = Math.max(f, P.pos.y - P.vy * dt); if (P.pos.y === f) { if (P.vy > 4) { P.land = Math.min(1, P.vy / 8); sfx('step', null, 1); } P.vy = 0; } } else { P.pos.y = f; P.vy = 0; } } P.sm = (P.sm || 0) + (oy - P.pos.y > .2 && P.vy ? 0 : oy - P.pos.y); P.sm *= Math.exp(-dt * 12); P.land = (P.land || 0) * Math.exp(-dt * 8);
  const v = Math.hypot(P.vel.x, P.vel.z), ob = P.bob; P.bob += v * dt * 1.55; if (Math.floor(P.bob / Math.PI) !== Math.floor(ob / Math.PI) && v > 1) { sfx(P.wet ? 'wade' : 'step', null, .5); if (P.wet) spray(V(P.pos.x, liquidAt(P.pos.x, P.pos.z) + .03, P.pos.z), YU, 4, 1.5, .6, .018, caustic); } const amp = Math.min(1, v / 4.5); P.amp = (P.amp || 0) + (amp - (P.amp || 0)) * Math.min(1, dt * 9);
  if (P.regen > 0 && !P.dead) { const h = Math.min(P.regen, dt * 60); P.regen = P.hp >= 100 ? 0 : P.regen - h; P.hp = Math.min(100, P.hp + h); } P.heal *= Math.exp(-dt * 2.4); if (P.beat > 0) { const b = P.beat; P.beat -= dt; if (Math.floor(b / .43) !== Math.floor(P.beat / .43)) { sfx('beat', null, 1.6); P.heal = Math.max(P.heal, .3); } }
  P.kick *= Math.exp(-dt * 9); P.shake *= Math.exp(-dt * 6); P.hurtA *= Math.exp(-dt * 2.6); P.gore = Math.max(0, P.gore - dt * .022); P.sx *= Math.exp(-dt * 11); P.sy *= Math.exp(-dt * 11); P.eye.set(P.pos.x, P.pos.y + P.h + P.sm + Math.sin(P.bob * 2) * .035 * P.amp - P.land * .22, P.pos.z);
  cam.position.copy(P.eye); const sh = P.shake * P.shake * .05; cam.rotation.set(P.pitch + P.kick * .055 + rnd(sh), P.yaw + rnd(sh), P.roll - (P.vel.x * Math.cos(P.yaw) - P.vel.z * Math.sin(P.yaw)) * .003); Object.assign(listener, { x: P.eye.x, y: P.eye.y, z: P.eye.z, yaw: P.yaw });
}
const shotM = []; function stepShots(dt) { for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t += dt; if (s.eye) { const w = V().subVectors(P.eye, s.p).normalize().multiplyScalar(4.8); if (s.t < 4.5) s.v.lerp(w, 1 - Math.exp(-dt * 1.7)); } else s.v.y -= 5.2 * dt; const l = s.v.length(), d = V().copy(s.v).divideScalar(l), h = ray(s.p, d, l * dt + .08); const near = s.p.distanceTo(V(P.eye.x, P.eye.y - .3, P.eye.z)) < .55; if (near && !P.dead) P.hurt(s.eye ? 14 : 11); if (near || h || s.t > 5) { sfx('splat', s.p); spray(s.p, YU, 16, 2.6, 1.2, .022, s.eye ? 0 : 1); shots.splice(i, 1); continue; } s.p.addScaledVector(s.v, dt); if (Math.random() < .5) drop(s.p, V(rnd(.4), rnd(.4), rnd(.4)), s.eye ? .015 : .025, s.eye ? 0 : 1); } while (shotM.length < shots.length) { const m = new T.Mesh(I.meat1, clayMat({ wob: .02 })); m.scale.setScalar(2); const c = m.material.uniforms; c.uKey.value.set(0, 1, 0); scene.add(m); shotM.push(m); } shotM.forEach((m, i) => { m.visible = !!shots[i]; if (shots[i]) { m.position.copy(shots[i].p); const ey = shots[i].eye; m.geometry = ey ? I.eye : I.meat1; m.scale.setScalar(ey ? 5.5 : 2); if (ey) m.lookAt(P.eye); else m.rotation.set(shots[i].t * 9, shots[i].t * 7, 0); if (shots[i].hot) { m.scale.setScalar(3.2); m.material.uniforms.uAmb.value.set(5, 1.7, .3); if (Math.random() < .4) drop(shots[i].p, V(rnd(1), rnd(1), rnd(1)), .02, 2); } else ey ? m.material.uniforms.uAmb.value.set(1.2, 1, .9) : m.material.uniforms.uAmb.value.set(1.3, 1.9, .4); m.material.uniforms.uSeed.value = Math.floor(shots[i].t * 14); } }); }
// ───── 화면 숫자: 5x7 픽셀 글꼴
const FONT = { 0: '0111011011110111101111011110110111000000', 1: '0011001110001100011000110001100111100000', 2: '1111000011000110111011000110001111100000', 3: '1111000011000110111000011000111111000000', 4: '1001110011100111111100011000110001100000', 5: '1111111000111100001100011100110111000000', 6: '0111011000111101101111011110110111000000', 7: '1111100011001100011001100011000110000000', 8: '0111011011110110111011011110110111000000', 9: '0111011011110110111100011000110111000000', R: '1111011011110111111011100110111101100000' };
function glyph(s, x, y, k, col, al = 1) { hx.globalAlpha = al; for (const c of String(s)) { const g = FONT[c]; for (let i = 0; i < 35; i++) if (g[i] === '1') { hx.fillStyle = col[Math.min(col.length - 1, (i / 5 | 0) >> 1)]; hx.fillRect(x + i % 5 * k, y + (i / 5 | 0) * k, k, k); } x += 6 * k; } hx.globalAlpha = 1; }
const RED = ['#ffe79a', '#f7a02e', '#e03a22', '#b81d16'], LOW = ['#e03a22', '#e03a22', '#b81d16', '#8a1110'], DIM2 = ['#b81d16', '#8a1110', '#8a1110', '#5e0b0d']; function drawHud() { const lit = P.ck > 0 && Math.ceil(P.ck * 9) % 3 > 0, k = [lit, P.hp, P.mag, P.res, P.dead > 1, SW, SH, gun.w, P.nail, P.dbl, P.syr, P.ban, P.mol, padKey(), wh.on && Math.floor(performance.now() / 36), wh.sel].join(); if (k === hudKey) return; hudKey = k; hx.clearRect(0, 0, SW, SH); if (P.dead) { if (P.dead > 1) pad.ui ? art(hx, 'load', SW >> 1, SH >> 1, 3, LOW) : glyph('R', (SW >> 1) - 10, (SH >> 1) - 14, 4, LOW); return; } if (pad.away) return art(hx, 'play', SW >> 1, SH >> 1, 3, RED); const y = SH - 32 - (pad.ui ? Math.round(pad.ins.b / PX * .4) : 0), m = 14 + (pad.ui ? Math.round(pad.ins.r / PX) : 0); glyph(Math.ceil(P.hp), 14 + (pad.ui ? Math.round(pad.ins.l / PX) : 0), y, 3, lit ? ['#ffe79a', '#ffe79a', '#ffe79a', '#f7a02e'] : P.hp <= 30 ? LOW : RED); if (wh.on) return drawWheel(); if (pad.ui) drawPad(hx, PX, { arm: ORD.includes(gun.w) ? gun.w : gun.last || 'shot', heal: heals(gun.w) ? gun.w : P[gun.med] ? gun.med : P.syr ? 'syr' : P.ban ? 'ban' : null, load: gun.w === 'shot' && P.mag < 8 && P.res > 0 || gun.w === 'dbl' && P.dbl < 2 && P.res > 0 }, icons, RED, RED); hx.fillStyle = '#ffe79a'; hx.fillRect(SW >> 1, SH >> 1, 1, 1); if (gun.w === 'saw') return; if (MED[gun.w]) { glyph(P[gun.w], SW - m - 15, y, 3, P[gun.w] ? RED : LOW); return; } if (gun.w === 'nail') { glyph(P.nail, SW - m - String(P.nail).length * 18 + 3, y, 3, P.nail > 10 ? RED : LOW); return; } const mg = gun.w === 'dbl' ? P.dbl : P.mag, r = String(P.res), w = String(mg).length * 18, w2 = r.length * 12 - 2; glyph(mg, SW - m - w2 - w - 4, y, 3, mg ? RED : LOW); glyph(r, SW - m - w2, y + 7, 2, DIM2); hx.fillStyle = '#ffe79a'; hx.fillRect(SW >> 1, SH >> 1, 1, 1); }
// ───── 루프
let fT = 0, fl = 1, acc = 0, prev = 0, flowT = 0, frame = 0; const L4 = G.uLP.value, C4 = G.uLC.value;
function sim(dt) { muzzle *= Math.exp(-dt * 24); G.uTime.value += dt; if ((flowT -= dt) < 0) { flowT = .22; flow(P.pos.x, P.pos.z); } stepPlayer(dt); stepKick(dt); stepGun(dt); if (dev.ammo) { P.res = 64; P.nail = 200; } for (const e of [...enemies]) if (!dev.freeze || e.mode === 'rag') e.update(dt, P, !started); stepPins(dt); stepAll(dt); for (const l of limbs) l.update(); stepHang(); stepShots(dt); stepFly(dt); stepFire(dt, P); pick(); stepGore(dt); waves(dt); stepCk(); if (P.ck > 0) P.ck -= dt; stepBoss(dt); stepHeart(dt); stepExit(dt); }
function* clayRoots() { for (const e of enemies) if (!e.boss) yield e.root; for (const l of limbs) yield l.g; for (const g of gibs) yield g.g; }
function draw(dt) {
  fT += dt; if (fT > 1 / 12) { fT = 0; frame++; fl = Math.random() < .18 ? rnd(.15, .6) : rnd(.85, 1.08); G.uFlick.value = fl; postMat.uniforms.uFrame.value = frame % 97; flickProps(fl); hud.style.opacity = Math.random() < .06 ? .72 : .95; }
  const fw = V(0, 0, -1).applyEuler(cam.rotation); L4[0].set(P.eye.x + fw.x * .7, P.eye.y - .1, P.eye.z + fw.z * .7, 15); C4[0].set(2.1, 1.35, .65).multiplyScalar(muzzle > .04 ? muzzle : 0); L4[1].set(P.eye.x, P.eye.y, P.eye.z, 6.5); C4[1].set(.24, .19, .16); for (const i of [2, 3]) { const s = shots[i - 2]; if (s) { L4[i].set(s.p.x, s.p.y, s.p.z, 4); s.hot ? C4[i].set(1.3, .5, .1) : s.eye ? C4[i].set(.8, .16, .08) : C4[i].set(.5, .85, .12); } else if (i === 3 && (exit.on || boss.st === 2)) { const e = LV.exit; L4[3].set(e.x + 1.5, e.y + .2, e.z + 1.5, boss.st === 2 ? 12 : 9); C4[3].set(.95, .13, .07).multiplyScalar((boss.st === 2 ? .42 : 1) * exit.lid * (.75 + .25 * Math.sin((exit.t + boss.t) * 2.4))); } else C4[i].set(0, 0, 0); }
  fireLights(P, L4[4], L4[5], C4[4], C4[5]); if (gun.lit && muzzle < .05) { L4[0].w = 7; C4[0].set(.62, .4, .2).multiplyScalar(.85 + fl * .15); }
  const u = gunMat.uniforms, am = V(), t = tex[gun.f] || tex.idle; light(P.eye, am); const m = Math.max(am.x, am.y, am.z); am.multiplyScalar(Math.min(1.15, .5 + m * .62) / m).lerp(V(1, 1, 1).multiplyScalar(Math.min(1.1, .5 + m * .6)), .55); if (muzzle > .15) am.addScalar(muzzle * .8); u.uLit.value.copy(am); u.uMap.value = t; u.uFull.value = /fire|mo[2-4]|moh|mot0/.test(gun.f) ? 1 : 0; u.uGore.value = P.gore; const sc = SW < 300 ? SW / 300 : 1; u.uSize.value.set(340 * sc, 210 * sc);
  const b = P.bob, bt = Math.floor(performance.now() / 45); if (bt !== draw.bt) { draw.bt = bt; draw.ox = Math.cos(b) * 13 * P.amp - Math.max(-22, Math.min(22, P.sx * 1.1)); draw.oy = -9 - Math.abs(Math.sin(b)) * 8 * P.amp + Math.max(-12, Math.min(8, P.sy * .8)) - P.land * 14 - P.kick * 5 + Math.sin(performance.now() / 700) * 1.2 - (P.dead ? P.dead * 160 : 0); if (gun.w === 'saw') { const j = gun.cut > 0 ? 3.2 : gun.rev > .3 ? 1.7 : .7; draw.ox += rnd(j) - 22 - (gun.rev || 0) * 6; draw.oy += rnd(j) + (gun.rev || 0) * 10; } } const swy = gun.sw > 0 ? (gun.sw > .15 ? (.3 - gun.sw) / .15 : gun.sw / .15) * -210 : 0; u.uOff.value.set((draw.ox || 0) + 12 + Math.round(gun.jx), Math.min(0, (draw.oy || 0) + swy + Math.round(gun.jy))); const kf = leg.i; if (kf >= 0) { u.uOff.value.x += [10, 26, 34, 22, 8][kf]; u.uOff.value.y -= [30, 62, 78, 52, 22][kf]; }
  postMat.uniforms.uHurt.value = P.hurtA + (P.hp < 30 && !P.dead ? .12 + .06 * Math.sin(performance.now() / 260) : 0); postMat.uniforms.uFade.value = Math.max(exit.fade, wh.on ? .42 : 0); postMat.uniforms.uHeal.value = Math.min(.8, P.heal); postMat.uniforms.uDead.value = Math.min(1, P.dead * .8);
  drawNails(); R.setRenderTarget(rt); R.setClearColor(0x050303); R.clear(); lodWorld(P.eye); cam.updateMatrixWorld(); scene.updateMatrixWorld(); batch(cam, clayRoots(), !window.noBatch); R.render(scene, cam); draw.tri = R.info.render.triangles; draw.calls = R.info.render.calls; R.setRenderTarget(rg); R.setClearColor(0, 0); R.clear(); if (t && !window.noGun && !wh.on && (!P.dead || P.dead < 1.3)) { R.render(gunS, one); if (kf >= 0) { u.uMap.value = tex[KICK[kf][0]]; u.uFull.value = 0; u.uOff.value.set(Math.round(leg.x) - 6, Math.min(0, -4 + Math.round(leg.y))); R.render(gunS, one); } } R.setRenderTarget(null); R.clear(); R.render(post, one); clearRanges(); drawHud();
}
// 음악에 알려줄 싸움의 세기: 나를 쫓는 적이 많고 가까울수록, 도살자가 끼면 더 거세진다
let mT = 0; function mood(paused) {
  let h = 0; for (const e of enemies) if (!e.boss && e.mode !== 'rag' && e.mode !== 'sleep') { const d = e.pos.distanceTo(P.pos); if (d < 24) h += (e.k === 'D' ? 2 : 1) * (d < 14 ? 1 : .6); }
  music({ lv: lvI, heat: h >= 3.5 ? 3 : h >= 1.6 ? 2 : h > 0 ? 1 : 0, boss: boss.st === 1 ? 1 : boss.st === 2 && boss.e?.dying === undefined ? boss.e.open > .4 ? 3 : 2 : 0, dead: P.dead ? 1 : 0, paused: paused ? 1 : 0 });
}
function loop(now) { requestAnimationFrame(loop); let dt = Math.min(.1, (now - prev) / 1000 || 0); prev = now; const paused = dev.open || pad.away || hadLock && !locked && !touch && !P.dead; if (paused || document.hidden) saw(0); stepWheel(); if ((mT -= dt) < 0 || paused) { mT = .15; mood(paused || wh.on); } if (!paused) { if (stop > 0) { stop -= dt; } else { acc += wh.on ? dt * .14 : dt; let n = 0; while (acc >= 1 / 60 && n++ < 4) { sim(1 / 60); acc -= 1 / 60; } if (n > 4) acc = 0; } } draw(dt); }
initNails(scene); if (!restore()) populate(); await loading; window.__g = { pad, wh, key, ck: () => ck, leg, core, cells, bottles, shatter, ignite, throwMol, wh, stepWheel, med, mood, musicState, boss, startBoss, dev, lod: () => lodWorld(P.eye), bones: () => scene.children.filter(o => o.isGroup && o.userData.tris).map(o => [o.visible, o.userData, o.children.length]), go, exit, openExit, LEVELS, lv: () => lvI, flow, dist, floorAt, liquidAt, decal, fly, stuck, pins, pin, P, enemies, gibs, limbs, guts, shoot, sim, draw, key, roll, costOf, newItems, gib, killGib, gun, Demon, Worm, make, shots, trace, swap, stepGun, start: () => { started = 1; }, G, scene, cam, R, reset, box, waves, shots };
if (!new URLSearchParams(location.search).has('test')) requestAnimationFrame(loop); window.ready = 1;
