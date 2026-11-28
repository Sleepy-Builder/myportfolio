/**
 * Showroom — interactive Experience & Skills installation
 * Every skill is a mounted acrylic tile with its real logo. Tiles slide off the
 * wall when hovered, flip over to show details when clicked, light up by
 * category, and ripple on arrival. A DOM card offers "Ask DrewBot" and links to
 * the projects that genuinely use the skill.
 */
import * as THREE from 'three';
import { ROOM } from './room.js';
import { wallLettering } from './textures.js';

const FONT = '"Plus Jakarta Sans", "Segoe UI", sans-serif';
const TILE = 0.36;
const PITCH_X = 0.46;
const ROW_Y = [2.5, 1.94, 1.38];

// Data in skills-data.js is shortened for the page cards; spell names out for the wall.
const FULL = {
  'Project Man...': 'Project Management', 'Franchise O...': 'Franchise Operations',
  'Inventory C...': 'Inventory Control', 'E-Commer...': 'E-Commerce', 'Digital Prod...': 'Digital Products',
  'AI-Assisted...': 'AI-Assisted Development', 'Team Leade...': 'Team Leadership',
  'Analytical ...': 'Analytical Thinking', 'Problem So...': 'Problem Solving', 'Time Manag...': 'Time Management',
  'Enterprise & ..': 'Enterprise & OOP', 'Automation & ..': 'Automation', 'Server Backe..': 'Server Backend',
  'MVC Framew..': 'MVC Framework', 'Responsive D..': 'Responsive Design', 'Photo & Graphi..': 'Photo & Graphics',
  'Cloud Workflo..': 'Cloud Workflows', 'WaterWatch GI..': 'WaterWatch GIS', 'Stock & Logisti..': 'Stock & Logistics',
  'Online Storefro..': 'Online Storefronts', 'Sales & Distrib..': 'Sales & Distribution',
  'Rapid Prototyp..': 'Rapid Prototyping', 'Teamwork & Sy..': 'Teamwork', 'Punctual & Reli..': 'Punctual & Reliable',
  'Adaptable & R..': 'Adaptable'
};
const full = (s) => FULL[s] || s;

const ACCENT = {
  'icon-accent-teal': '#0d9488', 'icon-accent-orange': '#ea580c', 'icon-accent-cyan': '#0891b2',
  'icon-accent-indigo': '#4f46e5', 'icon-accent-amber': '#d97706', 'icon-accent-emerald': '#059669',
  'icon-accent-terracotta': '#c2410c', 'icon-accent-violet': '#7c3aed', 'icon-accent-blue': '#2563eb',
  'icon-accent-purple': '#9333ea'
};

const CATEGORIES = [
  { key: 'languages', label: 'Languages & Frameworks', row: 0, col: 0 },
  { key: 'databasesAndTools', label: 'Data, Tools & GIS', row: 1, col: 0 },
  { key: 'creative', label: 'Creative & Media', row: 1, col: 6 },
  { key: 'operations', label: 'Business Operations', row: 2, col: 0 },
  { key: 'competencies', label: 'Ways of Working', row: 2, col: 5 }
];

/** Only links that are factually true from the portfolio data. Values are project indexes. */
function usedIn(name) {
  const webSites = [0, 1, 2, 3, 4];
  if (['HTML5', 'CSS3', 'JavaScript'].includes(name)) return { note: 'Used across all five live websites', projects: webSites };
  if (name === 'Git & GitHub') return { note: 'Source code for these is public on GitHub', projects: [1, 2, 3, 4] };
  if (name === 'GIS Mapping' || name === 'Project Management') return { note: 'Applied as Project Manager of WaterWatch', projects: [0] };
  if (['Franchise Operations', 'Inventory Control', 'E-Commerce', 'Digital Products'].includes(name)) {
    return { note: 'Hands-on business experience', projects: [5] };
  }
  return null;
}

