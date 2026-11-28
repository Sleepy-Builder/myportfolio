/**
 * Showroom — visitors
 * Animated people who come in from the lobby, tour a few exhibits, pause to
 * look, then leave. Paths are planned on a waypoint graph whose every edge is
 * checked against the walls, doorway and furniture colliders, so nobody walks
 * through anything. Visitors wait for the player and for each other, and they
 * answer when clicked.
 *
 * Models: drop Mixamo FBX files into assets/showroom/people/ (see MIXAMO below)
 * and they replace the stand-in mannequin automatically.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { ROOM } from './room.js';
import { contactShadowTexture } from './textures.js';
import { walkableAt, buildGraph, findPath, groundY, STREET_SPAWN } from './pathing.js';

const zF = ROOM.zFront;

const DIR = 'assets/showroom/people/';
export const MIXAMO = {
  characters: ['person1.fbx', 'person2.fbx', 'person3.fbx'],
  walk: 'walking.fbx',   // Mixamo "Walking", In Place, Without Skin
  idle: 'idle.fbx'       // Mixamo "Idle", Without Skin
};
const STANDIN = DIR + 'standin/xbot.glb';
const STANDIN_TINTS = [0x2b3445, 0x6b5b4b, 0x3f4a3c, 0x7a2e2e];

const R = 0.32;              // personal radius
const WALK = 1.15;           // metres per second

/* ---------------- models & animation ---------------- */

function inPlace(clip) {
  // Keep the hips' height bob but remove forward drift so feet stay under the body.
  clip.tracks.forEach((t) => {
    if (/Hips\.position$/.test(t.name)) {
      for (let i = 0; i < t.values.length; i += 3) { t.values[i] = t.values[0]; t.values[i + 2] = t.values[2]; }
    }
  });
  return clip;
}

/**
 * How fast the walk animation "wants" to move: sample how far a foot travels
 * backwards during its stance (~60% of the cycle). Used to sync playback speed
 * with real movement so feet don't slide — works for any Mixamo walk.
 */
function measureWalkSpeed(template, clip) {
  try {
    const body = SkeletonUtils.clone(template);
    let foot = null;
    body.traverse((o) => { if (o.isBone && !foot && /LeftFoot$/.test(o.name)) foot = o; });
    if (!foot) return 1.3;
    const mixer = new THREE.AnimationMixer(body);
    const action = mixer.clipAction(clip).play();
    const w = new THREE.Vector3();
    const zs = [];
    let minY = Infinity, maxY = -Infinity;
    for (let k = 0; k < 40; k++) {
      action.time = clip.duration * k / 40;
      mixer.update(0);
      body.updateMatrixWorld(true);
      foot.getWorldPosition(w);
      zs.push(w.z);
    }
    body.traverse((o) => { if (o.isBone) { o.getWorldPosition(w); minY = Math.min(minY, w.y); maxY = Math.max(maxY, w.y); } });
    const scaleToMetres = 1.72 / ((maxY - minY) || 1.72);
    const travel = (Math.max(...zs) - Math.min(...zs)) * scaleToMetres;
    const v = travel / (0.6 * clip.duration);
    return v > 0.5 && v < 2.5 ? v : 1.3;
  } catch (e) { return 1.3; }
}

async function exists(url) {
  try { const r = await fetch(url, { method: 'HEAD', cache: 'no-store' }); return r.ok; } catch (e) { return false; }
}

async function loadModels(manager) {
  // Real Mixamo people, if the files have been added
  if (await exists(DIR + MIXAMO.walk)) {
    const fbx = new FBXLoader(manager);
    const load = (u) => new Promise((res) => fbx.load(DIR + u, res, undefined, () => res(null)));
    const [walkSrc, idleSrc, ...chars] = await Promise.all([load(MIXAMO.walk), load(MIXAMO.idle), ...MIXAMO.characters.map(load)]);
    const people = chars.filter(Boolean);
    if (people.length && walkSrc) {
      return {
        templates: people,
        walk: inPlace(walkSrc.animations[0]),
        idle: inPlace((idleSrc || walkSrc).animations[0]),
        tints: null
      };
    }
  }
  // Stand-in mannequin (same Mixamo skeleton)
  const gltf = await new Promise((res, rej) => new GLTFLoader(manager).load(STANDIN, res, undefined, rej));
  const clip = (n) => gltf.animations.find((a) => a.name === n);
  return { templates: [gltf.scene], walk: inPlace(clip('walk')), idle: clip('idle'), tints: STANDIN_TINTS };
}

