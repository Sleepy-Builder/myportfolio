/**
 * Showroom — ceilings
 * Entrance (photo ref 2): dark ceiling with honeycomb LED hexagon panels set
 * between bands of real oak slats.
 * Hall (photo ref 5): white ceiling with a grid of recessed downlights and black
 * linear slot diffusers along both sides. Repeated parts are instanced.
 */
import * as THREE from 'three';
import { ROOM } from './room.js';

const ENTRY_END = -3.2; // entrance zone runs from the storefront to just past the partition

export function buildCeilings(scene, { oakMat, moodTargets }) {
  const H = ROOM.height;
  const W = ROOM.halfW;
  const zF = ROOM.zFront;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);

  /* ---------------- Entrance: hexagons + oak slats ---------------- */
  const entryLen = zF - ENTRY_END;
  const entryMid = (zF + ENTRY_END) / 2;
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, entryLen),
    new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.9 }));
  dark.rotation.x = Math.PI / 2;
  dark.position.set(0, H, entryMid);
  scene.add(dark);

  // Oak slats running toward the hall on both sides
  const slatGeo = new THREE.BoxGeometry(0.045, 0.09, entryLen - 0.1);
  const perSide = Math.floor((W - 3.35) / 0.11);
  const slats = new THREE.InstancedMesh(slatGeo, oakMat, perSide * 2);
  let n = 0;
  [-1, 1].forEach((side) => {
    for (let i = 0; i < perSide; i++) {
      m4.compose(new THREE.Vector3(side * (3.4 + i * 0.11), H - 0.05, entryMid), q, one);
      slats.setMatrixAt(n++, m4);
    }
  });
  slats.instanceMatrix.needsUpdate = true;
  slats.raycast = () => {};
  scene.add(slats);

  // Honeycomb of LED hexagon panels (pointy side toward the hall)
  const R = 0.66, panelR = 0.56;
  const cells = [];
  for (let row = 0, z = zF - 0.75; z > ENTRY_END + 0.4; row++, z -= 1.5 * R) {
    const off = row % 2 ? Math.sqrt(3) * R / 2 : 0;
    for (let x = -2 * Math.sqrt(3) * R + off; x <= 2 * Math.sqrt(3) * R + 0.01; x += Math.sqrt(3) * R) {
      if (Math.abs(x) < 3.0) cells.push([x, z]);
    }
  }
  const frameGeo = new THREE.CylinderGeometry(panelR + 0.05, panelR + 0.05, 0.07, 6);
  const panelGeo = new THREE.CylinderGeometry(panelR, panelR, 0.01, 6);
  const frames = new THREE.InstancedMesh(frameGeo,
    new THREE.MeshStandardMaterial({ color: 0x0d0d0f, metalness: 0.6, roughness: 0.35 }), cells.length);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff6ea });
  const panels = new THREE.InstancedMesh(panelGeo, glowMat, cells.length);
  cells.forEach(([x, z], i) => {
    m4.compose(new THREE.Vector3(x, H - 0.035, z), q, one);
    frames.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, H - 0.075, z), q, one);
    panels.setMatrixAt(i, m4);
  });
  [frames, panels].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.raycast = () => {}; scene.add(m); });
  moodTargets.stripMeshes.push(glowMat);

  // The hexagons' light
  const entryLight = new THREE.RectAreaLight(0xfff3e4, 2.2, 5.8, entryLen - 1);
  entryLight.position.set(0, H - 0.1, entryMid);
  entryLight.rotation.x = -Math.PI / 2;
  entryLight.userData.base = 2.2;
  scene.add(entryLight);
  moodTargets.strips.push(entryLight);

  /* ---------------- Hall: white ceiling, recessed downlights ---------------- */
  const hallLen = ENTRY_END - ROOM.zBack;
  const hallMid = (ENTRY_END + ROOM.zBack) / 2;
  const white = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, hallLen),
    new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 0.92 }));
  white.rotation.x = Math.PI / 2;
  white.position.set(0, H, hallMid);
  scene.add(white);

  // Black linear slot diffusers along both sides (as in the reference)
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.6 });
  [-1, 1].forEach((side) => {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, hallLen - 0.6), slotMat);
    slot.position.set(side * (W - 1.1), H - 0.008, hallMid);
    scene.add(slot);
  });

  // Recessed downlights: trim ring + glowing lens (two instanced meshes)
  const spots = [];
  for (let z = ENTRY_END - 1.3; z > ROOM.zBack + 0.8; z -= 2.4) {
    [-4.2, -1.4, 1.4, 4.2].forEach((x) => spots.push([x, z]));
  }
  const trims = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 28),
    new THREE.MeshStandardMaterial({ color: 0xe9e7e2, metalness: 0.5, roughness: 0.3 }), spots.length);
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xfff4e3 });
  const lenses = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.004, 24), lensMat, spots.length);
  spots.forEach(([x, z], i) => {
    m4.compose(new THREE.Vector3(x, H - 0.006, z), q, one);
    trims.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, H - 0.014, z), q, one);
    lenses.setMatrixAt(i, m4);
  });
  [trims, lenses].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.raycast = () => {}; scene.add(m); });
  moodTargets.stripMeshes.push(lensMat);

  // Broad, soft fill standing in for the downlights' combined light
  [-3.5, 0, 3.5].forEach((x) => {
    const l = new THREE.RectAreaLight(0xfff1e0, 1.5, 1.4, hallLen - 1);
    l.position.set(x, H - 0.05, hallMid);
    l.rotation.x = -Math.PI / 2;
    l.userData.base = 1.5;
    scene.add(l);
    moodTargets.strips.push(l);
  });
}
