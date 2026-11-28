/**
 * Showroom — DOM interface
 * Loader, tour HUD, tour map, hover label, first-visit hint, and the detail
 * panel that presents the portfolio's existing sections next to the 3D room.
 */

const $ = (sel, root = document) => root.querySelector(sel);

function el(tag, attrs = {}, html = '') {
  const n = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
  if (html) n.innerHTML = html;
  return n;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export class ShowroomUI {
  constructor(root, { stops, data, on }) {
    this.root = root;
    this.stops = stops;
    this.data = data;
    this.on = on;
    this.moved = [];
    this.build();
  }

  build() {
    const r = this.root;
    this.tooltip = el('div', { class: 'sr-tooltip', 'aria-hidden': 'true' });
    this.hud = el('nav', { class: 'sr-hud', 'aria-label': 'Showroom tour' }, `
      <button type="button" class="sr-hud-btn" data-act="prev" aria-label="Previous exhibit">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
      <button type="button" class="sr-hud-label" data-act="map" aria-haspopup="true" aria-expanded="false">
        <span class="sr-hud-count"></span><strong class="sr-hud-title"></strong>
      </button>
      <button type="button" class="sr-hud-btn" data-act="next" aria-label="Next exhibit">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
      </button>
      <button type="button" class="sr-hud-live" data-act="live" hidden>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>
        <span>Try it live</span>
      </button>
      <a class="sr-hud-newtab" target="_blank" rel="noopener noreferrer" hidden aria-label="Open the live site in a new tab">↗</a>
      <button type="button" class="sr-hud-cta" data-act="details">Details</button>
    `);
    this.map = el('div', { class: 'sr-map', role: 'menu', hidden: '' });
    this.map.innerHTML = `<p class="sr-map-head">Showroom map</p>` + this.stops.map((s, i) =>
      `<button type="button" role="menuitem" data-stop="${i}"><span>${String(i + 1).padStart(2, '0')}</span>${esc(s.label)}</button>`).join('');
    const touch = matchMedia('(pointer: coarse)').matches;
    this.hint = el('div', { class: 'sr-hint', role: 'note' }, touch
      ? '<strong>Drag</strong> to look around · <strong>Tap the floor</strong> to walk · <strong>‹ ›</strong> to tour'
      : '<strong>Drag</strong> to look around · <strong>Click the floor</strong> to walk · <strong>← →</strong> to tour · <strong>WASD</strong> to walk (<strong>Shift</strong> to run)');
    this.loader = el('div', { class: 'sr-loader', role: 'status' }, `
      <div class="sr-loader-inner">
        <span class="sr-loader-mark">AP</span>
        <p class="sr-loader-kicker">Andrew G. Palaran</p>
        <h1 class="sr-loader-title">Opening the showroom</h1>
        <div class="sr-loader-bar"><span></span></div>
        <p class="sr-loader-pct">0%</p>
      </div>`);
    r.append(this.tooltip, this.hud, this.map, this.hint, this.loader);

    this.panel = el('aside', { class: 'sr-panel', 'aria-hidden': 'true', 'aria-labelledby': 'sr-panel-title', tabindex: '-1' }, `
      <header class="sr-panel-head">
        <div><span class="sr-panel-kicker"></span><h2 id="sr-panel-title"></h2></div>
        <button type="button" class="sr-panel-close" aria-label="Close details">&times;</button>
      </header>
      <div class="sr-panel-body"></div>`);
    document.body.appendChild(this.panel);

    this.hud.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'prev') this.on.prev();
      if (act === 'next') this.on.next();
      if (act === 'details') this.on.details();
      if (act === 'live') this.liveOn ? this.on.exitLive() : this.on.live();
      if (act === 'map') this.toggleMap();
    });
    this.map.addEventListener('click', (e) => {
      const b = e.target.closest('[data-stop]');
      if (!b) return;
      this.toggleMap(false);
      this.on.goTo(Number(b.dataset.stop));
    });
    $('.sr-panel-close', this.panel).addEventListener('click', () => this.closePanel());
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!this.map.hidden) this.toggleMap(false);
      else if (this.panel.classList.contains('open')) this.closePanel();
    });
  }

  progress(p) {
    const pct = Math.round(p * 100);
    $('.sr-loader-bar span', this.loader).style.width = pct + '%';
    $('.sr-loader-pct', this.loader).textContent = pct + '%';
  }

  ready() {
    this.loader.classList.add('done');
    setTimeout(() => this.loader.remove(), 900);
    setTimeout(() => this.hint.classList.add('show'), 1400);
    setTimeout(() => this.hint.classList.remove('show'), 9000);
  }

  setStop(i, free = false) {
    const s = this.stops[i];
    $('.sr-hud-count', this.hud).textContent = free ? 'Free walk' : `${String(i + 1).padStart(2, '0')} / ${String(this.stops.length).padStart(2, '0')}`;
    $('.sr-hud-title', this.hud).textContent = free ? 'Near ' + s.label : s.label;
    this.map.querySelectorAll('[data-stop]').forEach((b) => b.classList.toggle('active', Number(b.dataset.stop) === i));
  }

  /** Show the Try-it-live button at stops whose screen can run the real site. */
  setLiveAvailable(available) {
    $('[data-act="live"]', this.hud).hidden = !available;
    if (!available) this.setLiveActive(false);
  }

  setLiveActive(on, url) {
    this.liveOn = on;
    const btn = $('[data-act="live"]', this.hud);
    btn.classList.toggle('is-on', on);
    $('span', btn).textContent = on ? 'Exit live' : 'Try it live';
    btn.setAttribute('aria-label', on ? 'Exit the live website' : 'Try the live website on this screen');
    btn.querySelector('svg').innerHTML = on
      ? '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'
      : '<path d="M7 4.5v15l13-7.5z"/>';
    const tab = $('.sr-hud-newtab', this.hud);
    tab.hidden = !on;
    if (on && url) tab.href = url;
  }

  toggleMap(force) {
    const show = force ?? this.map.hidden;
    this.map.hidden = !show;
    $('[data-act="map"]', this.hud).setAttribute('aria-expanded', String(show));
  }

  showTooltip(text, x, y) {
    if (!text) { this.tooltip.classList.remove('show'); return; }
    this.tooltip.textContent = text;
    this.tooltip.style.transform = `translate(${x + 16}px, ${y + 18}px)`;
    this.tooltip.classList.add('show');
  }

  /* ---------------- detail panel ---------------- */

  restoreMoved() {
    this.moved.forEach(({ node, marker }) => {
      marker.parentNode.insertBefore(node, marker);
      marker.remove();
    });
    this.moved = [];
  }

  moveIn(body, node) {
    if (!node) return;
    const marker = document.createComment('showroom-placeholder');
    node.parentNode.insertBefore(marker, node);
    body.appendChild(node);
    this.moved.push({ node, marker });
  }

  openPanel(stop) {
    const body = $('.sr-panel-body', this.panel);
    this.restoreMoved();
    body.innerHTML = '';
    let kicker = 'Exhibit', title = stop.label;

    if (stop.panel.startsWith('project:')) {
      const p = this.data.projects[Number(stop.panel.split(':')[1])];
      kicker = p.badge || 'Project';
      title = p.short || p.title;
      const tags = String(p.tag || '').split('·').map((t) => `<span>${esc(t.trim())}</span>`).join('');
      const live = p.url && p.url.startsWith('http')
        ? `<a class="btn btn-primary" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.actionText || 'View live ↗')}</a>`
        : `<button type="button" class="btn btn-primary" data-go="contact">Discuss this with me ↗</button>`;
      const src = p.sourceUrl
        ? `<a class="btn btn-outline" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source on GitHub ↗</a>` : '';
      body.innerHTML = `
        ${p.image ? `<img class="sr-project-shot" src="${esc(p.image)}" alt="Screenshot of ${esc(title)}">` : ''}
        <p class="sr-project-sub">${esc(p.subtitle)}</p>
        <p class="sr-project-desc">${esc(p.description)}</p>
        <div class="sr-tags">${tags}</div>
        <div class="sr-actions">${live}${src}</div>`;
      body.querySelector('[data-go]')?.addEventListener('click', () => { this.closePanel(); this.on.goToId('contact'); });
    } else {
      const map = {
        services: { kicker: 'Welcome', title: 'What I can help you with', nodes: ['#services', '.metrics-strip'] },
        skills: { kicker: 'Technical stack', title: 'Experience & Skills', nodes: ['#skills'] },
        about: { kicker: 'Education', title: 'Academic & Profile', nodes: ['#about'] },
        certificates: { kicker: 'Achievements', title: 'Certificates & Credentials', nodes: ['#certificates'] },
        contact: { kicker: 'Reception', title: "Let's talk", nodes: ['#contact'] }
      }[stop.panel];
      kicker = map.kicker;
      title = map.title;
      map.nodes.forEach((sel) => this.moveIn(body, document.querySelector(sel)));
    }

    $('.sr-panel-kicker', this.panel).textContent = kicker;
    $('#sr-panel-title', this.panel).textContent = title;
    body.scrollTop = 0;
    this.panel.classList.add('open');
    this.panel.setAttribute('aria-hidden', 'false');
    document.body.classList.add('sr-panel-open');
    this.panel.focus({ preventScroll: true });
    this.on.panelOpened?.(stop.panel);
  }

  closePanel() {
    if (!this.panel.classList.contains('open')) return;
    this.panel.classList.remove('open');
    this.panel.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('sr-panel-open');
    setTimeout(() => {
      if (!this.panel.classList.contains('open')) {
        this.restoreMoved();
        this.on.panelClosed?.();
      }
    }, 450);
  }
}
