/**
 * Showroom — texture helpers
 * Loads the Poly Haven PBR sets and draws wall lettering / placards onto canvases
 * so all signage renders with the site's real font (Plus Jakarta Sans).
 */
import * as THREE from 'three';

const FONT = '"Plus Jakarta Sans", "Segoe UI", sans-serif';

export async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load(`800 120px ${FONT}`),
      document.fonts.load(`600 60px ${FONT}`),
      document.fonts.load(`400 40px ${FONT}`)
    ]);
  } catch (e) { /* fall back to system font */ }
}

/** Load a Poly Haven texture set (diffuse / nor_gl / rough) with tiling. */
export function loadPBR(loader, base, repeat, maxAniso, { diffuse = true } = {}) {
  const set = {};
  const maps = diffuse ? ['diffuse', 'nor_gl', 'rough'] : ['nor_gl', 'rough'];
  maps.forEach((m) => {
    const tex = loader.load(`assets/showroom/${base}_${m}.jpg`, (t) => {
      (t.userData.clones || []).forEach((c) => { c.needsUpdate = true; });
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.anisotropy = maxAniso;
    if (m === 'diffuse') tex.colorSpace = THREE.SRGBColorSpace;
    set[m] = tex;
  });
  return set;
}

/** Image texture cropped to fill a target aspect ratio (like CSS object-fit: cover). */
export function coverTexture(loader, url, targetAspect, maxAniso) {
  const tex = loader.load(url, (t) => {
    const img = t.image;
    const aspect = img.width / img.height;
    if (aspect > targetAspect) {
      t.repeat.set(targetAspect / aspect, 1);
      t.offset.set((1 - t.repeat.x) / 2, 0);
    } else {
      t.repeat.set(1, aspect / targetAspect);
      t.offset.set(0, (1 - t.repeat.y) / 2);
    }
    t.needsUpdate = true;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finish(canvas, maxAniso) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Word-wrap helper; returns the y after the last line. */
function wrap(ctx, text, x, y, maxW, lineH) {
  const words = String(text).split(/\s+/);
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = w;
      y += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y);
  return y + lineH;
}

/**
 * Vinyl wall lettering: transparent background, ink only.
 * lines: [{ text, size, weight, color, gap, spacing, wrap }]
 */
export function wallLettering(lines, w, h, maxAniso, align = 'left') {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.textBaseline = 'top';
  ctx.textAlign = align;
  const x = align === 'center' ? w / 2 : 0;
  let y = 0;
  for (const l of lines) {
    ctx.font = `${l.weight || 700} ${l.size}px ${FONT}`;
    ctx.fillStyle = l.color || '#1b1c22';
    if ('letterSpacing' in ctx) ctx.letterSpacing = (l.spacing || 0) + 'px';
    if (l.rule) {
      ctx.fillRect(align === 'center' ? x - l.rule / 2 : x, y, l.rule, l.size);
      y += l.size + (l.gap || 0);
      continue;
    }
    if (l.wrap) {
      y = wrap(ctx, l.text, x, y, w, l.size * 1.45) + (l.gap || 0) - l.size * 1.45;
    } else {
      ctx.fillText(l.text, x, y);
      y += l.size * 1.12;
    }
    y += l.gap || 0;
  }
  return finish(c, maxAniso);
}

/** Museum placard: printed card with title, role, description and stack. */
export function placard({ kicker, title, body, footer }, maxAniso) {
  const W = 1000, H = 700;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f5f0';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'top';
  const pad = 64;
  ctx.fillStyle = '#c2410c';
  ctx.font = `700 30px ${FONT}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillText(String(kicker || '').toUpperCase(), pad, pad);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.fillStyle = '#15161a';
  ctx.font = `800 56px ${FONT}`;
  let y = wrap(ctx, title, pad, pad + 56, W - pad * 2, 64);
  ctx.fillStyle = '#4b4f5c';
  ctx.font = `400 32px ${FONT}`;
  y = wrap(ctx, body, pad, y + 14, W - pad * 2, 46);
  if (footer) {
    ctx.fillStyle = '#15161a';
    ctx.fillRect(pad, H - pad - 64, W - pad * 2, 2);
    ctx.font = `600 26px ${FONT}`;
    ctx.fillText(footer, pad, H - pad - 40);
  }
  return finish(c, maxAniso);
}

/** Title slide for an exhibit that has no screenshot. */
export function titleSlide(kicker, title, sub, maxAniso) {
  const W = 1600, H = 900;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#1b1c22');
  g.addColorStop(1, '#2a1a10');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#fb923c';
  ctx.font = `700 38px ${FONT}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '5px';
  ctx.fillText(kicker.toUpperCase(), 120, 250);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 96px ${FONT}`;
  const y = wrap(ctx, title, 120, 320, W - 240, 108);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = `400 40px ${FONT}`;
  wrap(ctx, sub, 120, y + 30, W - 240, 58);
  return finish(c, maxAniso);
}

/** Soft rectangular shadow a wall-mounted object casts on the wall behind it. */
let rectShadow = null;
export function wallShadowTexture() {
  if (rectShadow) return rectShadow;
  const c = makeCanvas(512, 320);
  const ctx = c.getContext('2d');
  ctx.filter = 'blur(26px)';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(70, 70, 372, 190);
  rectShadow = new THREE.CanvasTexture(c);
  return rectShadow;
}

/** Soft radial contact shadow (the dark halo real objects leave on a floor). */
export function contactShadowTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