/** Turn a devicon class into a drawable glyph (font character + brand colour). */
function deviconGlyph(iconClass) {
  const i = document.createElement('i');
  i.className = iconClass;
  i.style.cssText = 'position:absolute;left:-9999px;font-size:64px';
  document.body.appendChild(i);
  const cs = getComputedStyle(i, '::before');
  const raw = cs.content || '';
  const color = getComputedStyle(i).color;
  i.remove();
  const ch = raw.replace(/^["']|["']$/g, '');
  return ch && ch !== 'none' ? { ch, color } : null;
}

function svgImage(svg, color) {
  return new Promise((resolve) => {
    let s = svg.replace(/currentColor/g, color).replace(/width="\d+"/, 'width="220"').replace(/height="\d+"/, 'height="220"');
    // A standalone SVG image needs its namespace (inline page SVGs don't)
    if (!/xmlns=/.test(s)) s = s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  });
}

function canvasTex(c, maxAniso) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

function fitText(ctx, text, maxW, size, weight) {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 18);
}

/** Front face: white print with logo, name and specialty. */
function frontFace(skill, maxAniso) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const tex = canvasTex(c, maxAniso);
  const draw = (iconDraw) => {
    g.fillStyle = '#fbfaf7';
    g.fillRect(0, 0, 512, 512);
    iconDraw?.();
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#15161a';
    fitText(g, skill.name, 460, 64, 800);
    g.fillText(skill.name, 256, 398);
    g.fillStyle = '#5b5f6a';
    fitText(g, skill.level, 460, 36, 600);
    g.fillText(skill.level, 256, 452);
    tex.needsUpdate = true;
  };
  draw();
  const glyph = skill.icon ? deviconGlyph(skill.icon) : null;
  if (glyph) {
    document.fonts.load('210px devicon').then(() => draw(() => {
      g.font = '210px devicon';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = glyph.color && glyph.color !== 'rgb(0, 0, 0)' ? glyph.color : '#15161a';
      g.fillText(glyph.ch, 256, 175);
    })).catch(() => {});
  } else if (skill.svg) {
    svgImage(skill.svg, ACCENT[skill.accentClass] || '#ea580c').then((img) => {
      if (img) draw(() => g.drawImage(img, 256 - 105, 175 - 105, 210, 210));
    });
  }
  return tex;
}

/** Back face: dark card with category, specialty and where it's been used. */
function backFace(skill, catLabel, maxAniso) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#17181d';
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#fb923c';
  g.font = `700 26px ${FONT}`;
  g.fillText(catLabel.toUpperCase(), 40, 80);
  g.fillStyle = '#ffffff';
  fitText(g, skill.name, 430, 56, 800);
  g.fillText(skill.name, 40, 160);
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.font = `500 30px ${FONT}`;
  g.fillText(skill.level, 40, 214);
  const u = usedIn(skill.name);
  g.fillStyle = 'rgba(255,255,255,0.14)';
  g.fillRect(40, 270, 432, 2);
  g.fillStyle = u ? '#ffffff' : 'rgba(255,255,255,0.7)';
  g.font = `600 27px ${FONT}`;
  const lines = u ? [u.note] : ['Ask DrewBot how Andrew', 'uses this skill'];
  lines.forEach((l, i) => g.fillText(l, 40, 330 + i * 40));
  g.fillStyle = '#ea580c';
  g.font = `700 26px ${FONT}`;
  g.fillText('Details on the card  →', 40, 452);
  return canvasTex(c, maxAniso);
}

const ease = (t) => t * t * (3 - 2 * t);