/* ---------------- visitors ---------------- */

const LINES = {
  project: ['Have you tried the live site? Press ▶ Try it live.', 'You can scroll the real website right on that screen.'],
  skills: ['Flip a tile to see where that skill was used.', 'Click a category name to light up that group.'],
  education: ['GWA 1.403 — and in the Philippines, 1.00 is the top grade.'],
  certificates: ['Click a frame to open the full certificate.', 'Each one has a verify link.'],
  contact: ['DrewBot at the desk can answer questions about Andrew.'],
  welcome: ['Welcome! The tour map is in the middle of the bottom bar.'],
  default: ['Hi! Use the arrows at the bottom to tour the showroom.', 'Hello! Feel free to look around.']
};

export class Visitors {
  constructor(scene, ctx, { manager, camera, spots, maxCount, root }) {
    this.scene = scene;
    this.ctx = ctx;
    this.camera = camera;
    this.spots = spots;
    this.max = maxCount;
    this.root = root;
    this.list = [];
    this.proxies = [];
    this.graph = null;
    this.spawnTimer = 2.5;
    this.shadowTex = contactShadowTexture();
    this.ready = loadModels(manager).then((m) => {
      m.walkSpeed = measureWalkSpeed(m.templates[0], m.walk);
      this.models = m;
    }).catch((e) => console.warn('Visitors disabled:', e));
  }

  /** Call once furniture has loaded so its colliders are part of the plan. */
  start(blockedStopFn, clickSet) {
    this.blockedStop = blockedStopFn;
    this.clickSet = clickSet;
    // Only keep viewing spots that are genuinely free floor (not in furniture)
    this.spots = this.spots.filter((s) => walkableAt(s.x, s.z, this.ctx.colliders));
    this.graph = buildGraph(this.spots.map((s) => ({ x: s.x, z: s.z })), this.ctx.colliders);
    this.started = true;
  }

  spawn(inside = false) {
    if (!this.models) return;
    const m = this.models;
    const idx = this.list.length + Math.floor(Math.random() * 10);
    const tpl = m.templates[idx % m.templates.length];
    const body = SkeletonUtils.clone(tpl);
    body.traverse((o) => {
      if (!o.isMesh) return;
      o.raycast = () => {};
      o.frustumCulled = false;
      o.material = o.material.clone();
      if (m.tints && /Surface|HighLimbs|Body|asdf/i.test(o.material.name || o.name)) o.material.color.set(m.tints[idx % m.tints.length]);
    });
    // Normalise height from the skeleton (feet → top of head). A skinned mesh's
    // bounding box ignores bone scaling, so it can't be trusted for this.
    body.updateMatrixWorld(true);
    let minY = Infinity, maxY = -Infinity;
    const wp = new THREE.Vector3();
    body.traverse((o) => {
      if (!o.isBone) return;
      o.getWorldPosition(wp);
      minY = Math.min(minY, wp.y);
      maxY = Math.max(maxY, wp.y);
    });
    if (!isFinite(minY)) {
      const box = new THREE.Box3().setFromObject(body);
      minY = box.min.y; maxY = box.max.y;
    }
    const h = (maxY - minY) || 1.8;
    const target = 1.62 + Math.random() * 0.2;
    body.scale.multiplyScalar(target / (h * 1.03)); // bones stop just short of the scalp
    body.updateMatrixWorld(true);
    // Stand on the floor: lowest bone (toe) sits a few cm above the sole
    let footY = Infinity;
    body.traverse((o) => { if (o.isBone) { o.getWorldPosition(wp); footY = Math.min(footY, wp.y); } });
    if (isFinite(footY)) body.position.y -= footY - 0.02;

    const group = new THREE.Group();
    group.add(body);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.7 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.014;
    shadow.raycast = () => {};
    group.add(shadow);
    // Invisible click target
    const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, target, 10), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.y = target / 2;
    group.add(proxy);

    const mixer = new THREE.AnimationMixer(body);
    const walk = mixer.clipAction(m.walk);
    const idle = mixer.clipAction(m.idle);
    walk.play(); idle.play();
    walk.setEffectiveWeight(1); idle.setEffectiveWeight(0);

