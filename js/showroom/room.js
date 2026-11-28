/**
 * Showroom — architecture
 * A 14 m x 40 m luxury hall: polished white veined marble with live reflections,
 * warm white plaster walls, brushed-brass baseboards, a charcoal entrance
 * partition and oak benches. The front of the building is a glass storefront
 * (entrance.js) and the ceilings are built in ceiling.js.
 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { loadPBR, contactShadowTexture } from './textures.js';
import { buildCeilings } from './ceiling.js';

export const ROOM = {
  halfW: 7,
  zFront: 6,
  zBack: -34,
  height: 4.5,
  eye: 1.65,
  door: { w: 2.6, h: 2.8 },
  street: { y: -0.45, depth: 10, halfW: 18 },   // sidewalk in front of the storefront
  partition: { x: 0, z: -3, w: 6, h: 3.6, d: 0.24 }
};

const LEN = ROOM.zFront - ROOM.zBack;
const MID_Z = (ROOM.zFront + ROOM.zBack) / 2;

export function tiled(tex, rx, ry) {
  const t = tex.clone();
  t.repeat.set(rx, ry);
  // Upload the clone once the shared image has arrived (never before: that only warns)
  if (tex.image && tex.image.width) t.needsUpdate = true;
  else (tex.userData.clones ||= []).push(t);
  return t;
}

export function buildRoom(scene, { loader, maxAniso, quality }) {
  RectAreaLightUniformsLib.init();

  const colliders = [];
  const walkable = [];
  const moodTargets = { strips: [], stripMeshes: [], walls: [] };

  // ---------- Floor: polished white marble slabs over a planar reflector ----------
  const marble = loadPBR(loader, 'marble_white', [ROOM.halfW / 1.6, LEN / 3.2], maxAniso);
  const floorMat = new THREE.MeshStandardMaterial({
    map: marble.diffuse,
    normalMap: marble.nor_gl,
    roughnessMap: marble.rough,
    roughness: 0.3,
    metalness: 0,
    normalScale: new THREE.Vector2(0.3, 0.3),
    envMapIntensity: 0.7
  });

  let mirror = null;
  if (quality.reflections) {
    mirror = new Reflector(new THREE.PlaneGeometry(ROOM.halfW * 2, LEN), {
      textureWidth: Math.round(window.innerWidth * quality.reflectionScale),
      textureHeight: Math.round(window.innerHeight * quality.reflectionScale),
      color: 0x6a6a6a,
      clipBias: 0.003
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.set(0, 0, MID_Z);
    // The reflection redraws the whole scene: refresh it every other frame (a soft marble
    // reflection lagging one frame is invisible) to halve its cost.
    const renderReflection = mirror.onBeforeRender;
    let tick = 0;
    mirror.onBeforeRender = function (...args) { if ((tick++ & 1) === 0) renderReflection.apply(this, args); };
    scene.add(mirror);
    floorMat.transparent = true;
    floorMat.opacity = 0.88;
  }

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.halfW * 2, LEN), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.006, MID_Z);  // clear of the reflection plane below
  floor.name = 'floor';
  scene.add(floor);
  walkable.push(floor);

  // ---------- Walls: warm white paint over real plaster relief ----------
  const plaster = loadPBR(loader, 'white_plaster_02', [1, 1], maxAniso, { diffuse: false });
  function wallMat(w, h) {
    const m = new THREE.MeshStandardMaterial({
      color: 0xf1ede6,
      normalMap: tiled(plaster.nor_gl, w / 2.5, h / 2.5),
      roughnessMap: tiled(plaster.rough, w / 2.5, h / 2.5),
      roughness: 0.9,
      normalScale: new THREE.Vector2(0.3, 0.3)
    });
    moodTargets.walls.push(m);
    return m;
  }
  function wall(w, h, pos, rotY) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat(w, h));
    mesh.position.copy(pos);
    mesh.rotation.y = rotY;
    scene.add(mesh);
    return mesh;
  }
  const H = ROOM.height;
  wall(LEN, H, new THREE.Vector3(-ROOM.halfW, H / 2, MID_Z), Math.PI / 2);   // left
  wall(LEN, H, new THREE.Vector3(ROOM.halfW, H / 2, MID_Z), -Math.PI / 2);   // right
  wall(ROOM.halfW * 2, H, new THREE.Vector3(0, H / 2, ROOM.zBack), 0);       // back
  // (front = glass storefront, see entrance.js)

  // Brushed-brass baseboards
  const brass = new THREE.MeshStandardMaterial({ color: 0xc8a25a, metalness: 1, roughness: 0.32 });
  const skirt = (w, x, z, rotY) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.014), brass);
    m.position.set(x, 0.035, z);
    m.rotation.y = rotY;
    scene.add(m);
  };
  skirt(LEN - 0.2, -ROOM.halfW + 0.007, MID_Z - 0.1, Math.PI / 2);
  skirt(LEN - 0.2, ROOM.halfW - 0.007, MID_Z - 0.1, Math.PI / 2);
  skirt(ROOM.halfW * 2, 0, ROOM.zBack + 0.007, 0);

  // ---------- Ceilings (hexagon entrance + recessed-downlight hall) ----------
  const oak = loadPBR(loader, 'oak_veneer_01', [1.5, 0.4], maxAniso);
  const oakMat = new THREE.MeshStandardMaterial({
    map: oak.diffuse, normalMap: oak.nor_gl, roughnessMap: oak.rough, roughness: 0.7
  });
  buildCeilings(scene, { oakMat, moodTargets, plaster, tiled });

  // ---------- Entrance partition (charcoal feature wall) ----------
  const P = ROOM.partition;
  const partition = new THREE.Mesh(
    new THREE.BoxGeometry(P.w, P.h, P.d),
    new THREE.MeshStandardMaterial({
      color: 0x1f2025,
      normalMap: tiled(plaster.nor_gl, P.w / 2.5, P.h / 2.5),
      roughnessMap: tiled(plaster.rough, P.w / 2.5, P.h / 2.5),
      roughness: 0.85,
      normalScale: new THREE.Vector2(0.3, 0.3)
    })
  );
  partition.position.set(P.x, P.h / 2, P.z);
  scene.add(partition);
  // Thin brass edge along the partition's base and top
  [0.02, P.h - 0.02].forEach((y) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(P.w + 0.01, 0.03, P.d + 0.01), brass);
    e.position.set(P.x, y, P.z);
    scene.add(e);
  });
  colliders.push({ minX: P.x - P.w / 2 - 0.35, maxX: P.x + P.w / 2 + 0.35, minZ: P.z - 0.5, maxZ: P.z + 0.5 });

  // ---------- Oak gallery benches on brushed-steel legs ----------
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 1, roughness: 0.32 });
  const shadowTex = contactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

  function contactShadow(x, z, w, d, y = 0.014) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), shadowMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, y, z);
    s.renderOrder = 2;
    s.raycast = () => {}; // decals never block clicks on the floor
    scene.add(s);
  }

  [-12, -18].forEach((z) => {
    const bench = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.07, 0.5), oakMat);
    top.position.y = 0.45;
    bench.add(top);
    [-0.95, 0.95].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.42), steelMat);
      leg.position.set(lx, 0.21, 0);
      bench.add(leg);
    });
    bench.position.set(0, 0, z);
    scene.add(bench);
    contactShadow(0, z, 2.9, 1.0);
    colliders.push({ minX: -1.5, maxX: 1.5, minZ: z - 0.65, maxZ: z + 0.65 });
  });

  /** Live reflections redraw the whole scene every frame: slow devices switch them off. */
  function setReflections(on) {
    if (!mirror || mirror.visible === on) return;
    mirror.visible = on;
    floorMat.transparent = on;
    floorMat.opacity = on ? 0.88 : 1;
    floorMat.roughness = on ? 0.3 : 0.22; // a touch glossier so the HDRI still gives a polished sheen
    floorMat.needsUpdate = true;
  }

  return {
    setReflections,
    marble,
    brass,
    walkable,
    colliders,
    oakMat,
    steelMat,
    contactShadow,
    moodTargets,
    plaster
  };
}
