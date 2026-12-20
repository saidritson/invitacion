(function () {
  'use strict';

  const CONFIG = window.INVITE_CONFIG || {};
  const MAX_PEOPLE = Math.min(25, Math.max(1, Number(CONFIG.maxPersonasPorGrupo) || 15));
  const LOCAL_STORAGE_KEY = 'cumple22_confirmaciones_local_v1';
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let appMode = 'local'; // 'server' | 'sheets' | 'local'
  let currentCount = 1;
  let draftNames = [''];
  let eventSource = null;

  // Referencias DOM
  const welcomeModal = document.getElementById('welcome-modal');
  const modalAcceptBtn = document.getElementById('modal-accept-btn');
  const countInput = document.getElementById('guest-count');
  const countMinusBtn = document.getElementById('count-minus');
  const countPlusBtn = document.getElementById('count-plus');
  const countCaption = document.getElementById('count-caption');
  const guestsContainer = document.getElementById('guests-container');
  const rsvpForm = document.getElementById('rsvp-form');
  const guestNoteInput = document.getElementById('guest-note');
  const formGlobalError = document.getElementById('form-global-error');
  const submitBtn = document.getElementById('submit-btn');
  const submitBtnText = document.getElementById('submit-btn-text');
  const rsvpFormView = document.getElementById('rsvp-form-view');
  const rsvpSuccessView = document.getElementById('rsvp-success-view');
  const successMessage = document.getElementById('success-message');
  const successFolio = document.getElementById('success-folio');
  const successNamesList = document.getElementById('success-names-list');
  const registerAnotherBtn = document.getElementById('register-another-btn');
  const liveCounterPill = document.getElementById('live-counter-pill');
  const liveCounterText = document.getElementById('live-counter-text');
  const syncModeNote = document.getElementById('sync-mode-note');
  const copyLocationBtn = document.getElementById('copy-location-btn');
  const toastEl = document.getElementById('toast');
  const scrollProgress = document.getElementById('scroll-progress');
  const floatingNav = document.getElementById('floating-nav');

  function applyConfig() {
    const mapText = (id, val) => {
      const el = document.getElementById(id);
      if (el && val) el.textContent = val;
    };
    mapText('hero-age', CONFIG.edad || '22');
    mapText('hero-title', CONFIG.titulo || 'Mi Cumple 22');
    mapText('hero-subtitle', CONFIG.subtitulo);
    mapText('detail-venue', CONFIG.lugar || 'El Deshuesadero');
    mapText('detail-date', CONFIG.fecha || 'Fecha por confirmar');
    mapText('detail-time', CONFIG.hora || 'Horario por confirmar');
    mapText('map-venue-name', CONFIG.lugar || 'El Deshuesadero');
    mapText('map-venue-city', CONFIG.ciudad || 'Ciudad Obregón, Sonora');

    const mapsLink = document.getElementById('open-maps-link');
    if (mapsLink && CONFIG.mapsUrl) mapsLink.href = CONFIG.mapsUrl;
    countInput.max = String(MAX_PEOPLE);
  }

  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3000);
  }

  // ---------- Modal de bienvenida (siempre se muestra al entrar) ----------
  function openWelcomeModal() {
    welcomeModal.classList.add('is-open');
    document.body.classList.add('modal-open');
    setTimeout(() => modalAcceptBtn.focus(), 80);
  }

  function closeWelcomeModal() {
    welcomeModal.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    requestAnimationFrame(() => {
      document.body.classList.add('hero-ready');
    });
  }

  modalAcceptBtn.addEventListener('click', closeWelcomeModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && welcomeModal.classList.contains('is-open')) {
      closeWelcomeModal();
    }
  });

  // ---------- Efecto ripple en botones ----------
  function initRipples() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn');
      if (!btn || prefersReducedMotion) return;
      const rect = btn.getBoundingClientRect();
      const wave = document.createElement('span');
      const size = Math.max(rect.width, rect.height);
      wave.className = 'ripple-wave';
      wave.style.width = `${size}px`;
      wave.style.height = `${size}px`;
      wave.style.left = `${e.clientX - rect.left - size / 2}px`;
      wave.style.top = `${e.clientY - rect.top - size / 2}px`;
      btn.appendChild(wave);
      setTimeout(() => wave.remove(), 600);
    });
  }

  // ---------- Partículas doradas flotantes en el fondo ----------
  function initAmbientSparks() {
    if (prefersReducedMotion) return;
    const canvas = document.getElementById('spark-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let w = 0;
    let h = 0;
    const isMobile = window.innerWidth < 640;
    const sparkCount = isMobile ? 22 : 42;
    let sparks = [];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function createSpark(randomY = true) {
      const palette = ['245, 197, 99', '255, 226, 158', '255, 107, 74', '255, 245, 220'];
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : h + 12,
        r: Math.random() * 2.2 + 0.7,
        vy: -(Math.random() * 0.35 + 0.12),
        vx: (Math.random() - 0.5) * 0.22,
        alpha: Math.random() * 0.55 + 0.18,
        phase: Math.random() * Math.PI * 2,
        rgb: palette[Math.floor(Math.random() * palette.length)]
      };
    }

    resize();
    sparks = Array.from({ length: sparkCount }, () => createSpark(true));
    window.addEventListener('resize', resize, { passive: true });

    let t = 0;
    function draw() {
      t += 0.018;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        s.x += s.vx + Math.sin(t + s.phase) * 0.08;
        s.y += s.vy;
        const twinkle = 0.65 + 0.35 * Math.sin(t * 1.8 + s.phase);
        if (s.y < -14 || s.x < -14 || s.x > w + 14) {
          sparks[i] = createSpark(false);
          continue;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.rgb}, ${(s.alpha * twinkle).toFixed(3)})`;
        ctx.fill();
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  // ---------- Barra de progreso de scroll & Nav flotante ----------
  function initScrollFX() {
    const navLinks = floatingNav ? Array.from(floatingNav.querySelectorAll('a[data-section]')) : [];
    const sections = navLinks
      .map((a) => ({ link: a, el: document.getElementById(a.dataset.section) }))
      .filter((item) => item.el);

    function onScroll() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
      if (scrollProgress) scrollProgress.style.width = `${pct}%`;

      if (floatingNav) {
        const showNav = scrollTop > 260 && !welcomeModal.classList.contains('is-open');
        floatingNav.classList.toggle('is-visible', showNav);
      }

      let currentId = sections[0] ? sections[0].link.dataset.section : '';
      const marker = scrollTop + window.innerHeight * 0.34;
      for (const item of sections) {
        if (item.el.offsetTop <= marker) {
          currentId = item.link.dataset.section;
        }
      }
      for (const item of sections) {
        item.link.classList.toggle('is-active', item.link.dataset.section === currentId);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ---------- Reveal al hacer scroll ----------
  function initScrollReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!els.length) return;
    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    els.forEach((el) => observer.observe(el));
  }

  // ---------- Validación de nombre completo ----------
  function validateFullName(rawName) {
    const cleaned = String(rawName || '').trim().replace(/\s+/g, ' ');
    if (!cleaned) {
      return { valid: false, reason: 'Por favor escribe el nombre completo.' };
    }
    if (/[@_#]/.test(cleaned) || /^https?:\/\//i.test(cleaned) || /\.com|\.mx|\.net/i.test(cleaned)) {
      return { valid: false, reason: 'Nada de usernames (@), guiones bajos ni enlaces.' };
    }
    if (/\d/.test(cleaned)) {
      return { valid: false, reason: 'El nombre no debe incluir números.' };
    }
    if (!/^[A-Za-zÀ-ÖØ-öø-ÿÑñÜü' -]+$/.test(cleaned)) {
      return { valid: false, reason: 'Usa solo letras y espacios.' };
    }
    const parts = cleaned.split(' ').filter(Boolean);
    if (parts.length < 2) {
      return { valid: false, reason: 'Escribe nombre y al menos un apellido (no solo apodo o usuario).' };
    }
    if (parts.some((p) => p.replace(/[^A-Za-zÀ-ÖØ-öø-ÿÑñÜü]/g, '').length < 2)) {
      return { valid: false, reason: 'Evita iniciales solas; escribe el nombre completo.' };
    }
    return { valid: true, value: cleaned };
  }

  function formatCaption(count) {
    if (count === 1) return 'Solo tú (1 persona)';
    return `Tú y ${count - 1} acompañante${count - 1 === 1 ? '' : 's'} (${count} personas)`;
  }

  function triggerPop(el, className = 'count-pop') {
    if (!el || prefersReducedMotion) return;
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
  }

  function renderGuestFields(count, preserveValues = true) {
    const prevCount = currentCount;
    if (preserveValues) {
      const existingInputs = guestsContainer.querySelectorAll('input[data-guest-index]');
      existingInputs.forEach((input) => {
        const idx = Number(input.dataset.guestIndex);
        draftNames[idx] = input.value;
      });
    }

    currentCount = Math.min(MAX_PEOPLE, Math.max(1, count));
    countInput.value = String(currentCount);
    if (prevCount !== currentCount) triggerPop(countInput, 'count-pop');
    countCaption.textContent = formatCaption(currentCount);
    countMinusBtn.disabled = currentCount <= 1;
    countPlusBtn.disabled = currentCount >= MAX_PEOPLE;

    guestsContainer.classList.toggle('two-cols', currentCount >= 4);
    guestsContainer.innerHTML = '';

    for (let i = 0; i < currentCount; i++) {
      const wrapper = document.createElement('div');
      wrapper.className = 'guest-field';
      wrapper.style.animationDelay = `${Math.min(i * 45, 240)}ms`;
      wrapper.dataset.fieldIndex = String(i);

      const header = document.createElement('div');
      header.className = 'guest-field-header';

      const label = document.createElement('label');
      label.className = 'form-label';
      label.style.marginBottom = '0';
      label.htmlFor = `guest-name-${i}`;
      label.textContent = i === 0 ? 'Tu nombre completo' : `Persona ${i + 1}`;

      const badge = document.createElement('span');
      badge.className = 'guest-badge';
      badge.textContent = i === 0 ? 'Responsable' : 'Acompañante';

      header.appendChild(label);
      header.appendChild(badge);

      const input = document.createElement('input');
      input.type = 'text';
      input.id = `guest-name-${i}`;
      input.className = 'input';
      input.dataset.guestIndex = String(i);
      input.autocomplete = i === 0 ? 'name' : 'off';
      input.maxLength = 80;
      input.placeholder = i === 0
        ? 'Ej: Ana Sofía Morales García'
        : 'Nombre y apellido completo';
      input.value = draftNames[i] || '';

      input.addEventListener('input', () => {
        draftNames[i] = input.value;
        clearFieldError(i);
        hideGlobalError();
      });

      const errEl = document.createElement('div');
      errEl.className = 'field-error hidden';
      errEl.id = `guest-error-${i}`;
      errEl.setAttribute('role', 'alert');

      wrapper.appendChild(header);
      wrapper.appendChild(input);
      wrapper.appendChild(errEl);
      guestsContainer.appendChild(wrapper);
    }
  }

  function setFieldError(index, message) {
    const field = guestsContainer.querySelector(`[data-field-index="${index}"]`);
    const errEl = document.getElementById(`guest-error-${index}`);
    if (field) {
      field.classList.remove('has-error');
      void field.offsetWidth;
      field.classList.add('has-error');
    }
    if (errEl) {
      errEl.textContent = message;
      errEl.classList.remove('hidden');
    }
  }

  function clearFieldError(index) {
    const field = guestsContainer.querySelector(`[data-field-index="${index}"]`);
    const errEl = document.getElementById(`guest-error-${index}`);
    if (field) field.classList.remove('has-error');
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
  }

  function showGlobalError(msg) {
    formGlobalError.textContent = msg;
    formGlobalError.classList.remove('hidden');
  }

  function hideGlobalError() {
    formGlobalError.textContent = '';
    formGlobalError.classList.add('hidden');
  }

  countMinusBtn.addEventListener('click', () => {
    if (currentCount > 1) renderGuestFields(currentCount - 1);
  });

  countPlusBtn.addEventListener('click', () => {
    if (currentCount < MAX_PEOPLE) renderGuestFields(currentCount + 1);
  });

  countInput.addEventListener('change', () => {
    const parsed = parseInt(countInput.value, 10);
    if (Number.isNaN(parsed)) {
      renderGuestFields(currentCount);
      return;
    }
    renderGuestFields(Math.min(MAX_PEOPLE, Math.max(1, parsed)));
  });

  // ---------- Copiar ubicación ----------
  copyLocationBtn.addEventListener('click', async () => {
    const text = `${CONFIG.lugar || 'El Deshuesadero'}, ${CONFIG.ciudad || 'Ciudad Obregón, Sonora'} — ${CONFIG.mapsUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Ubicación copiada al portapapeles');
    } catch {
      const temp = document.createElement('textarea');
      temp.value = text;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      temp.remove();
      showToast('Ubicación copiada');
    }
  });

  // ---------- Almacenamiento local de respaldo ----------
  function getLocalConfirmations() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveLocalConfirmation(entry) {
    const list = getLocalConfirmations();
    list.push(entry);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
    return list;
  }

  let lastCountDisplayed = -1;
  function updateCounterDisplay(totalPeople) {
    const n = Number(totalPeople) || 0;
    liveCounterText.textContent = n === 1 ? '1 confirmado' : `${n} confirmados`;
    if (lastCountDisplayed !== -1 && lastCountDisplayed !== n) {
      triggerPop(liveCounterPill, 'counter-pop');
    }
    lastCountDisplayed = n;
  }

  // ---------- Detección de modo (Google Sheets / Servidor Node / Local) ----------
  function isStaticCloudHost() {
    const h = window.location.hostname || '';
    return /\.(github\.io|netlify\.app|vercel\.app|pages\.dev)$/i.test(h);
  }

  async function detectBackendMode() {
    if (CONFIG.GOOGLE_SHEETS_WEBHOOK_URL) {
      appMode = 'sheets';
      syncModeNote.textContent = 'Al confirmar, los nombres se envían en tiempo real a la hoja de cálculo en la nube.';
      try {
        const res = await fetch(`${CONFIG.GOOGLE_SHEETS_WEBHOOK_URL}?action=stats`);
        if (res.ok) {
          const data = await res.json();
          if (typeof data.totalPeople === 'number') updateCounterDisplay(data.totalPeople);
        }
      } catch {
        // ignorar si CORS bloquea lectura de stats
      }
      return;
    }

    if (window.location.protocol.startsWith('http') && !isStaticCloudHost()) {
      try {
        const res = await fetch('/api/health', { cache: 'no-store' });
        if (res.ok) {
          appMode = 'server';
          syncModeNote.textContent = 'Al confirmar, los nombres se agregan automáticamente al archivo Excel (.xlsx) en tiempo real.';
          await fetchServerStats();
          connectSSE();
          return;
        }
      } catch {
        // continúa al modo local
      }
    }

    appMode = 'local';
    const localList = getLocalConfirmations();
    const totalLocal = localList.reduce((s, g) => s + (g.names ? g.names.length : 0), 0);
    updateCounterDisplay(totalLocal);
    syncModeNote.textContent = 'Modo sin servidor: guarda localmente y descarga el archivo Excel (.xlsx) desde el Panel del anfitrión.';
  }

  async function fetchServerStats() {
    try {
      const res = await fetch('/api/stats', { cache: 'no-store' });
      if (res.ok) {
        const stats = await res.json();
        updateCounterDisplay(stats.totalPeople);
      }
    } catch {
      // silent
    }
  }

  function connectSSE() {
    if (typeof EventSource === 'undefined') return;
    try {
      if (eventSource) eventSource.close();
      eventSource = new EventSource('/api/events');
      eventSource.addEventListener('stats', (event) => {
        try {
          const stats = JSON.parse(event.data);
          updateCounterDisplay(stats.totalPeople);
        } catch {
          // ignore
        }
      });
    } catch {
      // silent fallback
    }
  }

  // ---------- Envío del formulario ----------
  rsvpForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideGlobalError();

    const names = [];
    let hasError = false;
    let firstBadInput = null;

    for (let i = 0; i < currentCount; i++) {
      const input = document.getElementById(`guest-name-${i}`);
      const val = input ? input.value : '';
      const check = validateFullName(val);
      if (!check.valid) {
        setFieldError(i, check.reason);
        hasError = true;
        if (!firstBadInput && input) firstBadInput = input;
      } else {
        clearFieldError(i);
        names.push(check.value);
      }
    }

    if (hasError) {
      showGlobalError('Revisa los campos marcados. Recuerda escribir nombre y apellido real (sin usernames ni apodos).');
      if (firstBadInput) firstBadInput.focus();
      return;
    }

    const note = guestNoteInput.value.trim();
    submitBtn.disabled = true;
    submitBtnText.innerHTML = '<span class="spinner" aria-hidden="true"></span> Guardando...';

    try {
      if (appMode === 'server') {
        const res = await fetch('/api/confirmations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ count: currentCount, names, note })
        });
        const data = await res.json();
        if (!res.ok) {
          if (Array.isArray(data.fieldErrors)) {
            data.fieldErrors.forEach((fe) => setFieldError(fe.index, fe.message));
          }
          showGlobalError(data.error || 'No se pudo registrar la confirmación.');
          return;
        }
        updateCounterDisplay(data.stats.totalPeople);
        showSuccess(data.entry, 'Tu asistencia y la de tu grupo ya quedaron registradas en el Excel en tiempo real.');
      } else if (appMode === 'sheets') {
        const code = `C22-${String(Math.floor(100 + Math.random() * 900))}`;
        const payload = {
          code,
          count: currentCount,
          names,
          note,
          createdAt: new Date().toISOString(),
          device: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'Móvil' : 'Web'
        };
        await fetch(CONFIG.GOOGLE_SHEETS_WEBHOOK_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
        showSuccess(payload, 'Tu confirmación fue enviada en tiempo real a la hoja de cálculo.');
      } else {
        const existing = getLocalConfirmations();
        const entry = {
          id: `local-${Date.now()}`,
          code: `C22-${String(existing.length + 1).padStart(3, '0')}`,
          names,
          count: names.length,
          note,
          device: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'Móvil' : 'Web',
          createdAt: new Date().toISOString()
        };
        const updated = saveLocalConfirmation(entry);
        const totalLocal = updated.reduce((s, g) => s + g.names.length, 0);
        updateCounterDisplay(totalLocal);
        showSuccess(entry, 'Confirmación guardada en este navegador. Abre el "Panel del anfitrión" para descargar el Excel (.xlsx).');
      }
    } catch (err) {
      console.error(err);
      showGlobalError('Ocurrió un error de conexión. Intenta nuevamente.');
    } finally {
      submitBtn.disabled = false;
      submitBtnText.textContent = 'Confirmar asistencia';
    }
  });

  function showSuccess(entry, message) {
    rsvpFormView.classList.add('hidden');
    rsvpSuccessView.classList.remove('hidden');
    successMessage.textContent = message;
    successFolio.textContent = `Folio: ${entry.code || 'Confirmado'}`;

    successNamesList.innerHTML = '';
    (entry.names || []).forEach((name, idx) => {
      const li = document.createElement('li');
      li.style.animationDelay = `${idx * 70}ms`;
      const span = document.createElement('span');
      span.textContent = name;
      const small = document.createElement('small');
      small.textContent = idx === 0 ? 'Responsable' : 'Acompañante';
      li.appendChild(span);
      li.appendChild(small);
      successNamesList.appendChild(li);
    });

    launchConfetti();
    rsvpSuccessView.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  registerAnotherBtn.addEventListener('click', () => {
    draftNames = [''];
    guestNoteInput.value = '';
    renderGuestFields(1, false);
    hideGlobalError();
    rsvpSuccessView.classList.add('hidden');
    rsvpFormView.classList.remove('hidden');
  });

  // ---------- Confeti doble cañón ----------
  function launchConfetti() {
    if (prefersReducedMotion) return;
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#f5c563', '#ff6b4a', '#ffe29e', '#34d399', '#a78bfa', '#ffffff'];
    const particles = [];

    function spawnBurst(originX, originY, angleCenter, count) {
      for (let i = 0; i < count; i++) {
        const angle = angleCenter + (Math.random() - 0.5) * 1.1;
        const speed = Math.random() * 12 + 7;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 3,
          size: Math.random() * 7 + 4,
          color: colors[Math.floor(Math.random() * colors.length)],
          rotation: Math.random() * 360,
          vr: (Math.random() - 0.5) * 14,
          life: 1
        });
      }
    }

    spawnBurst(canvas.width * 0.14, canvas.height * 0.72, -Math.PI / 3, 55);
    spawnBurst(canvas.width * 0.86, canvas.height * 0.72, (-2 * Math.PI) / 3, 55);
    setTimeout(() => {
      spawnBurst(canvas.width * 0.5, canvas.height * 0.36, -Math.PI / 2, 40);
    }, 180);

    let animating = true;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;
      for (const p of particles) {
        if (p.life <= 0) continue;
        alive += 1;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28;
        p.vx *= 0.99;
        p.rotation += p.vr;
        p.life -= 0.011;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }

      if (alive > 0 && animating) {
        requestAnimationFrame(tick);
      } else {
        animating = false;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(tick);
  }

  // ---------- Cuenta regresiva hasta el 21 de febrero ----------
  function initCountdown() {
    const grid = document.getElementById('countdown-grid');
    const doneEl = document.getElementById('countdown-done');
    const daysEl = document.getElementById('cd-days');
    const hoursEl = document.getElementById('cd-hours');
    const minutesEl = document.getElementById('cd-minutes');
    const secondsEl = document.getElementById('cd-seconds');
    const labelEl = document.getElementById('countdown-target-label');

    if (!grid || !daysEl || !hoursEl || !minutesEl || !secondsEl) return;

    const rawTarget = CONFIG.fechaCuentaRegresiva || '2027-02-21T00:00:00-07:00';
    const targetMs = new Date(rawTarget).getTime();
    if (Number.isNaN(targetMs)) return;

    if (labelEl) {
      const targetDate = new Date(targetMs);
      const formatted = targetDate.toLocaleDateString('es-MX', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'America/Hermosillo'
      });
      labelEl.textContent = `Rumbo al ${formatted}`;
    }

    const prev = { d: '', h: '', m: '', s: '' };
    const pad = (n) => String(n).padStart(2, '0');

    function setUnit(el, value, key) {
      if (prev[key] !== value) {
        el.textContent = value;
        if (prev[key] !== '' && !prefersReducedMotion) {
          el.classList.remove('tick-pop');
          void el.offsetWidth;
          el.classList.add('tick-pop');
        }
        prev[key] = value;
      }
    }

    let timerId = null;
    function update() {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        grid.classList.add('hidden');
        if (doneEl) doneEl.classList.remove('hidden');
        if (timerId) clearInterval(timerId);
        return;
      }

      const totalSeconds = Math.floor(diff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      setUnit(daysEl, pad(days), 'd');
      setUnit(hoursEl, pad(hours), 'h');
      setUnit(minutesEl, pad(minutes), 'm');
      setUnit(secondsEl, pad(seconds), 's');
    }

    update();
    timerId = setInterval(update, 1000);
  }

  // Inicializar
  applyConfig();
  renderGuestFields(1, false);
  initRipples();
  initAmbientSparks();
  initCountdown();
  initScrollReveal();
  initScrollFX();
  openWelcomeModal();
  detectBackendMode();
})();
