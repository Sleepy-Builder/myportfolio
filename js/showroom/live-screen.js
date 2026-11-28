/**
 * Showroom — live website on a wall screen
 * Places the project's real, running website (an iframe) exactly over the 3D
 * display. While a site is live the camera faces the screen head-on, so the
 * iframe is laid out as a flat, 2D-positioned element (recomputed every frame
 * from the screen's projected corners). Flat elements receive scrolling,
 * clicks and touch reliably in every browser, unlike CSS 3D-transformed ones.
 */
import * as THREE from 'three';

export class LiveScreen {
  constructor(container, camera) {
    this.container = container;
    this.camera = camera;
    this.el = null;
    this.active = null;
    this.corners = [];
    this.v = new THREE.Vector3();
  }

  setSize() { /* positions are recomputed every frame */ }

  /** live = { url, center, quaternion, w, h } in world units (metres). */
  open(live, title) {
    this.close();
    // CSS pixel size close to how big the screen appears, so the site lays out naturally
    const pxW = Math.round(THREE.MathUtils.clamp(innerWidth * 0.84, 360, 1440));
    const pxH = Math.round(pxW * live.h / live.w);

    const wrap = document.createElement('div');
    wrap.className = 'sr-live';
    wrap.style.width = pxW + 'px';
    wrap.style.height = pxH + 'px';
    wrap.innerHTML = `
      <div class="sr-live-loading"><span></span>Loading the live site…</div>
      <iframe title="Live website: ${title.replace(/"/g, '&quot;')}" loading="eager"
        referrerpolicy="no-referrer-when-downgrade"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"></iframe>`;
    const iframe = wrap.querySelector('iframe');
    iframe.addEventListener('load', () => wrap.classList.add('ready'), { once: true });
    iframe.src = live.url;
    this.container.appendChild(wrap);

    // The screen's four corners in world space
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(live.quaternion).multiplyScalar(live.w / 2);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(live.quaternion).multiplyScalar(live.h / 2);
    this.corners = [
      live.center.clone().sub(right).add(up),   // top-left
      live.center.clone().add(right).add(up),   // top-right
      live.center.clone().sub(right).sub(up),   // bottom-left
      live.center.clone().add(right).sub(up)    // bottom-right
    ];
    this.pxW = pxW;
    this.pxH = pxH;
    this.el = wrap;
    this.active = live;
    document.body.classList.add('sr-live-on');
    this.render();
  }

  close() {
    if (!this.el) return;
    this.el.remove();
    this.el = null;
    this.active = null;
    document.body.classList.remove('sr-live-on');
  }

  /** Fit the flat iframe to where the screen currently appears. */
  render() {
    if (!this.el) return;
    const rect = this.container.getBoundingClientRect();
    const p = this.corners.map((c) => {
      this.v.copy(c).project(this.camera);
      return { x: (this.v.x + 1) / 2 * rect.width, y: (1 - this.v.y) / 2 * rect.height };
    });
    // Average opposite edges so a slight keystone (camera a little below centre) still lines up
    const left = (p[0].x + p[2].x) / 2;
    const rightX = (p[1].x + p[3].x) / 2;
    const top = (p[0].y + p[1].y) / 2;
    const bottom = (p[2].y + p[3].y) / 2;
    const sx = (rightX - left) / this.pxW;
    const sy = (bottom - top) / this.pxH;
    this.el.style.transform = `matrix(${sx}, 0, 0, ${sy}, ${left}, ${top})`;
  }
}
