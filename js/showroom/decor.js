/**
 * Showroom — luxury decor (photo ref 5)
 * Gold-framed glass display cabinets with lit glass shelves holding real scanned
 * ceramics and succulents, and a brass-framed marble art panel in the lounge.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOM, tiled } from './room.js';
import { addSpot, mount } from './exhibits.js';

const MODELS = 'assets/showroom/models/';

function cabinet(scene, ctx, x, z, facing, items) {
  const W = 0.9, D = 0.46, H = 2.3, BASE = 0.12, e = 0.022;
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({
    color: 0xeaf2f4, metalness: 0.9, roughness: 0.04, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide
  });
  const shelfGlass = new THREE.MeshStandardMaterial({ color: 0xdfeceb, metalness: 0.5, roughness: 0.05, transparent: true, opacity: 0.35 });
  const lacquer = new THREE.MeshStandardMaterial({ color: 0xf7f6f3, roughness: 0.22, envMapIntensity: 1.2 });
  // Parts that share a material are merged into one mesh (fewer draw calls)
  const parts = new Map();
  const add = (geo, mat, px, py, pz, rx = 0, ry = 0) => {
    geo.rotateX(rx); geo.rotateY(ry); geo.translate(px, py, pz);
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(geo);
    return { rotation: { set() {} } };
  };

  add(new THREE.BoxGeometry(W, BASE, D), lacquer, 0, BASE / 2, 0);
  // Brass edges: 4 verticals + top and bottom rectangles
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => add(new THREE.BoxGeometry(e, H - BASE, e), ctx.brass, a * W / 2, BASE + (H - BASE) / 2, b * D / 2));
  [BASE, H].forEach((y) => {
    add(new THREE.BoxGeometry(W, e, e), ctx.brass, 0, y, D / 2);
    add(new THREE.BoxGeometry(W, e, e), ctx.brass, 0, y, -D / 2);
    add(new THREE.BoxGeometry(e, e, D), ctx.brass, -W / 2, y, 0);
    add(new THREE.BoxGeometry(e, e, D), ctx.brass, W / 2, y, 0);
  });
  // Glass sides, front, back and top
  const gh = H - BASE;
  [[W, gh, 0, BASE + gh / 2, D / 2, 0], [W, gh, 0, BASE + gh / 2, -D / 2, 0]].forEach(([w, h, px, py, pz]) => add(new THREE.PlaneGeometry(w, h), glass, px, py, pz));
  [-1, 1].forEach((s) => add(new THREE.PlaneGeometry(D, gh), glass, s * W / 2, BASE + gh / 2, 0, 0, Math.PI / 2));
  add(new THREE.PlaneGeometry(W, D), glass, 0, H, 0, -Math.PI / 2, 0);
  // LED strip under the top and three glass shelves
  const led = new THREE.MeshBasicMaterial({ color: 0xfff3e2 });
  add(new THREE.BoxGeometry(W - 0.08, 0.01, 0.03), led, 0, H - 0.03, D / 2 - 0.05);
  ctx.moodTargets.stripMeshes.push(led);
  const shelves = [0.62, 1.22, 1.82];
  shelves.forEach((y) => add(new THREE.BoxGeometry(W - 0.05, 0.012, D - 0.05), shelfGlass, 0, y, 0));
  parts.forEach((geos, mat) => {
    const mesh = new THREE.Mesh(mergeGeometries(geos.map((x) => x.index ? x.toNonIndexed() : x)), mat);
    mesh.raycast = () => {};
    g.add(mesh);
  });

  g.position.set(x, 0, z);
  g.rotation.y = Math.atan2(facing.x, facing.z);
  scene.add(g);
  ctx.contactShadow(x, z, W + 0.4, D + 0.4);
  ctx.colliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55 });

  // Display pieces on the shelves (loaded once, cloned)
  items.forEach((load, k) => load().then((obj) => {
    obj.position.set(0, shelves[k] + 0.007, 0);
    g.add(obj);
  }));
}

export function buildDecor(scene, ctx, manager) {
  const loader = new GLTFLoader(manager);
  const cache = {};
  const model = (id, scale) => () => {
    cache[id] ||= new Promise((res) => loader.load(`${MODELS}${id}/${id}.gltf`, (g) => res(g.scene), undefined, () => res(null)));
    return cache[id].then((s) => {
      if (!s) return new THREE.Group();
      const c = s.clone(true);
      c.scale.setScalar(scale);
      c.traverse((o) => { o.raycast = () => {}; });
      return c;
    });
  };
  const vase = model('ceramic_vase_01', 0.9);
  const plant = model('potted_plant_04', 1.05);
  const W = ROOM.halfW;

  // Between the project booths and beside the skills / education walls
  [-12, -18, -24].forEach((z, i) => {
    cabinet(scene, ctx, -W + 0.35, z, new THREE.Vector3(1, 0, 0), i % 2 ? [plant, vase, plant] : [vase, plant, vase]);
    cabinet(scene, ctx, W - 0.35, z, new THREE.Vector3(-1, 0, 0), i % 2 ? [vase, plant, vase] : [plant, vase, plant]);
  });

  // Lounge: brass-framed marble art panel over the sofa
  const lz = 2.3;
  const normal = new THREE.Vector3(1, 0, 0);
  const art = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.7, 0.05), ctx.brass);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshStandardMaterial({
    map: tiled(ctx.marble.diffuse, 0.55, 0.34), normalMap: tiled(ctx.marble.nor_gl, 0.55, 0.34), roughness: 0.18
  }));
  slab.position.z = 0.034;
  art.add(frame, slab);
  mount(art, new THREE.Vector3(-W + 0.03, 2.25, lz), normal);
  art.traverse((o) => { o.raycast = () => {}; });
  scene.add(art);
  addSpot(scene, ctx.spots, new THREE.Vector3(-W + 1.6, ROOM.height - 0.25, lz), new THREE.Vector3(-W, 2.25, lz), 38, 0.5);
}
