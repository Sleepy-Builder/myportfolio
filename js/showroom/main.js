/**
 * Showroom — page / showroom switch (tiny; loads with the page)
 * The site opens in page view. The 3D engine (engine.js + three.js + all textures
 * and models) is downloaded only when the visitor clicks "Showroom".
 */
const app = window.PortfolioApp;
try { localStorage.removeItem('andrew_portfolio_view'); } catch (e) { /* old "remember last view" setting, no longer used */ }
const root = document.getElementById('showroom');
const canvas = document.getElementById('showroom-canvas');
const viewBtn = document.getElementById('view-toggle');

const NAV_TO_STOP = {
  '#main': 'welcome', '#services': 'welcome', '#skills': 'skills', '#work': 'project-0',
  '#certificates': 'certificates', '#about': 'education', '#contact': 'contact'
};

function readPref() {
  const q = new URLSearchParams(location.search).get('view');
  if (q === 'page' || q === 'showroom') return q; // a shared link can still open straight into the showroom
  // Every visit starts on the regular page; the 3D showroom (and its downloads) loads only when chosen.
  return 'page';
}

function hasWebGL2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
}

let engine = null;
let mode = 'page';

/** Download and start the 3D engine the first time the showroom is opened. */
let starting = null;
function startEngine() {
  starting ||= import('./engine.js?v=26')
    .then(({ boot }) => boot({ app, root, canvas, isShowroom: () => mode === 'showroom' }))
    .then((e) => { engine = e; if (mode !== 'showroom') e.pause(); });
  return starting;
}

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
  if (show) {
    if (!engine) {
      startEngine().catch((err) => {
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
