/**
 * Showroom — storefront exterior (photo ref 3)
 * Two-storey glass facade in black aluminium, a lit upper floor, a cladding box
 * over the entrance carrying the name, marble steps down to a paver sidewalk,
 * automatic sliding glass doors, and a real dusk sky projected onto the ground.
 */
import * as THREE from 'three';
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js';
import { ROOM, tiled } from './room.js';
import { wallLettering, loadPBR } from './textures.js';

const OPEN_TRAVEL = 1.28;

export function buildEntrance(scene, ctx) {
  const D = ROOM.door;
  const zF = ROOM.zFront;
  const W = ROOM.halfW;
  const sy = ROOM.street.y;
  const TOP = 7.8;

  const alu = new THREE.MeshStandardMaterial({ color: 0x111214, metalness: 0.75, roughness: 0.38 });
  // Lightly tinted storefront glass: the lit interior reads through it, the dusk outside is toned down
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9fb0b6, metalness: 0.85, roughness: 0.05, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    map: tiled(ctx.marble.diffuse, 1, 0.4), normalMap: tiled(ctx.marble.nor_gl, 1, 0.4), roughness: 0.35
  });
  const box = (w, h, d, x, y, z, m = alu) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    scene.add(b);
    return b;
  };
  const pane = (w, h, x, y, z) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
    p.position.set(x, y, z);
    p.raycast = () => {};
    scene.add(p);
  };

  /* ---------------- Facade ---------------- */
  // Stone plinth the building stands on
  box(W * 2 + 1.2, -sy, 0.5, 0, sy / 2, zF + 0.25, new THREE.MeshStandardMaterial({ color: 0x2a2a2d, roughness: 0.8 }));
  // Thick corner columns and building sides
  // Kept a few cm outside the interior walls (x = ±W): surfaces sharing a plane z-fight (flickering stripes)
  [-1, 1].forEach((s) => {
    box(0.6, TOP - sy, 0.9, s * (W + 0.35), (TOP + sy) / 2, zF + 0.0);          // inner face at ±(W + 0.05)
    box(0.4, TOP - sy, -ROOM.zBack + zF, s * (W + 0.26), (TOP + sy) / 2, (zF + ROOM.zBack) / 2,   // inner face at ±(W + 0.06)
      new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.85 }));
  });
  box(W * 2 + 1.2, 0.4, 0.9, 0, TOP - 0.2, zF);                 // roof parapet
  box(W * 2, 0.32, 0.5, 0, ROOM.height + 0.18, zF);             // floor slab between storeys (clear of both floors)
  box(W * 2, 0.08, 0.14, 0, 2.95, zF);                           // transom
  // Ground-floor mullions (leaving the door opening clear)
  [-W, -4.15, -D.w / 2 - 0.05, D.w / 2 + 0.05, 4.15, W].forEach((x) => box(0.09, ROOM.height, 0.14, x, ROOM.height / 2, zF));
  // Upper-floor mullions
  [-W, -4.15, 4.15, W].forEach((x) => box(0.09, TOP - ROOM.height - 0.6, 0.14, x, (TOP + ROOM.height) / 2, zF));
  // Glass: ground floor (beside the door + above the transom) and upper floor
  [[-W, -D.w / 2 - 0.05], [D.w / 2 + 0.05, W]].forEach(([a, b]) => {
    pane(b - a, 2.95, (a + b) / 2, 2.95 / 2, zF + 0.01);
  });
  pane(W * 2, ROOM.height - 3.0, 0, (ROOM.height + 3.0) / 2, zF + 0.01);
  pane(W * 2, TOP - ROOM.height - 0.6, 0, (TOP + ROOM.height) / 2 + 0.03, zF + 0.01);

  // Cladding box over the entrance with the name sign
  const clad = new THREE.MeshStandardMaterial({
    color: 0xd8d5d0, roughness: 0.75,
    normalMap: tiled(ctx.plaster.nor_gl, 1.5, 2), normalScale: new THREE.Vector2(0.25, 0.25)
  });
  box(3.8, TOP - 3.1, 0.7, 0, (TOP + 3.1) / 2 - 0.05, zF + 0.4, clad);
  const sign = wallLettering([
    { text: 'ANDREW G. PALARAN', size: 70, weight: 800, color: '#2b2116', spacing: 6, gap: 8, rule: 0 },
    { text: 'PORTFOLIO  ·  SHOWROOM', size: 26, weight: 700, color: '#8a6a3a', spacing: 10 }
  ].filter((l) => l.text), 1200, 130, ctx.maxAniso, 'center');
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.36),
    new THREE.MeshStandardMaterial({ map: sign, transparent: true, roughness: 0.5, metalness: 0.2 }));
  signMesh.position.set(0, 5.9, zF + 0.762);
  scene.add(signMesh);
  // Soffit downlights over the steps and a grazing light on the sign
  const soffit = new THREE.SpotLight(0xffe4c4, 22, 0, 0.7, 0.6, 2);
  soffit.position.set(0, 3.05, zF + 0.6);
  soffit.target.position.set(0, sy, zF + 1.6);
  scene.add(soffit, soffit.target);
  const signLight = new THREE.SpotLight(0xffe9cc, 18, 0, 0.5, 0.7, 2);
  signLight.position.set(0, 3.2, zF + 1.4);
  signLight.target.position.set(0, 6.2, zF + 0.75);
  scene.add(signLight, signLight.target);
  [-0.9, 0.9].forEach((x) => {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.01, 20), new THREE.MeshBasicMaterial({ color: 0xfff2dc }));
    can.position.set(x, 3.04, zF + 0.5);
    scene.add(can);
  });

  /* ---------------- Upper floor (seen through the glass) ---------------- */
  const upY = ROOM.height + 0.36;
  const upH = TOP - 0.4 - upY;
  const upDepth = 4;
  const upMat = new THREE.MeshStandardMaterial({ color: 0xece9e3, roughness: 0.9 });
  const up = (w, h, x, y, z, rx, ry, m = upMat) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.raycast = () => {};
    scene.add(p);
  };
  up(W * 2, upDepth, 0, upY, zF - upDepth / 2, -Math.PI / 2, 0, new THREE.MeshStandardMaterial({ color: 0xbfb8ad, roughness: 0.5 }));
  up(W * 2, upDepth, 0, upY + upH, zF - upDepth / 2, Math.PI / 2, 0);
  up(W * 2, upH, 0, upY + upH / 2, zF - upDepth, 0, 0);
  [-1, 1].forEach((s) => up(upDepth, upH, s * W, upY + upH / 2, zF - upDepth / 2, 0, -s * Math.PI / 2));
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfff7ec });
  [-4.5, -1.5, 1.5, 4.5].forEach((x) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, upDepth - 0.6), lineMat);
    l.position.set(x, upY + upH - 0.02, zF - upDepth / 2);
    scene.add(l);
  });
  const upLight = new THREE.RectAreaLight(0xfff1e0, 3, W * 2 - 1, upDepth - 0.5);
  upLight.position.set(0, upY + upH - 0.05, zF - upDepth / 2);
  upLight.rotation.x = -Math.PI / 2;
  scene.add(upLight);
  // A marble art panel on the upper back wall
  const art = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshStandardMaterial({
    map: tiled(ctx.marble.diffuse, 0.6, 0.4), roughness: 0.3 }));
  art.position.set(-3.2, upY + upH / 2, zF - upDepth + 0.01);
  scene.add(art);

  /* ---------------- Steps and sidewalk ---------------- */
  const stepD = 0.35, rise = -sy / 3;
  for (let k = 0; k < 3; k++) {
    const topY = -rise * k + (k === 0 ? 0.004 : 0);   // 0, -0.15, -0.30 (top step just above the plinth)
    const z0 = zF + 0.0 + k * stepD;
    box(4.4, topY - sy, stepD + 0.02, 0, (topY + sy) / 2, z0 + stepD / 2 + 0.25, marbleMat);
  }
  const pavers = loadPBR(ctx.loader, 'pavers', [ROOM.street.halfW / 1.2, ROOM.street.depth / 1.2], ctx.maxAniso);
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.street.halfW * 2, ROOM.street.depth),
    new THREE.MeshStandardMaterial({ map: pavers.diffuse, normalMap: pavers.nor_gl, roughnessMap: pavers.rough, roughness: 0.9 }));
  walk.rotation.x = -Math.PI / 2;
  walk.position.set(0, sy, zF + ROOM.street.depth / 2);
  walk.raycast = () => {};
  scene.add(walk);
  // Interior light spilling out through the glass onto the sidewalk
  const spill = new THREE.RectAreaLight(0xfff0dc, 1.1, W * 2 - 1, 3.6);
  spill.position.set(0, 2.0, zF + 0.3);
  spill.lookAt(0, sy, zF + 6);
  scene.add(spill);

  /* ---------------- Sliding glass doors ---------------- */
  // (door jambs are the full-height mullions either side of the opening)
  box(D.w + 2 * OPEN_TRAVEL, 0.16, 0.12, 0, D.h - 0.08, zF - 0.14); // header track (inside)
  const leafW = D.w / 2 + 0.03;
  const leafH = D.h - 0.18;
  const doorGlass = new THREE.MeshStandardMaterial({
    color: 0xd9e6ea, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false
  });
  const leaves = [];
  [-1, 1].forEach((side) => {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.012), doorGlass);
    glass.raycast = () => {};
    g.add(glass);
    [[leafW, 0.05, 0, leafH / 2], [leafW, 0.05, 0, -leafH / 2], [0.05, leafH, -leafW / 2, 0], [0.05, leafH, leafW / 2, 0]]
      .forEach(([w, h, x, y]) => { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), alu); f.position.set(x, y, 0); g.add(f); });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.9, 12), ctx.brass);
    handle.position.set(-side * (leafW / 2 - 0.12), -0.15, 0.05);
    g.add(handle);
    g.position.set(side * (leafW / 2 - 0.015), leafH / 2 + 0.04, zF - 0.1);
    g.userData.closedX = g.position.x;
    g.userData.side = side;
    scene.add(g);
    leaves.push(g);
  });

  let open = 0;
  let forced = false;
  const ease = (t) => t * t * (3 - 2 * t);

  return {
    hold(v) { forced = v; },
    skyGain: 1.55,
    /** Real dusk sky projected onto the ground around the building. */
    setSky(hdr) {
      const sky = new GroundedSkybox(hdr, 10, 80);
      sky.position.y = sy + 10 - 0.02;
      sky.material.color.setScalar(this.skyGain);   // dusk HDRI is dark overhead; lift it to a twilight glow
      sky.rotation.y = Math.PI;                      // dusk skyline, river and lit bridge around the store
      sky.raycast = () => {};
      this.sky = sky;
      scene.add(sky);
    },
    update(dt, camera, others = []) {
      const isNear = (p) => Math.abs(p.x) < 2.6 && p.z > zF - 3.2 && p.z < zF + 3.4;
      const near = isNear(camera.position) || others.some(isNear);
      const target = forced || near ? 1 : 0;
      const speed = dt / (target ? 0.9 : 1.3);
      open = target ? Math.min(1, open + speed) : Math.max(0, open - speed);
      const k = ease(open);
      leaves.forEach((g) => { g.position.x = g.userData.closedX + g.userData.side * OPEN_TRAVEL * k; });
    },
    startPosition: new THREE.Vector3(0, sy + ROOM.eye, zF + 9),
    startPitch: 0.16
  };
}
