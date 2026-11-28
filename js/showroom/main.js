/**
 * Showroom — entry point
 * Physically based renderer lit by a real photographed HDRI (Poly Haven, CC0),
 * day/evening mood tied to the site's theme switch, and a Showroom / Page view toggle.
 */
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { buildRoom, ROOM } from './room.js';
import { buildExhibits } from './exhibits.js';
import { Navigator } from './navigation.js';
import { ShowroomUI } from './ui.js';
import { buildFurniture } from './furniture.js';
import { buildEntrance } from './entrance.js';
import { buildDecor } from './decor.js';
import { Life } from './life.js';
import { LiveScreen } from './live-screen.js';
import { Visitors } from './people.js';

/** Where visitors stand to look at each exhibit: off to the side, so they don't block the player's view. */
function visitorSpots(stops) {
  const up = new THREE.Vector3(0, 1, 0);
  const spots = [];
  stops.forEach((s) => {
    const along = new THREE.Vector3().crossVectors(up, s.normal).normalize();
    const cfg = s.id === 'certificates' ? [3.2, 2.6] : s.id === 'contact' ? [3.6, 1.0]
      : s.id === 'welcome' ? [2.6, 1.7] : s.id.startsWith('project') ? [2.7, 1.5] : [2.9, 1.7];
    [-1, 1].forEach((k) => {
      const p = s.target.clone().addScaledVector(s.normal, cfg[0]).addScaledVector(along, k * cfg[1]);
      spots.push({ x: p.x, z: p.z, face: { x: s.target.x, z: s.target.z }, exhibit: s.id });
    });
  });
  return spots;
}
import { fontsReady } from './textures.js';

const app = window.PortfolioApp;
const VIEW_KEY = 'andrew_portfolio_view';
const root = document.getElementById('showroom');
const canvas = document.getElementById('showroom-canvas');
const viewBtn = document.getElementById('view-toggle');

const NAV_TO_STOP = {
  '#main': 'welcome', '#services': 'welcome', '#skills': 'skills', '#work': 'project-0',
  '#certificates': 'certificates', '#about': 'education', '#contact': 'contact'
};

function readPref() {
  const q = new URLSearchParams(location.search).get('view');
  if (q === 'page' || q === 'showroom') return q;
  try { return localStorage.getItem(VIEW_KEY) || 'showroom'; } catch (e) { return 'showroom'; }
}

function hasWebGL2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
}

let engine = null;
let mode = 'page';

function setMode(next, { remember = true } = {}) {
  mode = next;
  const show = next === 'showroom';
  document.body.classList.toggle('mode-showroom', show);
  root.hidden = !show;
  if (viewBtn) {
    viewBtn.innerHTML = show
      ? '<span aria-hidden="true">☰</span><span class="pill-text">Page view</span>'
      : '<span aria-hidden="true">◈</span><span class="pill-text">Showroom</span>';
    viewBtn.title = show ? 'Switch to the regular page' : 'Enter the 3D showroom';
    viewBtn.setAttribute('aria-label', viewBtn.title);
    viewBtn.setAttribute('aria-pressed', String(show));
  }
  if (remember) { try { localStorage.setItem(VIEW_KEY, next); } catch (e) { /* private mode */ } }
  if (show) {
    if (!engine) {
      boot().catch((err) => {
        console.error('Showroom failed to start, falling back to page view.', err);
        root.querySelector('.sr-loader')?.remove();
        setMode('page', { remember: false });
      });
    } else engine.resume();
  } else {
    engine?.pause();
    window.scrollTo(0, 0);
    // The certificate belt measures card widths; re-measure now that the page is visible.
    const data = app.services.storage.loadData();
    setTimeout(() => app.components.certsCarousel?.render(data.certificates), 60);
  }
}

