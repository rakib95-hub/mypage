
(() => {
  const accentBtn = document.getElementById('accentToggle');
  const bgBtn = document.getElementById('bgToggle');
  const searchBtn = document.getElementById('searchToggle');
  const terminalPopup = document.getElementById('terminalPopup');
  if (!accentBtn || !bgBtn) return;

  const steps = [
    {
      btn: accentBtn,
      html: 'Try Changing<br>Color',
      duration: 2400
    },
    {
      btn: bgBtn,
      html: 'Try Changing<br>Background',
      duration: 2400
    }
  ];

  const INITIAL_DELAY_MS = 3200;
  const GAP_BETWEEN_MS = 400;

  let activeIndex = -1;
  let cancelled = false;
  let timers = [];

  const hintEl = document.createElement('div');
  hintEl.className = 'topbar-hint';
  hintEl.id = 'topbarHintPopup';
  hintEl.setAttribute('role', 'status');
  hintEl.setAttribute('aria-live', 'polite');
  hintEl.innerHTML = '<span class="topbar-hint-text"></span>';
  document.body.appendChild(hintEl);

  const textEl = hintEl.querySelector('.topbar-hint-text');

  function clearTimers() {
    while (timers.length) clearTimeout(timers.pop());
  }

  function clearPulse() {
    steps.forEach(s => s.btn.classList.remove('hint-pulse'));
  }

  function positionHint(btn) {
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const pad = 10;

    // Measure true box width at current viewport size
    const hintW = hintEl.offsetWidth || hintEl.getBoundingClientRect().width;
    const btnCenterX = rect.left + rect.width / 2;

    // Center the compact box directly underneath the button (keeps it on the right side on mobile)
    let left = btnCenterX - hintW / 2;
    left = Math.max(pad, Math.min(vw - hintW - pad, left));

    // Place close to the button so the upward arrow overlaps the header ribbon
    const top = Math.max(8, Math.round(rect.bottom + 8));

    // Aim the arrow straight at the exact center of the target button
    const arrowLeft = Math.max(12, Math.min(hintW - 12, btnCenterX - left));

    hintEl.style.right = 'auto';
    hintEl.style.left = Math.round(left) + 'px';
    hintEl.style.top = top + 'px';
    hintEl.style.setProperty('--arrow-left', Math.round(arrowLeft) + 'px');
  }

  function hideCurrent() {
    hintEl.classList.remove('visible');
    clearPulse();
  }

  function stopAll() {
    cancelled = true;
    activeIndex = -1;
    clearTimers();
    hideCurrent();
  }

  function showStep(index) {
    if (cancelled || index >= steps.length) {
      activeIndex = -1;
      hideCurrent();
      return;
    }
    if (terminalPopup && !terminalPopup.hidden) {
      stopAll();
      return;
    }

    const step = steps[index];
    activeIndex = index;
    clearPulse();
    textEl.innerHTML = step.html;

    hintEl.style.visibility = 'hidden';
    hintEl.style.opacity = '0';
    hintEl.classList.add('visible');
    positionHint(step.btn);

    requestAnimationFrame(() => {
      if (activeIndex !== index || cancelled) return;
      positionHint(step.btn);
      hintEl.style.visibility = '';
      hintEl.style.opacity = '';
      step.btn.classList.add('hint-pulse');
    });

    const hideTimer = setTimeout(() => {
      if (activeIndex !== index) return;
      hideCurrent();
      activeIndex = -1;
      if (index + 1 < steps.length && !cancelled) {
        const nextTimer = setTimeout(() => showStep(index + 1), GAP_BETWEEN_MS);
        timers.push(nextTimer);
      }
    }, step.duration);
    timers.push(hideTimer);
  }

  hintEl.addEventListener('click', (e) => {
    e.stopPropagation();
    const idx = activeIndex;
    clearTimers();
    hideCurrent();
    activeIndex = -1;
    if (idx === 0 && !cancelled) {
      timers.push(setTimeout(() => showStep(1), 300));
    }
  });

  accentBtn.addEventListener('click', () => {
    if (activeIndex === 0) {
      clearTimers();
      hideCurrent();
      activeIndex = -1;
      if (!cancelled) {
        timers.push(setTimeout(() => showStep(1), 500));
      }
    }
  });

  bgBtn.addEventListener('click', () => {
    if (activeIndex === 1) {
      stopAll();
    }
  });

  if (searchBtn) {
    searchBtn.addEventListener('click', stopAll);
  }

  window.addEventListener('resize', () => {
    if (activeIndex >= 0 && steps[activeIndex]) {
      positionHint(steps[activeIndex].btn);
    }
  }, { passive: true });

  window.addEventListener('scroll', () => {
    if (activeIndex >= 0 && steps[activeIndex]) {
      positionHint(steps[activeIndex].btn);
    }
  }, { passive: true });

  function startSequence() {
    const startTimer = setTimeout(() => showStep(0), INITIAL_DELAY_MS);
    timers.push(startTimer);
  }

  if (document.readyState === 'complete') {
    startSequence();
  } else {
    window.addEventListener('load', startSequence, { once: true });
  }
})();
