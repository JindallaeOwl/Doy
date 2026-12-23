// 몰아 그리기: 적, 잘린 팔다리, 살점은 부위마다 메시가 따로라 시체가 쌓이면 그리는 횟수가 수백 번이 된다.
// 같은 모양끼리 묶어 한 번에 그리고, 부위마다 다른 값(행렬, 빛, 총구멍, 그을음)은 텍스처 한 줄에 담아 셰이더가 읽는다.
import * as T from 'three';
import { batchMat } from './shaders.js';
const W = 17, sets = new Map(), fr = new T.Frustum(), pm = new T.Matrix4(), sp = new T.Sphere(); let H = 512, data, tex, scene, n = 0;
const alloc = h => { const old = data; H = h; data = new Float32Array(W * H * 4); if (old) data.set(old); tex?.dispose(); tex = new T.DataTexture(data, W, H, T.RGBAFormat, T.FloatType); tex.minFilter = tex.magFilter = T.NearestFilter; batchMat.uniforms.uData.value = tex; };
export function initBatch(s) { scene = s; alloc(H); }
function setOf(geo) {
  let s = sets.get(geo); if (s) return s; const g = new T.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); if (geo.index) g.setIndex(geo.index); if (!geo.boundingSphere) geo.computeBoundingSphere();
  s = { g, n: 0, cap: 0, id: null, m: new T.Mesh(g, batchMat) }; s.m.frustumCulled = false; s.m.matrixAutoUpdate = false; s.m.visible = false; grow(s, 16); scene.add(s.m); sets.set(geo, s); return s;
}
function grow(s, cap) { const o = s.id; s.cap = cap; s.id = new T.InstancedBufferAttribute(new Float32Array(cap), 1); s.id.setUsage(T.DynamicDrawUsage); if (o) { s.id.array.set(o.array); s.g.dispose(); } s.g.setAttribute('aId', s.id); }
function put(o) {
  const u = o.material.uniforms; if (!u?.uHole || o.userData.own) return; o.layers.set(1); // 1번 층은 카메라가 그리지 않는다
  const s = setOf(o.geometry), e = o.matrixWorld.elements; sp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); sp.radius += .06; if (!fr.intersectsSphere(sp)) return;
  if (n >= H) alloc(H * 2); if (s.n >= s.cap) grow(s, s.cap * 2); let i = n * W * 4; const d = data, a = u.uAmb.value, k = u.uKey.value, h = u.uHole.value, c = u.uNH.value;
  for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) d[i++] = e[q * 4 + r];
  d[i++] = a.x; d[i++] = a.y; d[i++] = a.z; d[i++] = u.uSeed.value; d[i++] = k.x; d[i++] = k.y; d[i++] = k.z; d[i++] = u.uWob.value; d[i++] = u.uGrid.value; d[i++] = u.uDens.value; d[i++] = u.uBlood.value; d[i++] = u.uBurn.value; d[i] = c; d[i + 1] = u.uLive.value; i += 4;
  for (let q = 0; q < c; q++) { const v = h[q]; d[i++] = v.x; d[i++] = v.y; d[i++] = v.z; d[i++] = v.w; }
  s.id.array[s.n++] = n++;
}
export function batch(cam, roots, on = true) { // 그리기 직전에 한 번. scene의 행렬은 이미 갱신돼 있어야 한다
  if (on) cam.layers.disable(1); else cam.layers.enable(1); n = 0; for (const s of sets.values()) s.n = 0;
  if (on) { fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const r of roots) r.traverseVisible(o => { if (o.isMesh) put(o); }); }
  for (const s of sets.values()) { s.m.visible = s.n > 0; s.g.instanceCount = s.n; if (s.n) s.id.needsUpdate = true; } if (n) tex.needsUpdate = true;
}
