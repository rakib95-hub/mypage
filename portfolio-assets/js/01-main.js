
  document.getElementById('year').textContent = new Date().getFullYear();
  const siteHeader = document.getElementById('siteHeader');
  const menuBtn = document.getElementById('menuBtn');
  const navLinks = document.getElementById('navLinks');
  function setMenuOpen(open) {
    navLinks.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMenuOpen(!navLinks.classList.contains('open'));
  });
  navLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    setMenuOpen(false);
  }));
  document.addEventListener('click', (e) => {
    if (navLinks.classList.contains('open') && !siteHeader.contains(e.target)) {
      setMenuOpen(false);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navLinks.classList.contains('open')) {
      setMenuOpen(false);
      menuBtn.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 960 && navLinks.classList.contains('open')) {
      setMenuOpen(false);
    }
  });

  // Update sticky header appearance on scroll.
  function updateHeaderScroll() {
    if (siteHeader) siteHeader.classList.toggle('scrolled', window.scrollY > 18);
  }
  window.addEventListener('scroll', updateHeaderScroll, { passive: true });
  updateHeaderScroll();

  // Highlight the navigation item for the section currently in view.
  const observedSections = document.querySelectorAll('main section[id]');
  const sectionLinks = document.querySelectorAll('#navLinks a[href^="#"]');
  function setActiveNav(id) {
    sectionLinks.forEach(link => {
      const active = Boolean(id) && link.getAttribute('href') === '#' + id;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      if (entry.target.id === 'home') {
        setActiveNav('');
        return;
      }
      setActiveNav(entry.target.id);
    });
  }, { rootMargin: '-22% 0px -60% 0px', threshold: 0 });
  observedSections.forEach(section => sectionObserver.observe(section));

  // Light/dark theme toggle with icon, aria-label, theme-color meta sync, and persistence.
  const themeBtn = document.getElementById('themeToggle');
  const themeIcon = themeBtn.querySelector('.theme-icon');
  const themeLabel = themeBtn.querySelector('.theme-label');
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  const SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  const MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  const savedTheme = (() => {
    try { return localStorage.getItem('rakib-portfolio-theme'); } catch { return null; }
  })();
  const initialTheme = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'dark';
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const isDark = theme === 'dark';
    if (themeIcon) themeIcon.innerHTML = isDark ? SUN_SVG : MOON_SVG;
    if (themeLabel) themeLabel.textContent = isDark ? 'Light' : 'Dark';
    themeBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    themeBtn.setAttribute('aria-pressed', String(!isDark));
    if (themeColorMeta) themeColorMeta.setAttribute('content', isDark ? '#080e19' : '#f4f6f9');
  }
  applyTheme(initialTheme);
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('rakib-portfolio-theme', next); } catch {}
    applyTheme(next);
  });

  // Filter projects by area.
  const filterButtons = document.querySelectorAll('.filter-btn');
  const projectCards = document.querySelectorAll('.project[data-cat]');
  filterButtons.forEach(button => button.addEventListener('click', () => {
    filterButtons.forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    const filter = button.dataset.filter;
    projectCards.forEach(card => { card.hidden = filter !== 'all' && card.dataset.cat !== filter; });
  }));

  // Expand/collapse the fuller description for each project card.
  document.querySelectorAll('.more-details-btn').forEach(button => {
    button.addEventListener('click', () => {
      const panel = button.closest('.project-body, .project, .academic').querySelector('.project-more-panel');
      const expanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!expanded));
      panel.hidden = expanded;
      const label = button.querySelector('.details-label');
      if (label) label.textContent = expanded ? 'More details' : 'Show less';
    });
  });

  // Give content panels a gentle cursor-following 3D tilt and moving colour wash.
  const tiltPanels = document.querySelectorAll('.visual,.identity,.focus-card,.project,.skill-card,.academic,.fact,.next-card,.note-card,.contact-box,.research-note');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion && window.matchMedia('(pointer: fine)').matches) {
    tiltPanels.forEach(panel => {
      panel.addEventListener('pointermove', event => {
        const rect = panel.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        const rotateY = (x - .5) * 8;
        const rotateX = (.5 - y) * 7;
        const hue = 175 + x * 105;
        panel.style.setProperty('--tilt-x', rotateX.toFixed(2) + 'deg');
        panel.style.setProperty('--tilt-y', rotateY.toFixed(2) + 'deg');
        panel.style.setProperty('--glow-x', (x * 100).toFixed(1) + '%');
        panel.style.setProperty('--glow-y', (y * 100).toFixed(1) + '%');
        panel.style.setProperty('--glow-hue', hue.toFixed(0));
        panel.classList.add('is-tilting');
      });
      panel.addEventListener('pointerleave', () => {
        panel.style.setProperty('--tilt-x', '0deg');
        panel.style.setProperty('--tilt-y', '0deg');
        panel.style.setProperty('--glow-x', '50%');
        panel.style.setProperty('--glow-y', '50%');
        panel.classList.remove('is-tilting');
      });
    });
  }

  // Open project images in a full-size lightbox; keep the card previews compact.
  const imageLightbox = document.getElementById('imageLightbox');
  const lightboxImage = document.getElementById('lightboxImage');
  const closeLightbox = imageLightbox.querySelector('.close-lightbox');
  function openProjectImage(img) {
    lightboxImage.src = img.currentSrc || img.src;
    lightboxImage.alt = img.alt || 'Full-size project image';
    imageLightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
    closeLightbox.focus();
  }
  document.querySelectorAll('.project-art img').forEach(img => {
    img.setAttribute('tabindex','0');
    img.setAttribute('role','button');
    img.setAttribute('aria-label',(img.alt || 'Project image') + ' — open full size');
    img.addEventListener('click', () => openProjectImage(img));
    img.addEventListener('keydown', event => { if(event.key === 'Enter' || event.key === ' '){event.preventDefault();openProjectImage(img);} });
  });
  function closeProjectImage(){imageLightbox.classList.remove('open');lightboxImage.removeAttribute('src');document.body.style.overflow='';}
  closeLightbox.addEventListener('click', closeProjectImage);
  imageLightbox.addEventListener('click', event => { if(event.target === imageLightbox) closeProjectImage(); });
  document.addEventListener('keydown', event => { if(event.key === 'Escape' && imageLightbox.classList.contains('open')) closeProjectImage(); });

  // Accent color shuffler: Amber <-> Cyan with persistence
  const accentBtn = document.getElementById('accentToggle');
  if (accentBtn) {
    const accentLabel = accentBtn.querySelector('.accent-label');
    function applyAccent(mode) {
      if (mode === 'cyan') {
        document.documentElement.setAttribute('data-accent', 'cyan');
        if (accentLabel) accentLabel.textContent = 'Cyan';
        accentBtn.setAttribute('aria-label', 'Switch accent color to amber');
      } else {
        document.documentElement.removeAttribute('data-accent');
        if (accentLabel) accentLabel.textContent = 'Amber';
        accentBtn.setAttribute('aria-label', 'Switch accent color to cyan');
      }
      try { localStorage.setItem('portfolio-accent', mode); } catch (_) {}
    }
    let savedAccent = 'amber';
    try { savedAccent = localStorage.getItem('portfolio-accent') || 'amber'; } catch (_) {}
    applyAccent(savedAccent);
    accentBtn.addEventListener('click', () => {
      const isCyan = document.documentElement.getAttribute('data-accent') === 'cyan';
      applyAccent(isCyan ? 'amber' : 'cyan');
    });
  }


  // Scroll pop-up animation for text blocks and boxes (works scrolling up & down)
  (() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const popSelectors = [
      'main section:not(#home) .section-top h2',
      'main section:not(#home) .section-top .section-desc',
      'main section:not(#home) .about-copy > p',
      'main section:not(#home) .about-focus-list',
      'main section:not(#home) .filters',
      'main section:not(#home) .identity',
      'main section:not(#home) .fact',
      'main section:not(#home) .focus-card',
      'main section:not(#home) .project',
      'main section:not(#home) .skill-card',
      'main section:not(#home) .academic',
      'main section:not(#home) .contact-box'
    ];
    const popTargets = Array.from(document.querySelectorAll(popSelectors.join(',')));
    if (!popTargets.length) return;

    const parentCounts = new WeakMap();
    popTargets.forEach(el => {
      el.classList.add('scroll-pop');
      const p = el.parentElement;
      const idx = parentCounts.get(p) || 0;
      parentCounts.set(p, idx + 1);
      el.style.setProperty('--pop-delay', Math.min(idx * 55, 240) + 'ms');
    });

    if (prefersReduced || !('IntersectionObserver' in window)) {
      popTargets.forEach(el => el.classList.add('is-visible'));
      return;
    }

    const popObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
        } else {
          entry.target.classList.remove('is-visible');
        }
      });
    }, {
      threshold: 0.02,
      rootMargin: '0px 0px -10px 0px'
    });

    popTargets.forEach(el => popObserver.observe(el));

    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        requestAnimationFrame(() => {
          document.querySelectorAll('.project:not([hidden])').forEach((card, idx) => {
            card.classList.remove('is-visible');
            card.style.setProperty('--pop-delay', Math.min(idx * 45, 200) + 'ms');
            void card.offsetWidth;
            card.classList.add('is-visible');
          });
        });
      });
    });
  })();


  // Keep closed project cards uniformly sized on desktop without stretching siblings on expand
  (() => {
    const projectGrid = document.querySelector('#projects .project-grid');
    if (!projectGrid) return;

    function syncClosedCardHeights() {
      const allCards = Array.from(projectGrid.querySelectorAll('.project'));
      allCards.forEach(c => { c.style.minHeight = ''; });
      if (window.innerWidth <= 600) return;

      const visibleClosed = allCards.filter(c => {
        if (c.hidden) return false;
        const panel = c.querySelector('.project-more-panel');
        return !panel || panel.hidden;
      });
      if (visibleClosed.length < 2) return;

      // Measure using offsetHeight (ignores CSS transform: scale() from scroll-pop!)
      let maxH = 0;
      visibleClosed.forEach(c => {
        const h = c.offsetHeight;
        if (h > maxH) maxH = h;
      });
      if (maxH > 0) {
        const target = maxH + 'px';
        visibleClosed.forEach(c => { c.style.minHeight = target; });
      }
    }

    // Re-sync on load, resize, font ready, image load, and after filter/details clicks
    window.addEventListener('load', syncClosedCardHeights);
    window.addEventListener('resize', syncClosedCardHeights);
    projectGrid.querySelectorAll('img').forEach(img => {
      if (!img.complete) img.addEventListener('load', syncClosedCardHeights, { once: true });
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncClosedCardHeights);
    }
    document.querySelectorAll('#projects .filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        requestAnimationFrame(() => requestAnimationFrame(syncClosedCardHeights));
      });
    });
    document.querySelectorAll('#projects .more-details-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        requestAnimationFrame(syncClosedCardHeights);
      });
    });

    setTimeout(syncClosedCardHeights, 120);
    syncClosedCardHeights();
  })();


  // Touch feedback glow for mobile/touch devices (where pointer:fine hover doesn't run)
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && !window.matchMedia('(pointer: fine)').matches) {
    const touchCards = document.querySelectorAll('.visual,.identity,.focus-card,.project,.skill-card,.academic,.fact,.next-card,.note-card,.contact-box,.research-note');
    touchCards.forEach(card => {
      card.addEventListener('touchstart', (e) => {
        const t = e.touches && e.touches[0];
        if (t) {
          const r = card.getBoundingClientRect();
          const x = Math.max(0, Math.min(1, (t.clientX - r.left) / r.width));
          const y = Math.max(0, Math.min(1, (t.clientY - r.top) / r.height));
          card.style.setProperty('--glow-x', (x * 100).toFixed(1) + '%');
          card.style.setProperty('--glow-y', (y * 100).toFixed(1) + '%');
        }
        card.classList.add('is-tilting');
      }, { passive: true });
      const clearTouch = () => setTimeout(() => card.classList.remove('is-tilting'), 260);
      card.addEventListener('touchend', clearTouch, { passive: true });
      card.addEventListener('touchcancel', clearTouch, { passive: true });
    });
  }

