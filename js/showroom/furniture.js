/**
 * Showroom — scanned furniture & plants
 * Real-world-scale glTF models from Poly Haven (CC0): a leather lounge by the
 * entrance, a reading chair, potted plants in the corners and a succulent on
 * the reception desk. Each piece gets a contact shadow and a walking collider.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ROOM } from './room.js';

const BASE = 'assets/showroom/models/';

/** Rotate `obj` (whose front is +Z) to face a point on the floor. */
function face(obj, x, z) {
  obj.rotation.y = Math.atan2(x - obj.position.x, z - obj.position.z);
}

export function buildFurniture(scene, ctx, manager) {
  const loader = new GLTFLoader(manager);
  const cache = new Map();

  function load(id) {
    if (!cache.has(id)) {
      cache.set(id, new Promise((resolve, reject) => {
        loader.load(`${BASE}${id}/${id}.gltf`, (gltf) => {
          gltf.scene.traverse((o) => {
            if (!o.isMesh) return;
            o.material.envMapIntensity = 1;
            if (o.material.map) o.material.map.anisotropy = ctx.maxAniso;
          });
          resolve(gltf.scene);
        }, undefined, reject);
      }));
    }
    return cache.get(id).then((s) => s.clone(true));
  }

  /** Put a piece on the floor, then add its contact shadow and collider. */
  function settle(obj, { shadow = 1.25, collide = true, pad = 0.25 } = {}) {
    scene.add(obj);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    if (shadow) ctx.contactShadow(c.x, c.z, size.x * shadow + 0.2, size.z * shadow + 0.2);
    if (collide) {
      ctx.colliders.push({ minX: box.min.x - pad, maxX: box.max.x + pad, minZ: box.min.z - pad, maxZ: box.max.z + pad });
    }
    return box;
  }

  const place = (id, x, z, opts = {}) => load(id).then((obj) => {
    obj.position.set(x, opts.y || 0, z);
    if (opts.faceTo) face(obj, opts.faceTo[0], opts.faceTo[1]);
    if (opts.rotY !== undefined) obj.rotation.y = opts.rotY;
    if (opts.scale) obj.scale.setScalar(opts.scale);
    return { obj, box: settle(obj, opts) };
  });

  const W = ROOM.halfW;
  const jobs = [];
  load('ceramic_vase_01'); // start fetching now so it counts toward the loading bar

  // ---- Lounge by the entrance (left side, opposite the reception desk) ----
  const table = { x: -4.9, z: 2.3 };
  jobs.push(place('sofa_02', -W + 0.55, table.z, { rotY: Math.PI / 2 }));
  jobs.push(place('coffee_table_round_01', table.x, table.z, { shadow: 1.1 }).then(({ box }) =>
    place('ceramic_vase_01', table.x + 0.08, table.z - 0.06, { y: box.max.y, shadow: 0, collide: false, scale: 0.85 })));
  jobs.push(place('modern_arm_chair_01', -3.55, table.z + 1.25, { faceTo: [table.x, table.z] }));
  jobs.push(place('modern_arm_chair_01', -3.55, table.z - 1.25, { faceTo: [table.x, table.z] }));

  // ---- Reading chair in the corner by the Skills wall ----
  jobs.push(place('mid_century_lounge_chair', -W + 1.15, ROOM.zBack + 1.6, { faceTo: [-2.5, ROOM.zBack + 6] }));

  // ---- Plants in the four corners ----
  [[-W + 0.6, ROOM.zFront - 0.6], [W - 0.6, ROOM.zFront - 0.6], [-W + 0.6, ROOM.zBack + 0.6], [W - 0.6, ROOM.zBack + 0.6]]
    .forEach(([x, z], i) => jobs.push(place('potted_plant_02', x, z, { rotY: i * 1.7, scale: 1.25, shadow: 0.9 })));

  // ---- Succulent on the reception desk ----
  jobs.push(place('potted_plant_04', 4.85, 1.2, { y: 1.045, shadow: 0, collide: false }));

  return Promise.allSettled(jobs).then((results) => {
    results.filter((r) => r.status === 'rejected').forEach((r) => console.warn('Showroom model failed to load', r.reason));
  });
}
