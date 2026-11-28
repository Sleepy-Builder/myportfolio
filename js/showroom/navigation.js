/**
 * Showroom — first-person navigation
 * Guided tour stops, drag-to-look, click-the-floor-to-walk, WASD walking,
 * collision against walls/furniture, and hover/click picking of exhibits.
 */
import * as THREE from 'three';
import { ROOM } from './room.js';

const EYE = ROOM.eye;
const MARGIN = 0.55;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Navigator {
  constructor({ camera, canvas, scene, stops, clickables, walkable, colliders, reducedMotion, on }) {
    this.camera = camera;
    this.canvas = canvas;
    this.scene = scene;
    this.stops = stops;
    this.colliders = colliders;
    this.on = on;
    this.reducedMotion = reducedMotion;
    this.clickSet = new Set(clickables);
    this.walkSet = new Set(walkable);
    this.current = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.tween = null;
    this.keys = new Set();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pendingHover = null;

    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.2, 40),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false })
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.visible = false;
    this.marker.renderOrder = 5;
    scene.add(this.marker);

    this.bindEvents();
  }

  /* ---------------- geometry helpers ---------------- */

  blocked(x, z) {
    if (Math.abs(x) > ROOM.halfW - MARGIN) return true;
    if (z > ROOM.zFront - MARGIN || z < ROOM.zBack + MARGIN) return true;
    return this.colliders.some((c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ);
  }

  /** Camera pose that frames a stop's subject for the current viewport. */
  viewFor(stop, minD = 3.0) {
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * this.camera.aspect);
    // On phones (portrait), frame the main subject only instead of its surroundings
    const narrow = this.camera.aspect < 0.8;
    const fitW = narrow && stop.fit.narrowW ? stop.fit.narrowW : stop.fit.w;
    const target = narrow && stop.narrowTarget ? stop.narrowTarget : stop.target;
    let d = Math.max(
      (stop.fit.h / 2 * 1.15) / Math.tan(vfov / 2),
      (fitW / 2 * 1.08) / Math.tan(hfov / 2),
      minD
    );
    // Back up only as far as the room allows
    const n = stop.normal;
    while (d > Math.min(2.2, minD)) {
      const p = target.clone().addScaledVector(n, d);
      if (!this.blocked(p.x, p.z)) break;
      d -= 0.2;
    }
    const pos = target.clone().addScaledVector(n, d);
    pos.y = EYE;
    return { pos, ...this.anglesTo(pos, target) };
  }

  anglesTo(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  /** Route around the entrance partition instead of through it. */
  route(from, to) {
    const P = ROOM.partition;
    const pts = [from.clone()];
    const crosses = (from.z - P.z) * (to.z - P.z) < 0;
    if (crosses) {
      const t = (P.z - from.z) / (to.z - from.z);
      const x = from.x + (to.x - from.x) * t;
      if (Math.abs(x - P.x) < P.w / 2 + 0.6) {
        const side = (from.x + to.x) / 2 >= P.x ? 1 : -1;
        pts.push(new THREE.Vector3(P.x + side * (P.w / 2 + 1.1), EYE, P.z));
      }
    }
    pts.push(to.clone());
    return pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : new THREE.LineCurve3(pts[0], pts[1]);
  }

  /* ---------------- movement ---------------- */

  moveTo(pos, yaw, pitch, onDone) {
    this.on.move?.();
    const curve = this.route(this.camera.position, pos);
    const len = curve.getLength();
    const duration = this.reducedMotion ? 0.001 : THREE.MathUtils.clamp(0.45 + len * 0.05, 0.55, 1.7);
    this.tween = {
      curve, t: 0, duration,
      yaw0: this.yaw, pitch0: this.pitch,
      dYaw: wrapAngle(yaw - this.yaw), pitch1: pitch,
      onDone
    };
  }

  goTo(index, onDone) {
    const i = (index + this.stops.length) % this.stops.length;
    const stop = this.stops[i];
    const v = this.viewFor(stop);
    this.current = i;
    this.on.stop?.(i, stop);
    this.moveTo(v.pos, v.yaw, v.pitch, onDone);
  }

  /** Step up close to a wall screen so a live website on it is comfortable to use. */
  focus(index, live, onDone) {
    const stop = this.stops[index];
    // Frame the screen with room for the header above and the tour bar below
    const v = this.viewFor({ target: live.center, normal: stop.normal, fit: { w: live.w * 1.16, h: live.h * 1.62 } }, 1.2);
    v.pitch += 0.035;
    this.moveTo(v.pos, v.yaw, v.pitch, onDone);
  }

  next() { this.goTo(this.current + 1); }
  prev() { this.goTo(this.current - 1); }

  /** Jump without animation (initial placement / resize). */
  place(index) {
    const v = this.viewFor(this.stops[index]);
    this.current = index;
    this.camera.position.copy(v.pos);
    this.yaw = v.yaw;
    this.pitch = v.pitch;
    this.applyRotation();
  }

  walkTo(point) {
    const dest = new THREE.Vector3(point.x, EYE, point.z);
    const dir = dest.clone().sub(this.camera.position);
    if (this.blocked(dest.x, dest.z)) {
      // Stop just short of the obstacle
      for (let k = 0.9; k > 0; k -= 0.1) {
        const p = this.camera.position.clone().addScaledVector(dir, k);
        if (!this.blocked(p.x, p.z)) { dest.copy(p); break; }
      }
      if (this.blocked(dest.x, dest.z)) return;
    }
    this.moveTo(dest, this.yaw, Math.min(this.pitch, 0.05), () => this.on.free?.());
  }

  applyRotation() {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  update(dt) {
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt / tw.duration);
      const k = ease(tw.t);
      this.camera.position.copy(tw.curve.getPointAt(k));
      this.yaw = tw.yaw0 + tw.dYaw * k;
      this.pitch = tw.pitch0 + (tw.pitch1 - tw.pitch0) * k;
      this.applyRotation();
      if (tw.t >= 1) {
        this.tween = null;
        tw.onDone?.();
      }
      return;
    }

    // Keyboard walking
    let f = 0, s = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
    if (this.keys.has('KeyD')) s += 1;
    if (this.keys.has('KeyA')) s -= 1;
    if (f || s) {
      // Brisk walk; hold Shift to run
      const speed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 8 : 4.5) * dt;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const nx = this.camera.position.x + (fx * f + -fz * s) * speed;
      const nz = this.camera.position.z + (fz * f + fx * s) * speed;
      if (!this.blocked(nx, this.camera.position.z)) this.camera.position.x = nx;
      if (!this.blocked(this.camera.position.x, nz)) this.camera.position.z = nz;
      if (!this.walking) this.on.move?.();
      this.walking = true;
    } else if (this.walking) {
      this.walking = false;
      this.on.free?.(); // report where the visitor stopped
    }

    if (this.pendingHover) {
      this.hover(this.pendingHover);
      this.pendingHover = null;
    }
  }

  /* ---------------- picking ---------------- */

  pick(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    this.pointer.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const h of hits) {
      if (h.object === this.marker || !h.object.visible) continue;
      if (h.object.material && h.object.material.opacity === 0) continue;
      if (this.clickSet.has(h.object)) return { kind: 'exhibit', object: h.object, point: h.point };
      if (this.walkSet.has(h.object)) return { kind: 'floor', point: h.point };
      if (h.object.isReflector) continue;
      return null; // something else (wall, bench) is in front
    }
    return null;
  }

  hover({ x, y }) {
    const hit = this.pick(x, y);
    this.marker.visible = false;
    if (hit?.kind === 'exhibit') {
      const stopIdx = hit.object.userData.stop;
      const atStop = stopIdx === this.current && !this.tween;
      const action = hit.object.userData.action;
      let text = this.stops[stopIdx]?.label || '';
      text = action?.anywhere ? action.label : atStop ? (action?.label || 'Open details') : 'Go to ' + text;
      this.canvas.style.cursor = 'pointer';
      this.on.hover?.(text, x, y, stopIdx, atStop ? hit.object : null);
    } else if (hit?.kind === 'floor') {
      this.canvas.style.cursor = 'pointer';
      this.marker.position.set(hit.point.x, 0.018, hit.point.z);
      this.marker.visible = !this.blocked(hit.point.x, hit.point.z);
      this.on.hover?.(null);
    } else {
      this.canvas.style.cursor = 'grab';
      this.on.hover?.(null);
    }
  }

  click(x, y) {
    const hit = this.pick(x, y);
    if (!hit) return;
    if (hit.kind === 'floor') return this.walkTo(hit.point);
    const stopIdx = hit.object.userData.stop;
    const action = hit.object.userData.action;
    if (action?.anywhere) { this.on.action?.(action); return; } // e.g. a visitor: works from any spot
    if (stopIdx === this.current && !this.tween) {
      if (action) this.on.action?.(action);
      else this.on.activate?.(this.stops[stopIdx]);
    } else {
      this.goTo(stopIdx);
    }
  }

  /* ---------------- input ---------------- */

  bindEvents() {
    const c = this.canvas;
    let down = null;

    c.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch, moved: false, id: e.pointerId };
      c.setPointerCapture(e.pointerId);
      c.style.cursor = 'grabbing';
    });
    c.addEventListener('pointermove', (e) => {
      if (down && down.id === e.pointerId) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (Math.hypot(dx, dy) > 6) down.moved = true;
        if (down.moved && !this.tween && !this.lockLook) {
          const k = 0.0032 * (this.camera.fov / 60);
          this.yaw = down.yaw + dx * k;
          this.pitch = THREE.MathUtils.clamp(down.pitch + dy * k, -0.6, 0.6);
          this.applyRotation();
          this.marker.visible = false;
        }
      } else if (e.pointerType === 'mouse') {
        this.pendingHover = { x: e.clientX, y: e.clientY };
      }
    });
    const end = (e) => {
      if (!down || down.id !== e.pointerId) return;
      const wasClick = !down.moved;
      down = null;
      c.style.cursor = 'grab';
      if (wasClick && e.type === 'pointerup') this.click(e.clientX, e.clientY);
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => { this.marker.visible = false; this.on.hover?.(null); });

    window.addEventListener('keydown', (e) => {
      if (!this.enabled || e.target.closest?.('input, textarea, dialog, [contenteditable]')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.next(); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); return; }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
        e.preventDefault();
        this.tween = null;
        this.keys.add(e.code);
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }
}