async function boot() {
  const data = app.services.storage.loadData();
  const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  // Modest computers (few cores / little memory) start without the floor reflection, the costliest effect
  const modest = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const quality = {
    reflections: !coarse && !modest,
    reflectionScale: 0.38,
    // Sharp enough on high-DPI screens without rendering 4x the pixels (biggest single cost on laptops)
    pixelRatio: Math.min(devicePixelRatio || 1, coarse ? 1 : 1.5)
  };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101114);
  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 220); // near 0.1: twice the depth precision
  const fitFov = () => { camera.fov = camera.aspect < 0.8 ? 68 : camera.aspect < 1.2 ? 62 : 55; };
  fitFov();
  camera.updateProjectionMatrix();

  const manager = new THREE.LoadingManager();
  const loader = new THREE.TextureLoader(manager);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const stopsPlaceholder = [];
  const ui = new ShowroomUI(root, {
    stops: stopsPlaceholder,
    data,
    on: {
      prev: () => nav.prev(),
      next: () => nav.next(),
      goTo: (i) => nav.goTo(i),
      goToId: (id) => nav.goTo(stops.findIndex((s) => s.id === id)),
      details: () => ui.openPanel(stops[nav.current]),
      live: () => startLive(nav.current),
      exitLive: () => { live.close(); ui.setLiveActive(false); nav.lockLook = false; nav.goTo(nav.current); },
      panelOpened: (panel) => {
        if (panel === 'certificates') setTimeout(() => app.components.certsCarousel?.render(data.certificates), 60);
      }
    }
  });
  manager.onProgress = (_url, loaded, total) => ui.progress(loaded / Math.max(total, 1));

  // Real photographed lighting environment for reflections and bounce light
  new RGBELoader(manager).load('assets/showroom/studio_small_09.hdr', (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = hdr;
  });

  await fontsReady();
  const room = buildRoom(scene, { loader, maxAniso, quality });
  const ctx = { loader, maxAniso, quality, spots: [], ...room };
  const { stops, clickables, exhibits, skillsWall } = buildExhibits(scene, ctx, data, app.config.skillsData);
  const entrance = buildEntrance(scene, ctx);
  const life = new Life(scene, exhibits, quality);
  const live = new LiveScreen(root, camera);
  stopsPlaceholder.push(...stops);
  buildFurniture(scene, ctx, manager);
  buildDecor(scene, ctx, manager);
  const visitors = new Visitors(scene, ctx, {
    manager, camera, root, spots: visitorSpots(stops), maxCount: quality.reflections ? 3 : 2
  });
  ui.map.innerHTML = '<p class="sr-map-head">Showroom map</p>' + stops.map((s, i) =>
    `<button type="button" role="menuitem" data-stop="${i}"><span>${String(i + 1).padStart(2, '0')}</span>${s.label.replace(/</g, '&lt;')}</button>`).join('');

  const nearest = () => {
    let best = 0, bestD = Infinity;
    stops.forEach((s, i) => {
      const d = s.target.distanceTo(camera.position);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  };

  const nav = new Navigator({
    camera, canvas, scene, stops, clickables,
    walkable: room.walkable,
    colliders: room.colliders,
    reducedMotion,
    on: {
      stop: (i) => { ui.setStop(i); ui.setLiveAvailable(!!stops[i].live); life.currentStop = i; },
      free: () => {
        nav.current = nearest();
        ui.setStop(nav.current, true);
        // Walked up to a screen on your own? Still offer to run its live site.
        const near = stops[nav.current];
        ui.setLiveAvailable(!!near.live && near.target.distanceTo(camera.position) < 6.5);
        ui.setLiveActive(!!live.active, live.active?.url);
        life.currentStop = -1;
      },
      move: () => {
        nav.lockLook = false;
        skillsWall.leave();
        if (live.active) { live.close(); ui.setLiveActive(false); }
      },
      activate: (stop) => ui.openPanel(stop),
      action: (a) => {
        if (skillsWall.action(a, skillHooks)) { ui.showTooltip(null); return; }
        if (a.type === 'visitor') {
          // What is this visitor standing near? They mention something useful about it.
          let best = null, bd = Infinity;
          stops.forEach((s) => { const d = Math.hypot(s.target.x - a.visitor.pos.x, s.target.z - a.visitor.pos.z); if (d < bd) { bd = d; best = s; } });
          const kind = bd > 6 ? 'default' : best.id.startsWith('project') ? 'project' : best.id;
          visitors.talk(a.visitor, kind);
          ui.showTooltip(null);
          return;
        }
        if (a.type === 'cert') app.components.certViewer?.open(a.index);
        if (a.type === 'live') startLive(nav.current);
        if (a.type === 'drewbot') document.getElementById('hero-drewbot-trigger')?.click();
      },
      hover: (text, x, y, stop, object) => {
        skillsWall.setHover(object);
        if (live.active) { ui.showTooltip(null); return; } // no 3D hover labels over a running site
        ui.showTooltip(text, x, y);
        life.hoverStop = text ? (stop ?? -1) : -1;
      }
    }
  });
  nav.enabled = true;

  // Ask DrewBot a question on the visitor's behalf (opens the chat and sends it)
  function askDrewBot(question) {
    document.getElementById('hero-drewbot-trigger')?.click();
    setTimeout(() => {
      const input = document.getElementById('drewbot-input');
      const form = document.getElementById('drewbot-chat-form');
      if (!input || !form) return;
      input.value = question;
      form.requestSubmit();
    }, 260);
  }
  const skillsIndex = stops.findIndex((s) => s.id === 'skills');
  const skillHooks = {
    root,
    projects: data.projects,
    ask: askDrewBot,
    isRightHalf: (pos) => pos.clone().project(camera).x > 0,
    goToProject: (i) => nav.goTo(stops.findIndex((s) => s.id === 'project-' + i))
  };

  // Step up to the screen and run the real website on it
  function startLive(i) {
    const stop = stops[i];
    if (!stop?.live) return;
    ui.closePanel();
    ui.showTooltip(null);
    life.hoverStop = -1;
    nav.focus(i, stop.live, () => {
      live.open(stop.live, stop.label);
      ui.setLiveActive(true, stop.live.url);
      nav.lockLook = true; // stand still while using the site, so it stays aligned with the screen
    });
  }

  // Mood follows the site theme: light = gallery day, slate = evening
  function applyMood() {
    const evening = document.documentElement.getAttribute('data-theme') === 'slate';
    scene.environmentIntensity = evening ? 0.1 : 0.5;
    renderer.toneMappingExposure = evening ? 0.95 : 1.05;
    room.moodTargets.strips.forEach((l) => { l.intensity = (l.userData.base ?? 6.5) * (evening ? 0.2 : 1); });
    room.moodTargets.stripMeshes.forEach((m) => m.color.setScalar(evening ? 0.55 : 1));
    room.moodTargets.walls.forEach((m) => m.color.set(evening ? 0xd8d3cb : 0xefebe4));
    life.setMood(evening);
  }
  applyMood();
  new MutationObserver(applyMood).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // Start outside in the lobby; the glass doors slide open and we walk in
  camera.position.copy(entrance.startPosition);
  nav.yaw = 0;
  nav.pitch = entrance.startPitch;
  nav.applyRotation();
  ui.setStop(0);

  // Real dusk city sky around the building (Poly Haven "modern_buildings_night", CC0)
  new RGBELoader(manager).load('assets/showroom/dusk_city.hdr', (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    entrance.setSky(hdr);
  });

  const begin = () => {
    ui.ready();
    perf.settleUntil = performance.now() + 4500; // judge the frame rate once the walk-in is over
    // Visitors start once all furniture is in place (its colliders shape their paths)
    visitors.ready.then(() => visitors.start(
      (exhibitId) => life.currentStop === nav.current && stops[nav.current]?.id === exhibitId,
      nav.clickSet
    ));
    if (reducedMotion) { nav.place(0); return; }
    // Skip the walk-in if the visitor already went somewhere on their own
    const stillAtDoor = () => camera.position.distanceTo(entrance.startPosition) < 0.05 && !nav.tween;
    setTimeout(() => {
      if (!stillAtDoor()) return;
      entrance.hold(true);
      setTimeout(() => {
        if (!stillAtDoor()) { entrance.hold(false); return; }
        nav.goTo(0, () => entrance.hold(false));
      }, 700);
    }, 900);
  };
  // Prepare every shader while the loading screen is still up, so the first walk doesn't stutter
  const precompileThenBegin = () => {
    const done = () => begin();
    if (renderer.compileAsync) renderer.compileAsync(scene, camera).then(done, done);
    else done();
  };
  if (manager.itemsLoading === 0) precompileThenBegin();
  else manager.onLoad = precompileThenBegin;

  /* ---- Automatic quality: step effects down while the frame rate stays low ---- */
  const qualitySteps = [
    () => { if (renderer.getPixelRatio() > 1) renderer.setPixelRatio(1); else return false; },
    () => { if (!quality.reflections) return false; room.setReflections(false); },
    () => { life.setEffects(false); visitors.max = 1; },
    () => renderer.setPixelRatio(0.8),
    () => renderer.setPixelRatio(0.65)
  ];
  // Measuring starts only after loading + the walk-in (begin() sets settleUntil)
  const perf = { step: 0, frames: 0, time: 0, settleUntil: Infinity, last: performance.now() };
  function watchPerformance() {
    const now = performance.now();
    const ms = now - perf.last;
    perf.last = now;
    if (now < perf.settleUntil || ms > 1000) return; // ignore loading, the walk-in and tab switches (not merely slow frames)
    perf.frames++;
    perf.time += ms;
    if (perf.time < 2000) return;
    const fps = 1000 * perf.frames / perf.time;
    perf.frames = 0;
    perf.time = 0;
    if (fps >= 50 || perf.step >= qualitySteps.length) return; // under ~50 fps already feels choppy on 60 Hz screens
    // Apply the next step that actually changes something
    while (perf.step < qualitySteps.length && qualitySteps[perf.step++]() === false);
    perf.settleUntil = now + 1500;
    console.info(`Showroom: ${fps.toFixed(0)} fps, lowered quality (level ${perf.step})`);
  }

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    fitFov();
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    live.setSize(innerWidth, innerHeight);
  });

  const clock = new THREE.Clock();
  let running = false;
  const tick = () => {
    const dt = Math.min(clock.getDelta(), 0.05);
    nav.update(dt);
    visitors.update(dt);
    entrance.update(dt, camera, visitors.positions());
    life.update(dt, camera, clock.elapsedTime);
    skillsWall.update(dt, life.currentStop === skillsIndex && !nav.tween, clock.elapsedTime);
    renderer.render(scene, camera);
    live.render();
    watchPerformance();
  };
  engine = {
    pause() { running = false; nav.enabled = false; renderer.setAnimationLoop(null); ui.closePanel(); live.close(); ui.setLiveActive(false); },
    resume() {
      if (running) return;
      running = true;
      nav.enabled = true;
      clock.getDelta();
      renderer.setAnimationLoop(tick);
    },
    goToId(id) { const i = stops.findIndex((s) => s.id === id); if (i >= 0) { ui.closePanel(); nav.goTo(i); } },
    nav, camera, renderer, scene, entrance, life, live, visitors,
    replayIntro() {
      camera.position.copy(entrance.startPosition);
      nav.tween = null; nav.yaw = 0; nav.pitch = entrance.startPitch; nav.applyRotation();
      setTimeout(() => { entrance.hold(true); setTimeout(() => nav.goTo(0, () => entrance.hold(false)), 700); }, 900);
    }
  };
  app.showroom = engine;
  document.addEventListener('visibilitychange', () => {
    if (mode !== 'showroom') return;
    if (document.hidden) { running = false; renderer.setAnimationLoop(null); } else engine.resume();
  });
  engine.resume();
}

