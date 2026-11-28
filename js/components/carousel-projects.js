/**
 * Andrew G. Palaran — 3D Coverflow Projects Carousel Component
 * Renders project showcase cards and manages 3D perspective coverflow transitions, swipe gestures, and keyboard navigation.
 */

window.PortfolioApp = window.PortfolioApp || {};
window.PortfolioApp.components = window.PortfolioApp.components || {};

(function(components, utils) {
  'use strict';

  let activeIndex = 0;

  function renderProjects(stage, projects) {
    stage.innerHTML = '';

    projects.forEach((proj, idx) => {
      const article = document.createElement('article');
      article.className = 'project-showcase-card' + (idx === 0 ? ' is-active' : idx === 1 ? ' is-next' : ' is-hidden');
      article.dataset.index = idx;

      let visualMarkup = '';
      if (proj.image) {
        visualMarkup = `
          <div class="project-visual-frame ${proj.visualClass || ''}">
            <span class="project-top-badge" id="p${idx}-badge">${proj.badge || 'PROJECT SHOWCASE'}</span>
            <img src="${proj.image}" alt="${proj.title}" loading="lazy">
          </div>
        `;
      } else {
        // Special commerce dashboard mockup for project 5 (matching reference design)
        visualMarkup = `
          <div class="project-visual-frame visual-commerce">
            <span class="project-top-badge" id="p${idx}-badge">${proj.badge || 'BUSINESS OPERATIONS · DIGITAL SALES'}</span>
            <div class="commerce-mockup">
              <div style="font:700 11px var(--font-mono);color:#fdba74;margin-bottom:10px;letter-spacing:0.8px;">DIGITAL SALES &amp; INVENTORY</div>
              <div class="commerce-stat-grid" style="grid-template-columns:1fr 1fr;">
                <div class="commerce-stat-box">
                  <span class="c-stat-label">Total Orders</span>
                  <span class="c-stat-val">1,420+</span>
                  <span class="c-stat-sub">+9.1% growth</span>
                </div>
                <div class="commerce-stat-box">
                  <span class="c-stat-label">Inventory SKUs</span>
                  <span class="c-stat-val">850</span>
                  <span class="c-stat-sub">Tracked Live</span>
                </div>
              </div>
              <div class="gis-chart">
                <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
              </div>
            </div>
          </div>
        `;
      }

      const isExternal = proj.url && proj.url.startsWith('http');
      const targetAttr = isExternal ? 'target="_blank" rel="noopener noreferrer"' : '';
      const actionBtnMarkup = `
        <a class="project-action-btn" id="p${idx}-link" href="${proj.url || '#contact'}" ${targetAttr}>
          ${proj.actionText || 'View Live Demo ↗'}
        </a>
        ${proj.sourceUrl ? `
        <a class="project-source-btn" href="${proj.sourceUrl}" target="_blank" rel="noopener noreferrer" aria-label="Source code for ${proj.title} on GitHub">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
          Source
        </a>` : ''}
      `;

      article.innerHTML = `
        ${visualMarkup}
        <div class="project-card-details">
          <h3 id="p${idx}-title">${proj.title}</h3>
          <span class="project-card-subtitle">${proj.subtitle || ''}</span>
          <p class="project-desc" id="p${idx}-description">${proj.description}</p>
          <div class="tag-row">
            <span class="tag" id="p${idx}-tag">${proj.tag}</span>
          </div>
          <div class="project-card-footer">
            ${actionBtnMarkup}
          </div>
        </div>
      `;

      stage.appendChild(article);
    });
  }

  function updateCoverflow(newIndex) {
    const cards = utils.$$('.project-showcase-card');
    const dots = utils.$$('.proj-dot');
    const total = cards.length;
    if (total === 0) return;

    activeIndex = (newIndex + total) % total;

    cards.forEach((card, idx) => {
      card.classList.remove('is-active', 'is-prev', 'is-next', 'is-hidden');
      if (idx === activeIndex) {
        card.classList.add('is-active');
        card.setAttribute('aria-hidden', 'false');
      } else if (idx === (activeIndex - 1 + total) % total) {
        card.classList.add('is-prev');
        card.setAttribute('aria-hidden', 'true');
      } else if (idx === (activeIndex + 1) % total) {
        card.classList.add('is-next');
        card.setAttribute('aria-hidden', 'true');
      } else {
        card.classList.add('is-hidden');
        card.setAttribute('aria-hidden', 'true');
      }
    });

    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === activeIndex);
      dot.setAttribute('aria-selected', String(idx === activeIndex));
    });
  }

  components.projectsCarousel = {
    render: function(stageId, projects) {
      const stage = utils.$(stageId || 'projects-stage');
      if (!stage) return;
      renderProjects(stage, projects);
    },

    init: function() {
      const cards = utils.$$('.project-showcase-card');
      const dots = utils.$$('.proj-dot');

      cards.forEach((card) => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('a')) return;
          if (card.classList.contains('is-prev')) {
            updateCoverflow(activeIndex - 1);
          } else if (card.classList.contains('is-next')) {
            updateCoverflow(activeIndex + 1);
          }
        });
      });

      utils.$('proj-prev')?.addEventListener('click', () => updateCoverflow(activeIndex - 1));
      utils.$('proj-next')?.addEventListener('click', () => updateCoverflow(activeIndex + 1));

      dots.forEach((dot) => {
        dot.addEventListener('click', () => {
          const target = parseInt(dot.dataset.slide, 10);
          if (!isNaN(target)) updateCoverflow(target);
        });
      });

      // Keyboard arrow keys when interacting with carousel
      const shell = utils.$('projects-carousel-shell');
      if (shell) {
        shell.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            updateCoverflow(activeIndex - 1);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            updateCoverflow(activeIndex + 1);
          }
        });

        // Swipe support
        let touchStartX = 0;
        shell.addEventListener('touchstart', (e) => {
          touchStartX = e.changedTouches[0].clientX;
        }, { passive: true });

        shell.addEventListener('touchend', (e) => {
          const deltaX = e.changedTouches[0].clientX - touchStartX;
          if (Math.abs(deltaX) > 45) {
            updateCoverflow(deltaX > 0 ? activeIndex - 1 : activeIndex + 1);
          }
        }, { passive: true });
      }

      updateCoverflow(0);
    },

    goTo: function(index) {
      updateCoverflow(index);
    }
  };
})(window.PortfolioApp.components, window.PortfolioApp.utils);
