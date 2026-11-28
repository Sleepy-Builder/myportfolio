/**
 * Showroom — back-wall certificate gallery and the reception / contact desk.
 */
import * as THREE from 'three';
import { ROOM } from './room.js';
import { addSpot, mount, wallShadow } from './exhibits.js';
import { wallLettering } from './textures.js';

const FONT = '"Plus Jakarta Sans", "Segoe UI", sans-serif';

function labelTexture(title, issuer, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 220;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f5f0';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#15161a';
  ctx.font = `800 40px ${FONT}`;
  const words = title.split(' ');
  let line = '', y = 34, lines = 0;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > 820 && line) {
      ctx.fillText(lines === 1 ? line + '…' : line, 40, y);
      if (++lines === 2) { line = ''; break; }
      line = w; y += 50;
    } else line = t;
  }
  if (line) ctx.fillText(line, 40, y);
  ctx.fillStyle = '#c2410c';
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText(issuer, 40, 160);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildCertWall(scene, ctx, certificates) {
  const normal = new THREE.Vector3(0, 0, 1);
  const wallZ = ROOM.zBack + 0.004;
  const shown = certificates
    .map((c, index) => ({ c, index }))
    .filter(({ c }) => !c.partOf && (c.image || c.pdf))
    .slice(0, 6);

  const clickables = [];
  const spacing = 2.16;
  const startX = -spacing * (shown.length - 1) / 2;
  const frameMat = ctx.brass; // thin brushed-brass frames (photo ref 5)
  const matMat = new THREE.MeshStandardMaterial({ color: 0xf4f1eb, roughness: 0.9 });
  // Backlit lightbox niche with a white lacquer surround (photo refs 4 & 5)
  const boxGlow = new THREE.MeshStandardMaterial({ color: 0xf7f2e8, emissive: 0xfff1dc, emissiveIntensity: 0.55, roughness: 0.9 });
  const surround = new THREE.MeshStandardMaterial({ color: 0xf7f6f3, roughness: 0.22, envMapIntensity: 1.2 });
  ctx.moodTargets.stripMeshes.push(boxGlow);

  shown.forEach(({ c, index }, i) => {
    const x = startX + i * spacing;
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.36, 0.04), frameMat);
    g.add(frame);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 1.28), matMat);
    mat.position.z = 0.027;
    g.add(mat);
    const tex = ctx.loader.load(c.image);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = ctx.maxAniso;
    const print = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    print.position.z = 0.033;
    g.add(print);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 1.28), new THREE.MeshStandardMaterial({
      color: 0xffffff, metalness: 1, roughness: 0.04, transparent: true, opacity: 0.045, depthWrite: false
    }));
    glass.position.z = 0.039;
    g.add(glass);
    mount(g, new THREE.Vector3(x, 1.8, wallZ + 0.03), normal);
    scene.add(g);

    const glowPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.62), boxGlow);
    glowPanel.position.set(x, 1.8, wallZ + 0.008);
    glowPanel.raycast = () => {};
    scene.add(glowPanel);
    [[2.12, 0.06, 0, 0.84], [2.12, 0.06, 0, -0.84], [0.06, 1.74, -1.03, 0], [0.06, 1.74, 1.03, 0]].forEach(([w, h, dx, dy]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), surround);
      b.position.set(x + dx, 1.8 + dy, wallZ + 0.08);
      b.raycast = () => {};
      scene.add(b);
    });

    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.176),
      new THREE.MeshStandardMaterial({ map: labelTexture(c.title, c.issuer.split('·')[0].trim(), ctx.maxAniso), roughness: 0.8 })
    );
    mount(label, new THREE.Vector3(x - 0.5, 0.74, wallZ + 0.01), normal);
    scene.add(label);

    [frame, print, glass].forEach((o) => { o.userData.action = { type: 'cert', index, label: 'View certificate' }; clickables.push(o); });
  });

  const title = wallLettering([
    { text: 'ACHIEVEMENTS & RECOGNITION', size: 30, weight: 700, color: '#c2410c', spacing: 6, gap: 14 },
    { text: 'Certificates & Credentials', size: 84, weight: 800 }
  ], 1600, 200, ctx.maxAniso, 'center');
  const heading = mount(new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.7),
    new THREE.MeshStandardMaterial({ map: title, transparent: true, roughness: 0.5 })),
  new THREE.Vector3(0, 3.25, wallZ), normal);
  scene.add(heading);
  clickables.push(heading);

  [-4.3, 0, 4.3].forEach((x) => {
    addSpot(scene, ctx.spots, new THREE.Vector3(x, 4.25, ROOM.zBack + 2.2), new THREE.Vector3(x, 1.8, ROOM.zBack), 30, 0.62);
  });

  return {
    stop: {
      id: 'certificates', label: 'Certificates', panel: 'certificates', range: 11,
      target: new THREE.Vector3(0, 2.1, wallZ), normal, fit: { w: 13, h: 3.2, narrowW: 5 }
    },
    clickables
  };
}