/* ---------------- wiring ---------------- */

viewBtn?.addEventListener('click', () => setMode(mode === 'showroom' ? 'page' : 'showroom'));

// Header links travel to the matching exhibit while in the showroom
document.querySelectorAll('#navigation a, .logo').forEach((a) => {
  a.addEventListener('click', (e) => {
    if (mode !== 'showroom' || !engine) return;
    const id = NAV_TO_STOP[a.getAttribute('href')];
    if (!id) return;
    e.preventDefault();
    engine.goToId(id);
  });
});

if (location.protocol === 'file:') {
  // Browsers block modules/textures on file:// pages, so explain instead of failing silently.
  setMode('page', { remember: false });
  const note = document.createElement('div');
  note.setAttribute('role', 'status');
  note.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:9998;max-width:calc(100% - 32px);padding:12px 18px;border-radius:14px;background:#15161a;color:#fff;font:500 13.5px/1.5 var(--font-sans);box-shadow:0 12px 30px rgba(0,0,0,.3)';
  note.innerHTML = 'The 3D showroom needs a web server. In the project folder, double-click <strong>Open Showroom.bat</strong> to preview it.';
  document.body.appendChild(note);
  if (viewBtn) viewBtn.hidden = true;
} else if (!hasWebGL2()) {
  setMode('page', { remember: false });
  if (viewBtn) viewBtn.hidden = true;
} else {
  setMode(readPref(), { remember: false });
}
