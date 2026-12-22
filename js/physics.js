// 위치 기반(PBD) 물리: 장기, 살점, 절단된 팔다리, 창자, 래그돌이 모두 같은 입자 시스템을 쓴다.
import * as T from 'three';
import { collide } from './world.js';
export const bodies = new Set();
const n = new T.Vector3(), d = new T.Vector3();
export class Body {
  constructor(pts, r, { bounce = .25, fric = .35, drag = .996, onHit = null } = {}) {
    this.p = pts.map(v => v.clone()); this.q = pts.map(v => v.clone()); this.r = pts.map((_, i) => Array.isArray(r) ? r[i] : r); this.w = pts.map(() => 1); this.off = pts.map(() => 0);
    this.s = []; this.bounce = bounce; this.fric = fric; this.drag = drag; this.onHit = onHit; this.still = 0; this.sleep = false; this.touch = 0; this.n = new T.Vector3(0, 1, 0); bodies.add(this);
  }
  link(a, b, l = this.p[a].distanceTo(this.p[b]), mode = 0, k = 1) { this.s.push([a, b, l, mode, k]); return this; } // mode 1: 최소 거리만, 2: 최대 거리만
  push(i, v) { this.q[i].sub(d.copy(v).multiplyScalar(1 / 60)); this.wake(); }
  pushAll(v) { for (let i = 0; i < this.p.length; i++) this.push(i, v); }
  wake() { this.sleep = false; this.still = 0; }
  remove() { bodies.delete(this); }
  step(dt) {
    if (this.sleep) return; const g = 15 * dt * dt; let mv = 0; this.touch = 0;
    for (let i = 0; i < this.p.length; i++) { if (!this.w[i] || this.off[i]) continue; const p = this.p[i], q = this.q[i]; d.subVectors(p, q).multiplyScalar(this.drag); const l = d.length(); if (l > .4) d.multiplyScalar(.4 / l); q.copy(p); p.add(d); p.y -= g; }
    for (let it = 0; it < (this.s.length ? 6 : 1); it++) {
      for (const [a, b, l, m, k] of this.s) { if (this.off[a] || this.off[b]) continue; d.subVectors(this.p[b], this.p[a]); const c = d.length() || 1e-5; if (m === 1 && c > l || m === 2 && c < l) continue; const wa = this.w[a], wb = this.w[b], w = wa + wb; if (!w) continue; d.multiplyScalar((c - l) / c / w * k); this.p[a].addScaledVector(d, wa); this.p[b].addScaledVector(d, -wb); }
      if (it % 2 === 0 || !this.s.length) for (let i = 0; i < this.p.length; i++) {
        if (!this.w[i] || this.off[i]) continue; const p = this.p[i], q = this.q[i]; const ox = p.x - q.x, oy = p.y - q.y, oz = p.z - q.z;
        if (collide(p, this.r[i], n)) { this.touch = 1; this.n.copy(n); const vn = ox * n.x + oy * n.y + oz * n.z, f = 1 - this.fric * (this.s.length ? .5 : .12), e = this.s.length ? 0 : this.bounce; if (vn < 0) { if (vn < -.045 && this.onHit) this.onHit(p, n, -vn * 60); q.set(p.x - ((ox - vn * n.x) * f - vn * e * n.x), p.y - ((oy - vn * n.y) * f - vn * e * n.y), p.z - ((oz - vn * n.z) * f - vn * e * n.z)); } }
      }
    }
    for (let i = 0; i < this.p.length; i++) if (!this.off[i]) mv = Math.max(mv, this.p[i].distanceToSquared(this.q[i]));
    if (mv < 6e-6 && (this.touch || this.pinned)) { if (++this.still > 40) this.sleep = true; } else this.still = 0;
  }
}
export const stepAll = dt => { for (const b of bodies) b.step(dt); };