export function buildContactDesk(scene, ctx, data) {
  const deskX = 4.85, deskZ = 2.0;
  const normal = new THREE.Vector3(-1, 0, 0);
  const g = new THREE.Group();

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 2.1),
    new THREE.MeshStandardMaterial({ color: 0x1d1e23, roughness: 0.6 }));
  body.position.y = 0.5;
  g.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.045, 2.25), ctx.oakMat);
  top.position.y = 1.022;
  g.add(top);
  const kick = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 2.06),
    new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.5 }));
  kick.position.y = 0.03;
  g.add(kick);

  // Monitor on a brushed-steel stand, facing the visitor
  const screenC = document.createElement('canvas');
  screenC.width = 1280; screenC.height = 740;
  const s = screenC.getContext('2d');
  const grad = s.createLinearGradient(0, 0, 1280, 740);
  grad.addColorStop(0, '#1b1c22'); grad.addColorStop(1, '#3a1d0c');
  s.fillStyle = grad; s.fillRect(0, 0, 1280, 740);
  s.textBaseline = 'top';
  // DrewBot kiosk: status line, greeting bubble, call to action
  s.fillStyle = '#22c55e'; s.beginPath(); s.arc(104, 122, 11, 0, Math.PI * 2); s.fill();
  s.fillStyle = '#fb923c'; s.font = `700 36px ${FONT}`;
  s.fillText('DREWBOT  ·  ONLINE', 130, 104);
  s.fillStyle = 'rgba(255,255,255,0.1)';
  s.beginPath(); s.roundRect(90, 190, 1060, 250, 36); s.fill();
  s.fillStyle = '#fff'; s.font = `800 64px ${FONT}`;
  s.fillText("Hi! I'm DrewBot.", 140, 230);
  s.fillStyle = 'rgba(255,255,255,0.82)'; s.font = `500 38px ${FONT}`;
  s.fillText("Ask me anything about Andrew's", 140, 322);
  s.fillText('projects, skills or availability.', 140, 372);
  s.fillStyle = '#ea580c';
  s.beginPath(); s.roundRect(90, 520, 520, 110, 55); s.fill();
  s.fillStyle = '#fff'; s.font = `800 44px ${FONT}`;
  s.fillText('Tap to chat  →', 150, 553);
  const sTex = new THREE.CanvasTexture(screenC);
  sTex.colorSpace = THREE.SRGBColorSpace;

  const monitor = new THREE.Group();
  const bez = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.56, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.3, metalness: 0.4 }));
  monitor.add(bez);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.52), new THREE.MeshBasicMaterial({ map: sTex, toneMapped: false }));
  scr.position.z = 0.021;
  scr.userData.action = { type: 'drewbot', label: 'Chat with DrewBot' };
  ctx.screens.push(scr.material);
  monitor.add(scr);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.02), ctx.steelMat);
  neck.position.set(0, -0.36, -0.03);
  monitor.add(neck);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.2), ctx.steelMat);
  foot.position.set(0, -0.49, 0.02);
  monitor.add(foot);
  monitor.position.set(-0.05, 1.535, 0);
  monitor.rotation.y = -Math.PI / 2;
  g.add(monitor);

  g.position.set(deskX, 0, deskZ);
  scene.add(g);
  ctx.contactShadow(deskX, deskZ, 1.4, 2.8);

  const letters = wallLettering([
    { text: 'RECEPTION', size: 30, weight: 700, color: '#c2410c', spacing: 6, gap: 16 },
    { text: "Let's talk.", size: 110, weight: 800, gap: 26 },
    { text: data.email, size: 42, weight: 600, gap: 10 },
    { text: data.phone + '  ·  Bontoc, Southern Leyte', size: 36, weight: 500, color: '#4b4f5c' }
  ], 1400, 520, ctx.maxAniso);
  const sign = mount(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.26),
    new THREE.MeshStandardMaterial({ map: letters, transparent: true, roughness: 0.5 })),
  new THREE.Vector3(ROOM.halfW - 0.004, 2.75, deskZ), normal);
  scene.add(sign);

  addSpot(scene, ctx.spots, new THREE.Vector3(5.2, 4.25, deskZ), new THREE.Vector3(ROOM.halfW, 2.6, deskZ), 32, 0.55);
  addSpot(scene, ctx.spots, new THREE.Vector3(3.6, 4.25, deskZ), new THREE.Vector3(deskX, 1.0, deskZ), 40, 0.4);

  ctx.colliders.push({ minX: deskX - 0.9, maxX: ROOM.halfW, minZ: deskZ - 1.5, maxZ: deskZ + 1.5 });

  return {
    stop: {
      id: 'contact', label: 'Contact', panel: 'contact', range: 6,
      target: new THREE.Vector3(ROOM.halfW - 0.2, 2.15, deskZ), normal, fit: { w: 6.2, h: 3.6, narrowW: 3.8 }
    },
    clickables: [body, top, scr, bez, sign]
  };
}
