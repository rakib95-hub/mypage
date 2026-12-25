
(() => {
  // Toast helper
  const toastEl = document.getElementById('siteToast');
  const toastText = document.getElementById('siteToastText');
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl || !toastText) return;
    toastText.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
  }

  // Keep original #projects .more-details-btn appearance and colors
  document.querySelectorAll('#projects .more-details-btn').forEach(btn => btn.setAttribute('aria-haspopup', 'dialog'));

  // Project Details Modal
  const modal = document.getElementById('projectModal');
  const pmTitle = document.getElementById('pmTitle');
  const pmMeta = document.getElementById('pmMeta');
  const pmBody = document.getElementById('pmBody');
  const pmClose = document.getElementById('pmClose');

  function openProjectModal(card) {
    if (!modal || !pmTitle || !pmBody || !card) return;
    const titleEl = card.querySelector('h3');
    const metaEl = card.querySelector('.project-meta');
    const summaryEl = card.querySelector('.project-body > p');
    const tags = Array.from(card.querySelectorAll('.tags span')).map(s => s.textContent.trim());
    const panel = card.querySelector('.project-more-panel');
    const links = Array.from(card.querySelectorAll('.project-actions a.project-link'));

    pmTitle.textContent = titleEl ? titleEl.textContent.trim() : 'Project details';
    pmMeta.textContent = metaEl ? metaEl.innerText.replace(/\s+/g, ' · ').trim() : '';

    let bodyHtml = '';
    if (tags.length) {
      bodyHtml += '<div class="pm-tags">' + tags.map(t => '<span>' + t.replace(/</g, '&lt;') + '</span>').join('') + '</div>';
    }
    if (summaryEl) {
      bodyHtml += '<p class="pm-summary">' + summaryEl.innerHTML + '</p>';
    }
    if (panel) {
      bodyHtml += '<div class="pm-details">' + panel.innerHTML + '</div>';
    }
    if (links.length) {
      bodyHtml += '<div class="pm-links">' + links.map(a => {
        const href = a.getAttribute('href') || '#';
        const txt = a.textContent.replace(/[↗⌘]/g, '').trim() + ' ↗';
        return `<a href="${href}" target="_blank" rel="noopener noreferrer">${txt}</a>`;
      }).join('') + '</div>';
    }

    pmBody.innerHTML = bodyHtml;
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    if (pmClose) pmClose.focus();
  }

  function closeProjectModal() {
    if (!modal) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  // Intercept clicks on #projects .more-details-btn BEFORE the inline accordion handler
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('#projects .more-details-btn');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const card = btn.closest('.project');
    if (card) openProjectModal(card);
  }, true);

  if (pmClose) pmClose.addEventListener('click', closeProjectModal);
  if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) closeProjectModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && modal.classList.contains('open')) closeProjectModal();
  });

  // Contact form validation & submission
  const form = document.getElementById('contactForm');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let valid = true;
      const fields = [
        { el: document.getElementById('contactName'), test: v => v.trim().length >= 2 },
        { el: document.getElementById('contactEmail'), test: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) },
        { el: document.getElementById('contactMessage'), test: v => v.trim().length >= 10 }
      ];
      fields.forEach(f => {
        if (!f.el) return;
        const group = f.el.closest('.form-group');
        const ok = f.test(f.el.value);
        if (group) group.classList.toggle('invalid', !ok);
        if (!ok) valid = false;
      });
      if (!valid) {
        showToast('Please fix the highlighted fields.');
        return;
      }
      const nameVal = document.getElementById('contactName').value.trim();
      const emailVal = document.getElementById('contactEmail').value.trim();
      const msgVal = document.getElementById('contactMessage').value.trim();
      showToast('Message ready — opening email composer…');
      const subject = encodeURIComponent(`Portfolio Message from ${nameVal}`);
      const body = encodeURIComponent(`Hi Rakib,\n\n${msgVal}\n\nFrom: ${nameVal} (${emailVal})`);
      const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=u2302178%40student.cuet.ac.bd&su=${subject}&body=${body}`;
      window.open(gmailUrl, '_blank', 'noopener,noreferrer');
      form.reset();
    });

    ['input', 'change'].forEach(evt => {
      form.addEventListener(evt, (e) => {
        const g = e.target.closest('.form-group');
        if (g) g.classList.remove('invalid');
      });
    });
  }
})();
