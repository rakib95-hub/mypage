
(() => {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function getCyanRgb() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return isLight ? '0,153,184' : '0,229,255';
  }

  /* ============================================================
     PRELOADER (ONLY on initial page open — never on menu clicks)
     ============================================================ */
  const preloader = document.getElementById('preloader');
  let initialDone = false;

  function hideInitialPreloader() {
    if (initialDone) return;
    initialDone = true;
    setTimeout(() => {
      if (preloader) preloader.classList.add('hidden');
      document.body.style.overflow = '';
    }, prefersReduced ? 0 : 950);
  }

  if (document.readyState === 'complete') {
    hideInitialPreloader();
  } else {
    window.addEventListener('load', hideInitialPreloader, { once: true });
    setTimeout(hideInitialPreloader, 2200);
  }

  /* ============================================================
     3-BACKGROUND SWITCHER & CONSTELLATION CANVAS (#bgCanvas)
     Modes: 'grid' (File 3 default) | 'constellation' (File 1) | 'navy' (File 2)
     ============================================================ */
  const bgModes = [
    { id: 'grid', label: 'Grid', title: 'Background: Grid Glow (default) — click for Constellation' },
    { id: 'constellation', label: 'Stars', title: 'Background: Constellation & Orbs — click for Classic Navy' },
    { id: 'navy', label: 'Navy', title: 'Background: Classic Navy — click for Grid Glow' }
  ];
  const bgToggleBtn = document.getElementById('bgToggle');
  const bgCanvas = document.getElementById('bgCanvas');
  let bgRafId = null;
  let bgRunning = false;
  let bgCtx = null;
  let bgW = 0, bgH = 0, bgDpr = 1, bgParticles = [];
  const bgMouse = { x: -9999, y: -9999 };
  const bgRand = (min, max) => Math.random() * (max - min) + min;

  function colorToRgba(colorStr, alpha) {
    const c = (colorStr || '').trim();
    if (c.startsWith('#')) {
      const h = c.slice(1);
      const full = h.length === 3 ? h.split('').map(ch => ch + ch).join('') : h;
      const n = parseInt(full, 16);
      if (!Number.isNaN(n)) {
        const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
        return `rgba(${r},${g},${b},${alpha})`;
      }
    }
    const rgbMatch = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (rgbMatch) {
      return `rgba(${rgbMatch[1]},${rgbMatch[2]},${rgbMatch[3]},${alpha})`;
    }
    return `rgba(100,181,246,${alpha})`;
  }

  function initBgParticles() {
    const count = Math.min(Math.floor((bgW * bgH) / 16000), 110);
    bgParticles = [];
    for (let i = 0; i < count; i++) {
      bgParticles.push({
        x: Math.random() * bgW,
        y: Math.random() * bgH,
        vx: bgRand(-0.25, 0.25),
        vy: bgRand(-0.25, 0.25),
        r: bgRand(1, 2.2)
      });
    }
  }

  function resizeBgCanvas() {
    if (!bgCanvas) return;
    if (!bgCtx) bgCtx = bgCanvas.getContext('2d');
    bgDpr = Math.min(window.devicePixelRatio || 1, 2);
    bgW = window.innerWidth;
    bgH = window.innerHeight;
    bgCanvas.width = bgW * bgDpr;
    bgCanvas.height = bgH * bgDpr;
    bgCanvas.style.width = bgW + 'px';
    bgCanvas.style.height = bgH + 'px';
    bgCtx.setTransform(bgDpr, 0, 0, bgDpr, 0, 0);
    initBgParticles();
  }

  function drawBgFrame() {
    if (!bgRunning || !bgCtx) return;
    bgCtx.clearRect(0, 0, bgW, bgH);
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#64b5f6';
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';

    for (const p of bgParticles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > bgW) p.vx *= -1;
      if (p.y < 0 || p.y > bgH) p.vy *= -1;

      const dxm = p.x - bgMouse.x;
      const dym = p.y - bgMouse.y;
      const dm = Math.hypot(dxm, dym);
      if (dm > 0 && dm < 120) {
        const f = (120 - dm) / 120;
        p.x += (dxm / dm) * f * 1.2;
        p.y += (dym / dm) * f * 1.2;
      }

      bgCtx.beginPath();
      bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      bgCtx.fillStyle = colorToRgba(accent, isLight ? 0.5 : 0.75);
      bgCtx.fill();
    }

    for (let i = 0; i < bgParticles.length; i++) {
      for (let j = i + 1; j < bgParticles.length; j++) {
        const a = bgParticles[i], b = bgParticles[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < 130) {
          const alpha = (1 - d / 130) * (isLight ? 0.25 : 0.35);
          bgCtx.beginPath();
          bgCtx.moveTo(a.x, a.y);
          bgCtx.lineTo(b.x, b.y);
          bgCtx.strokeStyle = colorToRgba(accent, alpha);
          bgCtx.lineWidth = 1;
          bgCtx.stroke();
        }
      }
    }
    bgRafId = requestAnimationFrame(drawBgFrame);
  }

  function startConstellation() {
    if (!bgCanvas || prefersReduced || bgRunning) return;
    bgRunning = true;
    resizeBgCanvas();
    drawBgFrame();
  }

  function stopConstellation() {
    bgRunning = false;
    if (bgRafId !== null) {
      cancelAnimationFrame(bgRafId);
      bgRafId = null;
    }
    if (bgCtx) bgCtx.clearRect(0, 0, bgW, bgH);
  }

  function applyBgMode(modeId, save = true) {
    const mode = bgModes.find(m => m.id === modeId) || bgModes[0];
    document.documentElement.setAttribute('data-bg', mode.id);
    if (bgToggleBtn) {
      const labelEl = bgToggleBtn.querySelector('.bg-label');
      if (labelEl) labelEl.textContent = mode.label;
      bgToggleBtn.setAttribute('aria-label', `Switch background style (current: ${mode.label})`);
      bgToggleBtn.setAttribute('title', mode.title);
    }
    if (mode.id === 'constellation') {
      startConstellation();
    } else {
      stopConstellation();
    }
    if (save) {
      try { localStorage.setItem('portfolio-bg-mode', mode.id); } catch (_) {}
    }
  }

  window.addEventListener('resize', () => {
    if (bgRunning) resizeBgCanvas();
  });
  document.addEventListener('mousemove', (e) => { bgMouse.x = e.clientX; bgMouse.y = e.clientY; }, { passive: true });
  document.addEventListener('mouseleave', () => { bgMouse.x = -9999; bgMouse.y = -9999; });

  let savedBg = 'grid';
  try {
    const stored = localStorage.getItem('portfolio-bg-mode');
    if (stored && bgModes.some(m => m.id === stored)) savedBg = stored;
  } catch (_) {}
  applyBgMode(savedBg, false);

  if (bgToggleBtn) {
    bgToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-bg') || 'grid';
      const idx = bgModes.findIndex(m => m.id === current);
      const next = bgModes[(idx + 1) % bgModes.length];
      applyBgMode(next.id, true);
    });
  }

  /* ============================================================
     MATRIX RAIN CANVAS (#matrixCanvas — fixed cyan, terminal toggle)
     ============================================================ */
  const MatrixRain = (() => {
    const canvas = document.getElementById('matrixCanvas');
    if (!canvas) return { toggle: () => false, isActive: () => false };
    const ctx = canvas.getContext('2d');
    const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEFλΩμΦ';
    let active = false, interval = null, W = 0, H = 0, columns = [];

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W;
      canvas.height = H;
      const cols = Math.floor(W / 18);
      columns = Array.from({ length: cols }, () => Math.random() * (H / 18));
    }

    function draw() {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      ctx.fillStyle = isLight ? 'rgba(244, 246, 249, 0.14)' : 'rgba(17, 23, 32, 0.12)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = isLight ? 'rgba(14, 116, 144, 0.65)' : 'rgba(34, 211, 238, 0.65)';
      ctx.font = '14px "DM Mono", monospace';
      for (let i = 0; i < columns.length; i++) {
        const ch = chars[Math.floor(Math.random() * chars.length)];
        ctx.fillText(ch, i * 18, columns[i] * 18);
        if (columns[i] * 18 > H && Math.random() > 0.975) columns[i] = 0;
        columns[i] += 1;
      }
    }

    function toggle() {
      active = !active;
      canvas.classList.toggle('active', active);
      if (active) {
        resize();
        window.addEventListener('resize', resize);
        interval = setInterval(draw, 55);
      } else {
        clearInterval(interval);
        interval = null;
        window.removeEventListener('resize', resize);
        ctx.clearRect(0, 0, W, H);
      }
      return active;
    }

    return { toggle, isActive: () => active };
  })();

  /* ============================================================
     SEARCH BUTTON -> TERMINAL POP-UP TAB
     ============================================================ */
  const searchBtn = document.getElementById('searchToggle');
  const popup = document.getElementById('terminalPopup');
  const tpClose = document.getElementById('tpClose');
  const body = document.getElementById('terminalBody');
  const input = document.getElementById('termInput');
  const inputLine = document.getElementById('termInputLine');
  const hintWrap = document.getElementById('termHint');

  function positionPopup() {
    if (!popup || !searchBtn || popup.hidden) return;
    if (window.innerWidth <= 680) return;
    const rect = searchBtn.getBoundingClientRect();
    const topPx = Math.round(rect.bottom + 10);
    const rightPx = Math.max(12, Math.round(window.innerWidth - rect.right));
    popup.style.top = topPx + 'px';
    popup.style.right = rightPx + 'px';
    popup.style.left = 'auto';
  }

  function setTerminalOpen(open) {
    if (!popup || !searchBtn) return;
    popup.hidden = !open;
    searchBtn.setAttribute('aria-expanded', String(open));
    searchBtn.classList.toggle('active', open);
    if (open) {
      const navLinks = document.getElementById('navLinks');
      const menuBtn = document.getElementById('menuBtn');
      if (navLinks && navLinks.classList.contains('open')) {
        navLinks.classList.remove('open');
        if (menuBtn) {
          menuBtn.setAttribute('aria-expanded', 'false');
          menuBtn.setAttribute('aria-label', 'Open navigation');
        }
      }
      positionPopup();
      setTimeout(() => { if (input) input.focus(); }, 30);
    }
  }

  if (searchBtn) {
    searchBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setTerminalOpen(popup.hidden);
    });
  }
  if (tpClose) {
    tpClose.addEventListener('click', () => setTerminalOpen(false));
  }
  document.addEventListener('click', (e) => {
    if (!popup || popup.hidden) return;
    if (popup.contains(e.target) || (searchBtn && searchBtn.contains(e.target))) return;
    setTerminalOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      setTerminalOpen(popup.hidden);
      return;
    }
    if (e.key === 'Escape' && popup && !popup.hidden) {
      setTerminalOpen(false);
      if (searchBtn) searchBtn.focus();
    }
  });
  window.addEventListener('resize', positionPopup);
  window.addEventListener('scroll', positionPopup, { passive: true });

  /* ============================================================
     INTERACTIVE TERMINAL COMMANDS (Rakib Hossain — CUET EEE)
     ============================================================ */
  if (body && input && inputLine) {
    const history = [];
    let histIdx = -1;

    function esc(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function scrollBottom() {
      body.scrollTop = body.scrollHeight;
    }

    function print(html) {
      const div = document.createElement('div');
      div.className = 'term-line';
      div.innerHTML = html;
      body.insertBefore(div, inputLine);
      scrollBottom();
    }

    function printOut(html) {
      print(`<span class="term-output">${html}</span>`);
    }

    const vfs = {
      'about.txt':
        'Rakib Hossain — B.Sc. in Electrical &amp; Electronic Engineering (EEE)\n' +
        'Chittagong University of Engineering &amp; Technology (CUET), Bangladesh.\n' +
        'Interests: photonics, optoelectronics, silicon photonics, semiconductor devices,\n' +
        'VLSI technology, computational electromagnetics, and ML for engineering systems.',
      'focus.txt':
        '01. Photonics &amp; Optical Sensing (PCF, SPR, optical modes)\n' +
        '02. Electromagnetic Engineering (RF, waves, antennas, fields)\n' +
        '03. Electronic Devices (semiconductor physics, MOSFETs)\n' +
        '04. Computational Engineering (numerical simulation &amp; ML)',
      'projects.md':
        '# Projects &amp; Investigations\n' +
        '- PCF–SPR Biosensor Investigation (COMSOL Multiphysics, ~710 nm resonance, RI 1.30–1.40) [Ongoing]\n' +
        '- Microstrip Patch Antenna Design (CST Studio Suite, 2.45 GHz target) [In progress]\n' +
        '- Adjustable Overload &amp; Short-Circuit Protection (BC547, Relay, 12 V prototype) [Completed]\n' +
        '- 200 kVA Three-Phase Distribution Transformer Design (11 kV / 433 V, 50 Hz, ONAN) [EEE 240]\n' +
        '- MATLAB-Based Three-Phase Transformer Design &amp; Performance Analysis\n' +
        '- Engineering Data Analysis (Python, NumPy, Matplotlib, MATLAB)',
      'skills.json':
        '{\n' +
        '  "simulation": ["COMSOL Multiphysics", "CST Microwave Studio", "MATLAB", "PSpice", "Proteus"],\n' +
        '  "programming": ["Python", "C++", "C", "Machine learning", "NumPy &amp; Matplotlib", "Jupyter"],\n' +
        '  "hardware": ["AutoCAD", "PCB design", "Soldering"],\n' +
        '  "foundations": ["EM field theory", "Optics &amp; photonics", "Electronic devices"]\n' +
        '}',
      'academics.txt':
        'B.Sc. in Electrical &amp; Electronic Engineering (EEE) — CUET (Session 2023–24)\n' +
        '  CGPA: 3.98 / 4.00 · Standing: 5th of 8 semesters\n' +
        'HSC — Comilla Victoria Government College (Session 2022–23)\n' +
        '  GPA: 5.00 / 5.00',
      'achievements.txt':
        '- SSC Government Scholarship (2021)\n' +
        '- HSC Government Scholarship (2023)\n' +
        '- Perfect GPA (4.00/4.00) — Level 1, Term 2 (2023–2024), CUET\n' +
        '- Perfect GPA (4.00/4.00) — Level 2, Term 1 (2024–2025), CUET',
      'contact.txt':
        'Email:    u2302178@student.cuet.ac.bd\n' +
        'LinkedIn: linkedin.com/in/rakib-hossain-98a55132b\n' +
        'GitHub:   github.com/rakib95-hub\n' +
        'Location: CUET, Bangladesh',
      'secret.txt':
        'Lab notebook found! Try: matrix, accent, theme, sudo, or easter'
    };

    function execute(raw) {
      const trimmed = raw.trim();
      print(`<span class="term-prompt">rakib@cuet ~ %</span> <span class="term-cmd">${esc(trimmed)}</span>`);
      if (!trimmed) return;

      const parts = trimmed.split(/\s+/);
      const cmd = parts[0].toLowerCase();
      const arg = parts.slice(1).join(' ');

      switch (cmd) {
        case 'help':
          printOut(
            'Available commands:\n' +
            '  <span class="hl">help</span>          Show this help message\n' +
            '  <span class="hl">whoami</span>        Short identity summary\n' +
            '  <span class="hl">about</span>         Academic &amp; research overview\n' +
            '  <span class="hl">focus</span>         Core engineering focus areas\n' +
            '  <span class="hl">projects</span>      List projects &amp; investigations\n' +
            '  <span class="hl">skills</span>        List technical tools &amp; foundations\n' +
            '  <span class="hl">academics</span>     University &amp; HSC background\n' +
            '  <span class="hl">achievements</span>  Scholarships &amp; perfect GPAs\n' +
            '  <span class="hl">contact</span>       Email, LinkedIn &amp; GitHub\n' +
            '  <span class="hl">ls</span>            List virtual portfolio files\n' +
            '  <span class="hl">cat &lt;file&gt;</span>    Read a virtual file\n' +
            '  <span class="hl">date</span>          Current date &amp; time\n' +
            '  <span class="hl">echo &lt;text&gt;</span>   Echo text\n' +
            '  <span class="hl">theme</span>         Toggle light/dark theme\n' +
            '  <span class="hl">accent</span>        Shuffle Amber/Cyan accent\n' +
            '  <span class="hl">matrix</span>        Toggle Matrix rain background\n' +
            '  <span class="hl">clear</span>         Clear terminal output\n' +
            '  <span class="hl">sudo</span>          Try it ;)'
          );
          break;
        case 'whoami':
          printOut('Rakib Hossain — B.Sc. EEE Undergraduate @ CUET, Bangladesh');
          printOut('Focus: Photonics · Electromagnetics · Semiconductor Devices · Simulation &amp; ML');
          break;
        case 'about': printOut(vfs['about.txt']); break;
        case 'focus': printOut(vfs['focus.txt']); break;
        case 'projects':
          printOut(
            '<span class="hl">PCF–SPR Biosensor Investigation</span> — COMSOL eigenmode &amp; loss study (Ongoing)\n' +
            '<span class="hl">Microstrip Patch Antenna Design</span> — CST Studio Suite, 2.45 GHz target\n' +
            '<span class="hl">Overload &amp; Short-Circuit Protection</span> — 12 V BC547 + relay prototype\n' +
            '<span class="hl">200 kVA Distribution Transformer</span> — 11 kV / 433 V, 50 Hz, ONAN\n' +
            '<span class="hl">MATLAB Transformer Design Tool</span> — Sizing &amp; performance estimates\n' +
            '<span class="hl">Engineering Data Analysis</span> — Python, NumPy, Matplotlib &amp; MATLAB'
          );
          break;
        case 'skills':
          printOut(
            '<span class="hl">Simulation:</span>  COMSOL, CST Microwave Studio, MATLAB, PSpice, Proteus\n' +
            '<span class="hl">Programming:</span> Python, C++, C, ML, NumPy &amp; Matplotlib, Jupyter\n' +
            '<span class="hl">Hardware:</span>    AutoCAD, PCB design, Soldering\n' +
            '<span class="hl">Foundations:</span> EM field theory, Optics &amp; photonics, Electronic devices'
          );
          break;
        case 'academics': printOut(vfs['academics.txt']); break;
        case 'achievements': printOut(vfs['achievements.txt']); break;
        case 'contact': printOut(vfs['contact.txt']); break;
        case 'date': printOut(esc(new Date().toString())); break;
        case 'echo': printOut(arg ? esc(arg) : '(empty)'); break;
        case 'ls':
          printOut('about.txt       focus.txt         projects.md     skills.json');
          printOut('academics.txt   achievements.txt  contact.txt     secret.txt');
          break;
        case 'cat':
          if (!arg) {
            printOut('<span class="err">cat: missing operand</span>');
          } else {
            const key = arg.toLowerCase();
            if (Object.prototype.hasOwnProperty.call(vfs, key)) printOut(vfs[key]);
            else printOut(`<span class="err">cat: ${esc(arg)}: No such file</span>`);
          }
          break;
        case 'theme': {
          const btn = document.getElementById('themeToggle');
          if (btn) btn.click();
          const mode = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
          printOut(`<span class="ok">Theme switched to ${mode} mode.</span>`);
          break;
        }
        case 'accent': {
          const btn = document.getElementById('accentToggle');
          if (btn) btn.click();
          const acc = document.documentElement.getAttribute('data-accent') === 'cyan' ? 'Cyan' : 'Amber';
          printOut(`<span class="ok">Accent switched to ${acc}.</span>`);
          break;
        }
        case 'matrix': {
          const on = MatrixRain.toggle();
          printOut(`<span class="ok">Matrix rain ${on ? 'enabled' : 'disabled'}.</span>`);
          break;
        }
        case 'clear':
          [...body.children].forEach(el => { if (el !== inputLine) el.remove(); });
          break;
        case 'sudo':
          printOut('<span class="err">[sudo] password for rakib:</span>');
          printOut('<span class="err">Sorry, user is not in the sudoers file. This incident will be reported to the EEE lab.</span>');
          break;
        case 'easter':
          printOut('PCF–SPR biosensor resonance explored around <span class="hl">710 nm</span> (n = 1.30–1.40).');
          printOut('Try <span class="hl">matrix</span> to toggle cyan Matrix rain!');
          break;
        case 'exit':
        case 'quit':
          setTerminalOpen(false);
          break;
        default:
          printOut(`<span class="err">zsh: command not found: ${esc(cmd)}</span>`);
          printOut('Type <span class="hl">help</span> for available commands.');
      }
    }

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = input.value;
        if (val.trim()) { history.push(val); histIdx = history.length; }
        execute(val);
        input.value = '';
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (histIdx > 0) { histIdx--; input.value = history[histIdx]; }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (histIdx < history.length - 1) { histIdx++; input.value = history[histIdx]; }
        else { histIdx = history.length; input.value = ''; }
      }
    });

    body.addEventListener('click', () => input.focus());

    if (hintWrap) {
      hintWrap.querySelectorAll('code').forEach(codeEl => {
        codeEl.addEventListener('click', () => {
          const cmdText = codeEl.textContent.trim();
          history.push(cmdText);
          histIdx = history.length;
          execute(cmdText);
          input.focus();
        });
      });
    }
  }
})();
