/**
 * Showroom — exhibits
 * Builds every display in the hall from the portfolio data and returns the
 * tour stops plus the clickable objects that belong to each stop.
 */
import * as THREE from 'three';
import { ROOM } from './room.js';
import { coverTexture, wallLettering, placard, titleSlide, wallShadowTexture } from './textures.js';
import { buildCertWall, buildContactDesk } from './exhibits-wall.js';
import { buildSkillsWall } from './skills-wall.js';

const UP = new THREE.Vector3(0, 1, 0);

export function addSpot(scene, spots, from, to, intensity, angle = 0.45) {
  const spot = new THREE.SpotLight(0xfff0dc, intensity, 0, angle, 0.55, 2);
  spot.position.copy(from);
  spot.target.position.copy(to);
  scene.add(spot, spot.target);
  spot.userData.base = intensity;
  spots.push(spot);

  // Visible track-light fixture pointing at the exhibit
  const can = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.07, 0.2, 20),
    new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.45, metalness: 0.6 })
  );
  can.position.copy(from);
  const dir = new THREE.Vector3().subVectors(to, from).normalize();
  can.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  scene.add(can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), new THREE.MeshBasicMaterial({ color: 0xfff6e8 }));
  lens.position.copy(from).addScaledVector(dir, 0.108); // clear of the can's end cap
  lens.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().negate());
  scene.add(lens);
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, ROOM.height - from.y, 8),
    new THREE.MeshStandardMaterial({ color: 0x141416 })
  );
  stem.position.set(from.x, (ROOM.height + from.y) / 2, from.z);
  scene.add(stem);
  return spot;
}

/** Wall-mounted object: places `obj` flat on a wall facing `normal`. */
export function mount(obj, pos, normal) {
  obj.position.copy(pos);
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  return obj;
}

function plane(w, h, mat) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

/** Blurred drop shadow on the wall behind a mounted object (light comes from above). */
export function wallShadow(scene, center, normal, w, h, strength = 1) {
  const m = new THREE.MeshBasicMaterial({
    map: wallShadowTexture(), transparent: true, depthWrite: false, opacity: strength
  });
  const s = plane(w * 1.38, h * 1.68, m);
  mount(s, center.clone().setY(center.y - h * 0.08).addScaledVector(normal, 0.006), normal);
  s.raycast = () => {};
  scene.add(s);
  return s;
}

function buildWelcome(scene, ctx, data, spots) {
  const P = ROOM.partition;
  const faceZ = P.z + P.d / 2;
  const normal = new THREE.Vector3(0, 0, 1);
  const group = new THREE.Group();

  // Framed portrait print: oak frame, museum mat, the photo itself
  const frameW = 1.3, frameH = 1.56;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameH, 0.05), ctx.oakMat);
  frame.position.set(-1.65, 1.78, faceZ + 0.025);
  group.add(frame);
  const mat = plane(frameW - 0.1, frameH - 0.1, new THREE.MeshStandardMaterial({ color: 0xece8e1, roughness: 0.9 }));
  mat.position.set(-1.65, 1.78, faceZ + 0.058);
  group.add(mat);
  const photoTex = ctx.loader.load('assets/portrait-cutout.png');
  photoTex.colorSpace = THREE.SRGBColorSpace;
  photoTex.anisotropy = ctx.maxAniso;
  const photo = plane(0.98, 1.15, new THREE.MeshStandardMaterial({ map: photoTex, transparent: true, roughness: 0.75 }));
  photo.position.set(-1.65, 1.74, faceZ + 0.064);
  group.add(photo);
  // Glass glazing over the print (catches real reflections of the HDRI)
  const glass = plane(frameW - 0.1, frameH - 0.1, new THREE.MeshStandardMaterial({
    color: 0xffffff, metalness: 1, roughness: 0.04, transparent: true, opacity: 0.1, depthWrite: false
  }));
  glass.position.set(-1.65, 1.78, faceZ + 0.07);
  glass.raycast = () => {};
  group.add(glass);

  // White vinyl lettering
  const [first, ...rest] = data.name.split(' ').reverse();
  const firstNames = rest.reverse().join(' ');
  const letters = wallLettering([
    { text: 'WELCOME TO THE SHOWROOM OF', size: 34, weight: 700, color: '#fb923c', spacing: 6, gap: 26 },
    { text: firstNames, size: 150, weight: 800, color: '#ffffff' },
    { text: first, size: 150, weight: 800, color: '#fb923c', gap: 34 },
    { rule: 120, size: 6, color: '#ffffff', gap: 34 },
    { text: data.role, size: 50, weight: 700, color: '#ffffff', gap: 16 },
    { text: 'Southern Leyte State University · BSIT · Class of 2027', size: 34, weight: 500, color: 'rgba(255,255,255,0.72)' }
  ], 1400, 760, ctx.maxAniso);
  const lettering = plane(2.8, 1.52, new THREE.MeshStandardMaterial({ map: letters, transparent: true, roughness: 0.4 }));
  lettering.position.set(1.35, 1.85, faceZ + 0.01);
  group.add(lettering);
  scene.add(group);

  addSpot(scene, spots, new THREE.Vector3(-1.65, 4.25, -0.4), new THREE.Vector3(-1.65, 1.7, faceZ), 48, 0.38);
  addSpot(scene, spots, new THREE.Vector3(1.35, 4.25, -0.4), new THREE.Vector3(1.35, 1.85, faceZ), 42, 0.45);

  return {
    stop: {
      id: 'welcome', label: 'Welcome', panel: 'services',
      target: new THREE.Vector3(0, 1.8, faceZ), normal, fit: { w: 5.6, h: 2.3, narrowW: 5.2 }
    },
    clickables: [frame, photo, lettering]
  };
}