    const side = Math.random() < 0.5 ? -1 : 1;
    const v = {
      group, mixer, walk, idle, proxy, height: target, speed: WALK * (0.9 + Math.random() * 0.2),
      pos: new THREE.Vector3(STREET_SPAWN[side < 0 ? 0 : 1].x, 0, STREET_SPAWN[0].z), yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2, path: [], state: 'walk', timer: 0,
      plan: this.itinerary(), exitSide: Math.random() < 0.5 ? -1 : 1, moving: 0, faceTarget: null, bubble: null
    };
    proxy.userData.action = { type: 'visitor', anywhere: true, visitor: v, label: 'Say hi' };
    this.proxies.push(proxy);
    this.clickSet?.add(proxy);
    if (inside) {
      const s = v.plan.shift();
      v.pos.set(s.x, 0, s.z);
      v.state = 'look';
      v.timer = 3 + Math.random() * 4;
      v.faceTarget = s.face;
    }
    group.position.copy(v.pos);
    this.scene.add(group);
    this.list.push(v);
    if (!inside) this.nextLeg(v);
  }

  itinerary() {
    const pool = [...this.spots].sort(() => Math.random() - 0.5);
    const picked = [];
    for (const s of pool) {
      if (picked.length >= 2 + Math.floor(Math.random() * 3)) break;
      if (!picked.some((p) => p.exhibit === s.exhibit)) picked.push(s);
    }
    return picked;
  }

  /** Plan a route from where the visitor stands to their current goal. */
  route(v) {
    const path = findPath(this.graph, { x: v.pos.x, z: v.pos.z }, v.goal, this.ctx.colliders);
    if (!path) return false;
    v.path = path.slice(1);
    v.state = 'walk';
    return true;
  }

  /** Move on to the next exhibit, or head for the exit. Never removes anyone. */
  nextLeg(v) {
    while (v.plan.length) {
      const s = v.plan.shift();
      if (this.blockedStop?.(s.exhibit)) continue; // don't crowd the exhibit the player is viewing
      v.goal = { x: s.x, z: s.z };
      v.goalSpot = s;
      if (this.route(v)) return;
    }
    v.leaving = true;
    v.goalSpot = null;
    const exit = STREET_SPAWN[v.exitSide < 0 ? 0 : 1];
    v.goal = { x: exit.x, z: exit.z };
    if (!this.route(v)) { v.state = 'wait'; v.timer = 1; } // try again shortly
  }

  say(v, text, seconds) {
    v.bubble?.remove();
    const b = document.createElement('div');
    b.className = 'sr-speech';
    b.textContent = text;
    this.root.appendChild(b);
    v.bubble = b;
    v.bubbleTimer = seconds;
  }

  remove(v) {
    this.scene.remove(v.group);
    v.bubble?.remove();
    this.list = this.list.filter((x) => x !== v);
    this.proxies = this.proxies.filter((p) => p !== v.proxy);
    this.clickSet?.delete(v.proxy);
  }

  /** Visitor answers the player: stops, turns to face them, says something useful. */
  talk(v, nearExhibitKind) {
    // Remember what they were doing so they can carry on afterwards
    if (v.state !== 'talk') v.resume = v.state === 'walk' && v.path.length ? 'walk' : v.state === 'look' ? 'look-done' : 'next';
    v.state = 'talk';
    v.timer = 4.5;
    const lines = LINES[nearExhibitKind] || LINES.default;
    this.say(v, lines[Math.floor(Math.random() * lines.length)], 4.5);
  }

  positions() { return this.list.map((v) => v.pos); }

  update(dt) {
    if (!this.started || !this.models) return;
    this.spawnTimer -= dt;
    if (this.list.length < this.max && this.spawnTimer <= 0) {
      this.spawn(this.list.length === 0 && !this.spawnedOnce);
      this.spawnedOnce = true;
      this.spawnTimer = 7 + Math.random() * 9;
    }
    const cam = this.camera.position;
    const tmp = new THREE.Vector3();

    for (const v of [...this.list]) {
      let wantMove = 0;
      if (v.state === 'walk' && v.path.length) {
        const p = v.path[0];
        const dx = p.x - v.pos.x, dz = p.z - v.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.08) {
          v.path.shift();
          if (!v.path.length) {
            if (v.goalSpot) { v.state = 'look'; v.timer = 4 + Math.random() * 5; v.faceTarget = v.goalSpot.face; }
            else if (v.leaving) { this.remove(v); continue; } // reached the lobby side door: gone
            else this.nextLeg(v);
          }
        } else {
          const step = Math.min(d, v.speed * dt);
          const nx = v.pos.x + dx / d * step, nz = v.pos.z + dz / d * step;
          // Yield to the player and to anyone already in the way
          const blockedByPlayer = Math.hypot(nx - cam.x, nz - cam.z) < R + 0.55 && Math.hypot(v.pos.x - cam.x, v.pos.z - cam.z) > Math.hypot(nx - cam.x, nz - cam.z);
          if (v.ghost > 0) v.ghost -= dt;
          const blockedByOther = !(v.ghost > 0) && this.list.some((o) => o !== v && Math.hypot(nx - o.pos.x, nz - o.pos.z) < R * 2 &&
            Math.hypot(nx - o.pos.x, nz - o.pos.z) < Math.hypot(v.pos.x - o.pos.x, v.pos.z - o.pos.z));
          if (!blockedByPlayer && !blockedByOther) {
            v.pos.x = nx; v.pos.z = nz;
            wantMove = 1;
            v.yawTarget = Math.atan2(dx, dz);
            v.stuck = 0;
            v.excused = false;
          } else {
            v.stuck = (v.stuck || 0) + dt;
            if (blockedByPlayer) {
              v.yawTarget = Math.atan2(cam.x - v.pos.x, cam.z - v.pos.z);
              if (v.stuck > 1.5 && !v.excused) { v.excused = true; this.say(v, 'Excuse me 🙂', 2.5); }
            } else if (v.stuck > 3) {
              v.ghost = 1.2; // two visitors face-to-face: let this one squeeze past
              v.stuck = 0;
            }
          }
        }
      } else if (v.state === 'look' || v.state === 'talk') {
        v.timer -= dt;
        const f = v.state === 'talk' ? { x: cam.x, z: cam.z } : v.faceTarget;
        if (f) v.yawTarget = Math.atan2(f.x - v.pos.x, f.z - v.pos.z);
        // Step aside if the player arrives at the exhibit this visitor is blocking
        if (v.state === 'look' && v.goalSpot && this.blockedStop?.(v.goalSpot.exhibit)) v.timer = Math.min(v.timer, 1.2);
        if (v.timer <= 0) {
          v.bubble?.remove(); v.bubble = null;
          const resume = v.state === 'talk' ? v.resume : 'look-done';
          if (resume === 'walk') { if (!this.route(v)) this.nextLeg(v); } // carry on to the same goal
          else this.nextLeg(v);
        }
      } else if (v.state === 'wait' || (v.state === 'walk' && !v.path.length)) {
        // Couldn't plan a route a moment ago: try again (never vanish mid-room)
        v.timer = (v.timer ?? 1) - dt;
        if (v.timer <= 0) { v.timer = 1; if (!this.route(v)) v.state = 'wait'; }
      }

      if (v.bubble && v.bubbleTimer !== undefined && v.state !== 'talk') {
        v.bubbleTimer -= dt;
        if (v.bubbleTimer <= 0) { v.bubble.remove(); v.bubble = null; v.bubbleTimer = undefined; }
      }

      // Smooth turning and walk/idle blend
      if (v.yawTarget !== undefined) {
        const diff = Math.atan2(Math.sin(v.yawTarget - v.yaw), Math.cos(v.yawTarget - v.yaw));
        v.yaw += diff * Math.min(1, dt * 6);
      }
      v.moving += (wantMove - v.moving) * Math.min(1, dt * 8);
      v.walk.setEffectiveWeight(v.moving);
      v.idle.setEffectiveWeight(1 - v.moving);
      v.walk.timeScale = v.speed / this.models.walkSpeed; // feet planted: animation pace = ground speed
      v.mixer.update(dt);
      v.pos.y = groundY(v.pos.z); // walk up/down the entrance steps
      v.group.position.copy(v.pos);
      v.group.rotation.y = v.yaw;

      if (v.bubble) {
        tmp.set(v.pos.x, v.pos.y + v.height + 0.25, v.pos.z).project(this.camera);
        const on = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
        v.bubble.style.opacity = on ? '1' : '0';
        v.bubble.style.transform = `translate(-50%, -100%) translate(${(tmp.x + 1) / 2 * innerWidth}px, ${(1 - tmp.y) / 2 * innerHeight}px)`;
      }
    }
  }
}