export function buildSkillsWall(scene, ctx, skillsData, z) {
  const wallX = -ROOM.halfW;
  const normal = new THREE.Vector3(1, 0, 0);
  const along = new THREE.Vector3(0, 0, -1);           // the viewer's "right" on the left wall
  const origin = new THREE.Vector3(wallX, 0, z);
  const startOffset = -PITCH_X * 4.5;                    // 10 columns centred on z
  const tiles = [];
  const clickables = [];
  const faceQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);

  const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xf2f0ec, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
  const bodyGeo = new THREE.BoxGeometry(TILE, TILE, 0.04);
  const faceGeo = new THREE.PlaneGeometry(TILE - 0.012, TILE - 0.012);

  // Steel standoffs behind every tile (instanced: one draw call)
  const total = CATEGORIES.reduce((n, c) => n + (skillsData[c.key] || []).length, 0);
  const standoffs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 10), ctx.steelMat, total * 4);
  standoffs.raycast = () => {};
  let si = 0;
  const m4 = new THREE.Matrix4();
  const rotStand = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);

  CATEGORIES.forEach((cat) => {
    (skillsData[cat.key] || []).forEach((raw, k) => {
      const skill = { ...raw, name: full(raw.name), level: full(raw.level) };
      const col = cat.col + k;
      const y = ROW_Y[cat.row];
      const base = origin.clone().addScaledVector(along, startOffset + col * PITCH_X).setY(y);

      const group = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const frontMat = new THREE.MeshStandardMaterial({ map: frontFace(skill, ctx.maxAniso), roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0 });
      frontMat.emissiveMap = frontMat.map;
      const front = new THREE.Mesh(faceGeo, frontMat);
      front.position.z = 0.025; // clear of the tile body (0.02)
      const back = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ map: backFace(skill, cat.label, ctx.maxAniso), roughness: 0.5 }));
      back.position.z = -0.025;
      back.rotation.y = Math.PI;
      group.add(body, front, back);
      group.quaternion.copy(faceQuat);
      group.position.copy(base).addScaledVector(normal, 0.05);
      scene.add(group);

      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
        const p = base.clone().addScaledVector(along, a * 0.12).add(new THREE.Vector3(0, b * 0.12, 0)).addScaledVector(normal, 0.025);
        m4.compose(p, rotStand, new THREE.Vector3(1, 1, 1));
        standoffs.setMatrixAt(si++, m4);
      });

      const tile = { skill, cat: cat.key, catLabel: cat.label, group, frontMat, base, col, row: cat.row, hover: 0, flip: 0, flipTarget: 0, glow: 0, dim: 0, pop: 0 };
      [body, front, back].forEach((o) => {
        o.userData.action = { type: 'skill', tile, label: skill.name + ' — click to flip' };
        clickables.push(o);
      });
      tiles.push(tile);
    });

    // Clickable category label above the group's first tile
    const tex = wallLettering([{ text: cat.label.toUpperCase(), size: 30, weight: 800, color: '#c2410c', spacing: 4 }], 700, 40, ctx.maxAniso);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.1), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5 }));
    const lp = origin.clone().addScaledVector(along, startOffset + cat.col * PITCH_X - TILE / 2 + 0.875).setY(ROW_Y[cat.row] + TILE / 2 + 0.09);
    label.position.copy(lp).addScaledVector(normal, 0.01);
    label.quaternion.copy(faceQuat);
    label.userData.action = { type: 'skillCat', cat: cat.key, label: 'Highlight ' + cat.label };
    scene.add(label);
    clickables.push(label);
  });
  standoffs.instanceMatrix.needsUpdate = true;
  scene.add(standoffs);

  // Heading
  const heading = wallLettering([
    { text: 'TECHNICAL STACK & PRACTICE', size: 30, weight: 700, color: '#c2410c', spacing: 6, gap: 12 },
    { text: 'Experience & Skills', size: 92, weight: 800 }
  ], 1600, 170, ctx.maxAniso);
  const head = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.49), new THREE.MeshStandardMaterial({ map: heading, transparent: true, roughness: 0.5 }));
  head.position.copy(origin).addScaledVector(along, startOffset - TILE / 2 + 2.3).setY(3.22).addScaledVector(normal, 0.01);
  head.quaternion.copy(faceQuat);
  scene.add(head);
  clickables.push(head);

  /* ---------------- behaviour ---------------- */
  let hovered = null;
  let flipped = null;
  let activeCat = null;
  let wasHere = false;
  let card = null;

  function closeCard() { card?.remove(); card = null; }

  function showCard(tile, on) {
    closeCard();
    const s = tile.skill;
    const u = usedIn(s.name);
    card = document.createElement('div');
    // Open on the side of the screen away from the flipped tile, so the tile stays visible
    card.className = 'sr-skill-card' + (on.isRightHalf?.(tile.group.position) ? ' sr-skill-card--left' : '');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', s.name);
    const links = u ? u.projects.map((i) => {
      const p = on.projects[i];
      return p ? `<button type="button" data-project="${i}">${p.short || p.title} →</button>` : '';
    }).join('') : '';
    card.innerHTML = `
      <button type="button" class="sr-skill-close" aria-label="Close">&times;</button>
      <span class="sr-skill-kicker">${tile.catLabel}</span>
      <h3>${s.name}</h3>
      <p class="sr-skill-level">${s.level}</p>
      ${u ? `<p class="sr-skill-note">${u.note}</p><div class="sr-skill-links">${links}</div>` : ''}
      <button type="button" class="btn btn-primary sr-skill-ask">Ask DrewBot about ${s.name}</button>`;
    card.querySelector('.sr-skill-close').addEventListener('click', () => api.unflip());
    card.querySelector('.sr-skill-ask').addEventListener('click', () => on.ask(`What experience does Andrew have with ${s.name}?`));
    card.querySelectorAll('[data-project]').forEach((b) => b.addEventListener('click', () => {
      api.unflip();
      on.goToProject(Number(b.dataset.project));
    }));
    on.root.appendChild(card);
  }

  const api = {
    clickables,
    stop: {
      id: 'skills', label: 'Experience & Skills', panel: 'skills',
      target: origin.clone().setY(2.05).addScaledVector(normal, 0.05),
      normal, fit: { w: 5.3, h: 2.7, narrowW: 3.2 }
    },
    setHover(obj) {
      const a = obj?.userData?.action;
      hovered = a?.type === 'skill' ? a.tile : null;
    },
    action(a, on) {
      if (a.type === 'skillCat') {
        activeCat = activeCat === a.cat ? null : a.cat;
        return true;
      }
      if (a.type !== 'skill') return false;
      if (flipped === a.tile) { api.unflip(); return true; }
      if (flipped) flipped.flipTarget = 0;
      flipped = a.tile;
      flipped.flipTarget = 1;
      showCard(flipped, on);
      return true;
    },
    unflip() {
      if (flipped) flipped.flipTarget = 0;
      flipped = null;
      closeCard();
    },
    leave() { api.unflip(); activeCat = null; },
    update(dt, here, time) {
      if (here && !wasHere) tiles.forEach((t) => { t.pop = -(t.col * 0.06 + t.row * 0.1); }); // arrival ripple
      wasHere = here;
      const k = 1 - Math.exp(-dt * 10);
      for (const t of tiles) {
        const isHover = t === hovered;
        t.hover += ((isHover ? 1 : 0) - t.hover) * k;
        t.flip += (t.flipTarget - t.flip) * (1 - Math.exp(-dt * 6));
        const dimTarget = activeCat && t.cat !== activeCat ? 1 : 0;
        t.dim += (dimTarget - t.dim) * k;
        let ripple = 0;
        if (t.pop < 1.2) {
          t.pop += dt * 1.6;
          const p = THREE.MathUtils.clamp(t.pop, 0, 1);
          ripple = Math.sin(p * Math.PI);
        }
        const on = activeCat === t.cat ? 1 : 0;
        const lift = 0.05 + 0.07 * Math.max(t.hover, t.flip) + 0.04 * ripple + 0.11 * on - 0.03 * t.dim;
        // Highlighted group grows a little, the rest shrinks back toward the wall
        t.group.scale.setScalar(1 + 0.08 * on - 0.06 * t.dim);
        t.group.position.copy(t.base).addScaledVector(normal, lift);
        const fl = ease(THREE.MathUtils.clamp(t.flip, 0, 1));
        t.group.quaternion.copy(faceQuat).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), fl * Math.PI));
        // subtle tilt toward the visitor on hover
        t.group.rotateX(-0.08 * t.hover * (1 - fl));
        const glow = 0.18 * t.hover + 0.22 * ripple + 0.3 * on;
        t.frontMat.emissiveIntensity = glow;
        t.frontMat.color.setScalar(1 - 0.88 * t.dim);
      }
    }
  };
  return api;
}