/**
 * White lacquer portal booth (photo ref 6): two side fins and a top beam
 * standing out from the wall, a charcoal back wall behind the screen, and an
 * LED strip in the beam washing the booth with light.
 */
let lacquer = null;
function buildBooth(scene, ctx, wallPoint, normal, along) {
  const W = 4.6, D = 1.55, H = 3.1, T = 0.14;
  lacquer ||= new THREE.MeshPhysicalMaterial({ color: 0xf7f6f3, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.15 });
  const g = new THREE.Group();
  const add = (geo, mat, x, y, zz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); g.add(m); return m; };
  // Group space: x = along the wall, y = up, z = out into the room
  add(new THREE.BoxGeometry(T, H, D), lacquer, -W / 2, H / 2, D / 2);
  add(new THREE.BoxGeometry(T, H, D), lacquer, W / 2, H / 2, D / 2);
  add(new THREE.BoxGeometry(W + T, 0.18, D), lacquer, 0, H + 0.09, D / 2);
  const back = add(new THREE.PlaneGeometry(W - T, H), new THREE.MeshStandardMaterial({ color: 0x26272b, roughness: 0.8 }), 0, H / 2, 0.009);
  back.raycast = () => {};
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xfff4e6 });
  add(new THREE.BoxGeometry(W - T - 0.1, 0.012, 0.04), ledMat, 0, H - 0.006, D - 0.08);
  ctx.moodTargets.stripMeshes.push(ledMat);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  g.position.copy(wallPoint);
  scene.add(g);

  const led = new THREE.RectAreaLight(0xfff1e0, 2.4, W - 0.4, 0.5);
  led.position.copy(wallPoint).addScaledVector(normal, D - 0.25).setY(H - 0.02);
  led.lookAt(led.position.clone().add(new THREE.Vector3(0, -1, 0)).addScaledVector(normal, -0.6));
  led.userData.base = 2.4;
  scene.add(led);
  ctx.moodTargets.strips.push(led);

  // Side fins are solid: keep people out of them
  [-1, 1].forEach((s) => {
    const a = wallPoint.clone().addScaledVector(along, s * W / 2);
    const b = a.clone().addScaledVector(normal, D);
    ctx.colliders.push({
      minX: Math.min(a.x, b.x) - 0.12, maxX: Math.max(a.x, b.x) + 0.12,
      minZ: Math.min(a.z, b.z) - 0.12, maxZ: Math.max(a.z, b.z) + 0.12
    });
  });
}

function buildProject(scene, ctx, project, i, side, z) {
  const wallX = side * ROOM.halfW;
  const normal = new THREE.Vector3(-side, 0, 0);
  const along = new THREE.Vector3().crossVectors(UP, normal).normalize(); // wall's "right"
  const center = new THREE.Vector3(wallX, 1.78, z).addScaledVector(normal, 0.04);
  const group = new THREE.Group();

  // Commercial display: glossy black bezel, emissive panel, glass
  const SW = 2.4, SH = 1.35;
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(SW + 0.08, SH + 0.08, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.25, metalness: 0.3 })
  );
  group.add(bezel);
  const tex = project.image
    ? coverTexture(ctx.loader, project.image, SW / SH, ctx.maxAniso)
    : titleSlide('Business operations', 'E-Commerce, Franchising & Inventory',
      'Online selling, digital product sales, franchising and inventory management.', ctx.maxAniso);
  const screen = plane(SW, SH, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.material.color.setScalar(0.92);
  screen.position.z = 0.037; // clear of the bezel's front face (0.03)
  group.add(screen);
  ctx.screens.push(screen.material);
  const isLive = /^https?:/.test(project.url || '');
  if (isLive) screen.userData.action = { type: 'live', label: 'Try the live site' };
  const glass = plane(SW, SH, new THREE.MeshStandardMaterial({
    color: 0xffffff, metalness: 1, roughness: 0.06, transparent: true, opacity: 0.08, depthWrite: false
  }));
  glass.position.z = 0.043;
  glass.raycast = () => {};
  group.add(glass);
  mount(group, center, normal);
  scene.add(group);
  wallShadow(scene, center.clone().addScaledVector(normal, -0.04), normal, SW + 0.08, SH + 0.08, 0.85);

  // Screen light spilling onto the wall and floor
  const spill = new THREE.RectAreaLight(0xcfd8ff, 1.4, SW, SH);
  spill.position.copy(center).addScaledVector(normal, 0.05);
  spill.lookAt(spill.position.clone().add(normal));
  scene.add(spill);
  ctx.spills.push(spill);

  buildBooth(scene, ctx, new THREE.Vector3(wallX, 0, z), normal, along);

  // Printed placard beside the screen
  const name = project.short || String(project.title).split('|')[0].trim();
  const card = plane(0.5, 0.35, new THREE.MeshStandardMaterial({
    map: placard({
      kicker: project.badge || 'Project',
      title: name,
      body: project.subtitle || '',
      footer: project.tag
    }, ctx.maxAniso),
    roughness: 0.8
  }));
  mount(card, center.clone().addScaledVector(along, 1.72).setY(1.38).addScaledVector(normal, 0.016), normal);
  scene.add(card);

  addSpot(scene, ctx.spots,
    new THREE.Vector3(wallX, 4.25, z).addScaledVector(normal, 1.6).addScaledVector(along, 1.72),
    card.position.clone(), 26, 0.22);

  return {
    stop: {
      id: 'project-' + i,
      label: name,
      panel: 'project:' + i,
      target: center.clone().addScaledVector(along, 0.25),
      narrowTarget: center.clone(),
      normal, fit: { w: 4.7, h: 2.5, narrowW: 2.7 },
      live: isLive ? {
        url: project.url,
        center: center.clone().addScaledVector(normal, 0.04),
        quaternion: group.quaternion.clone(),
        w: SW, h: SH
      } : null
    },
    clickables: [bezel, screen, card]
  };
}

function buildLetterWall(scene, ctx, side, z, lines, id, label, panel) {
  const wallX = side * ROOM.halfW;
  const normal = new THREE.Vector3(-side, 0, 0);
  const pos = new THREE.Vector3(wallX, 1.82, z).addScaledVector(normal, 0.01);
  const tex = wallLettering(lines, 1600, 900, ctx.maxAniso);
  const mesh = mount(plane(4.4, 2.475, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5 })), pos, normal);
  scene.add(mesh);
  addSpot(scene, ctx.spots, new THREE.Vector3(wallX, 4.25, z).addScaledVector(normal, 1.8), pos.clone().setY(2.1), 30, 0.62);
  return {
    stop: { id, label, panel, target: pos.clone(), normal, fit: { w: 5.4, h: 3.3 } },
    clickables: [mesh]
  };
}

export function buildExhibits(scene, ctx, data, skills) {
  const stops = [];
  const clickables = [];
  const exhibits = [];
  // Build one exhibit and record which lights/screens belong to it (for proximity wake-up)
  const add = (build) => {
    const s0 = ctx.spots.length;
    ctx.screens = [];
    ctx.spills = [];
    const res = build();
    const idx = stops.length;
    stops.push(res.stop);
    res.clickables.forEach((o) => { o.userData.stop = idx; clickables.push(o); });
    exhibits.push({
      stop: idx, center: res.stop.target.clone(), range: res.stop.range || 7.5,
      spots: ctx.spots.slice(s0), screens: ctx.screens, spills: ctx.spills
    });
    return res;
  };

  add(() => buildWelcome(scene, ctx, data, ctx.spots));

  const slots = [[-1, -9], [1, -9], [-1, -15], [1, -15], [-1, -21], [1, -21]];
  data.projects.slice(0, 6).forEach((p, i) => add(() => buildProject(scene, ctx, p, i, slots[i][0], slots[i][1])));

  // Interactive skills installation: mounted tiles that pop, flip and light up
  let skillsWall = null;
  add(() => {
    skillsWall = buildSkillsWall(scene, ctx, skills, -27);
    [-1.3, 1.3].forEach((dz) => addSpot(scene, ctx.spots,
      new THREE.Vector3(-ROOM.halfW + 1.9, 4.25, -27 + dz), new THREE.Vector3(-ROOM.halfW, 2.0, -27 + dz), 24, 0.55));
    return skillsWall;
  });

  add(() => buildLetterWall(scene, ctx, 1, -27, [
    { text: 'EDUCATION & BACKGROUND', size: 30, weight: 700, color: '#c2410c', spacing: 6, gap: 18 },
    { text: 'Southern Leyte', size: 96, weight: 800 },
    { text: 'State University', size: 96, weight: 800, gap: 60 },
    { text: 'BS Information Technology · Fourth Year · Expected graduation 2027', size: 44, weight: 600, wrap: true, gap: 44 },
    { text: 'GWA 1.403  (1.00 = highest)', size: 60, weight: 800, color: '#c2410c', gap: 48 },
    { text: 'Bontoc, Southern Leyte · Open to remote and on-site roles', size: 36, weight: 500, color: '#4b4f5c', wrap: true }
  ], 'education', 'Education', 'about'));

  add(() => buildCertWall(scene, ctx, data.certificates));
  add(() => buildContactDesk(scene, ctx, data));

  return { stops, clickables, exhibits, skillsWall };
}
