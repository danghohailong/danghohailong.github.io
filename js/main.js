(() => {
  const introScreen = document.getElementById('intro-screen');
  const introVideo = document.getElementById('intro-video');
  const site = document.getElementById('site');
  const bgMusic = document.getElementById('background-music');

  const isTouch = matchMedia('(pointer: coarse)').matches;
  let entered = false;
  let soundUnlocked = false;
  let introWatchdog = null;
  let unmuteTimer = null;

  function enterSite() {
    if (entered) return;
    entered = true;
    clearInterval(unmuteTimer);
    clearTimeout(introWatchdog);
    introScreen.classList.add('hide');
    site.classList.add('is-ready');
    document.body.classList.add('site-ready');
    bgMusic.volume = 0.52;
    bgMusic.muted = false;
    bgMusic.play().catch(() => {});
    requestAnimationFrame(() => revealVisible());
  }

  function keepIntroMoving() {
    if (entered || introVideo.ended) return;
    if (introVideo.paused || introVideo.readyState < 2) {
      introVideo.muted = true;
      introVideo.defaultMuted = true;
      introVideo.volume = 0;
      introVideo.play().catch(() => {});
    }
  }

  function tryUnmuteIntro() {
    if (entered || introVideo.ended || soundUnlocked) return;
    try {
      introVideo.defaultMuted = false;
      introVideo.muted = false;
      introVideo.volume = 1;
      const p = introVideo.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (!introVideo.muted && introVideo.volume > 0.5) soundUnlocked = true;
        }).catch(() => {
          introVideo.muted = true;
          introVideo.defaultMuted = true;
          introVideo.volume = 0;
          introVideo.play().catch(() => {});
        });
      }
    } catch (_) {
      introVideo.muted = true;
      introVideo.defaultMuted = true;
      introVideo.volume = 0;
      introVideo.play().catch(() => {});
    }
  }

  function unlockSoundFromAnyUserAction() {
    if (entered) {
      bgMusic.muted = false;
      bgMusic.volume = 0.52;
      bgMusic.play().catch(() => {});
      return;
    }
    introVideo.defaultMuted = false;
    introVideo.muted = false;
    introVideo.volume = 1;
    const p = introVideo.play();
    if (p && typeof p.then === 'function') {
      p.then(() => { soundUnlocked = true; }).catch(() => keepIntroMoving());
    } else {
      soundUnlocked = true;
    }
  }

  function startIntro() {
    introVideo.controls = false;
    introVideo.playsInline = true;
    introVideo.preload = 'auto';
    introVideo.setAttribute('autoplay', '');
    introVideo.setAttribute('playsinline', '');
    introVideo.setAttribute('webkit-playsinline', '');

    // Guaranteed first frame movement: browsers allow muted autoplay, then this script retries audible playback.
    introVideo.muted = true;
    introVideo.defaultMuted = true;
    introVideo.volume = 0;
    const startPromise = introVideo.play();
    if (startPromise && typeof startPromise.catch === 'function') {
      startPromise.catch(() => {
        introVideo.muted = true;
        introVideo.defaultMuted = true;
        introVideo.volume = 0;
        setTimeout(() => introVideo.play().catch(() => {}), 160);
      });
    }

    let tries = 0;
    unmuteTimer = setInterval(() => {
      tries += 1;
      keepIntroMoving();
      tryUnmuteIntro();
      if (tries > 36 || soundUnlocked || entered) clearInterval(unmuteTimer);
    }, 420);

    setTimeout(tryUnmuteIntro, 120);
    setTimeout(tryUnmuteIntro, 850);
    setTimeout(tryUnmuteIntro, 1800);
  }

  introVideo.addEventListener('ended', enterSite);
  introVideo.addEventListener('error', enterSite);
  introVideo.addEventListener('stalled', keepIntroMoving);
  introVideo.addEventListener('waiting', keepIntroMoving);
  introVideo.addEventListener('pause', () => {
    if (!entered && !introVideo.ended) keepIntroMoving();
  });
  introVideo.addEventListener('loadedmetadata', () => {
    const fallbackMs = Number.isFinite(introVideo.duration) ? Math.ceil(introVideo.duration * 1000) + 900 : 37000;
    introWatchdog = setTimeout(() => { if (!entered) enterSite(); }, fallbackMs);
  }, { once: true });

  ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll', 'mousemove'].forEach((eventName) => {
    window.addEventListener(eventName, unlockSoundFromAnyUserAction, { once: true, passive: true });
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      keepIntroMoving();
      tryUnmuteIntro();
    }
  });

  setTimeout(() => { if (!entered && introVideo.readyState === 0) enterSite(); }, 52000);
  startIntro();

  // Cursor orb + blink trail
  const cursor = document.getElementById('custom-cursor');
  let lastTrail = 0;
  let cx = innerWidth / 2;
  let cy = innerHeight / 2;
  let tx = cx;
  let ty = cy;

  if (!isTouch) {
    addEventListener('pointermove', (e) => {
      tx = e.clientX;
      ty = e.clientY;
      const now = performance.now();
      if (now - lastTrail > 24) {
        lastTrail = now;
        makeTrail(e.clientX, e.clientY);
      }
    }, { passive: true });

    function animateCursor() {
      cx += (tx - cx) * 0.32;
      cy += (ty - cy) * 0.32;
      cursor.style.transform = `translate3d(${cx - 27}px, ${cy - 27}px, 0)`;
      requestAnimationFrame(animateCursor);
    }
    animateCursor();
  }

  function makeTrail(x, y) {
    const dot = document.createElement('span');
    dot.className = 'trail-dot';
    const dx = (Math.random() - 0.5) * 54;
    const dy = (Math.random() - 0.5) * 54;
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    dot.style.setProperty('--dx', `${dx}px`);
    dot.style.setProperty('--dy', `${dy}px`);
    dot.style.width = dot.style.height = `${5 + Math.random() * 7}px`;
    document.body.append(dot);
    setTimeout(() => dot.remove(), 820);
  }

  // Reveal on scroll
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) entry.target.classList.add('is-visible');
    }
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
  function revealVisible() {
    document.querySelectorAll('.reveal').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.9) el.classList.add('is-visible');
    });
  }

  // Lightweight VFX canvas: stars, silk curves, white fairy sprites
  const canvas = document.getElementById('vfx-canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  let w = 0;
  let h = 0;
  let dpr = Math.min(devicePixelRatio || 1, 1.7);
  const stars = [];
  const fairies = [];
  let tick = 0;

  function resizeCanvas() {
    w = innerWidth;
    h = innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  }

  function seed() {
    stars.length = 0;
    fairies.length = 0;
    const starCount = Math.min(120, Math.floor((w * h) / 16000));
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.8 + 0.45,
        a: Math.random() * 0.7 + 0.18,
        s: Math.random() * 0.8 + 0.15,
        hue: Math.random() > 0.74 ? '255,229,178' : '177,255,249'
      });
    }
    const fairyCount = w < 720 ? 3 : 6;
    for (let i = 0; i < fairyCount; i++) {
      fairies.push({
        x: Math.random() * w,
        y: Math.random() * h * 0.78 + h * 0.08,
        baseY: 0,
        speed: Math.random() * 0.22 + 0.08,
        amp: Math.random() * 22 + 12,
        size: Math.random() * 0.45 + 0.68,
        phase: Math.random() * 6.28
      });
      fairies[i].baseY = fairies[i].y;
    }
  }

  function drawStar(star) {
    const pulse = (Math.sin(tick * star.s + star.x * 0.01) + 1) * 0.5;
    const alpha = star.a * (0.4 + pulse * 0.8);
    ctx.fillStyle = `rgba(${star.hue},${alpha})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r + pulse * 1.2, 0, Math.PI * 2);
    ctx.fill();
    if (pulse > 0.92) {
      ctx.strokeStyle = `rgba(${star.hue},${alpha * 0.62})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(star.x - 10, star.y);
      ctx.lineTo(star.x + 10, star.y);
      ctx.moveTo(star.x, star.y - 10);
      ctx.lineTo(star.x, star.y + 10);
      ctx.stroke();
    }
  }

  function drawRibbon(index, yBase, alpha, offset) {
    const gradient = ctx.createLinearGradient(0, yBase - 120, w, yBase + 120);
    gradient.addColorStop(0, `rgba(127,255,246,0)`);
    gradient.addColorStop(0.25, `rgba(171,255,250,${alpha})`);
    gradient.addColorStop(0.54, `rgba(255,242,181,${alpha * 0.72})`);
    gradient.addColorStop(0.78, `rgba(145,255,248,${alpha})`);
    gradient.addColorStop(1, `rgba(127,255,246,0)`);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = index === 0 ? 2.3 : 1.4;
    ctx.beginPath();
    const wave = Math.sin(tick * 0.24 + offset) * 70;
    ctx.moveTo(-80, yBase + wave * 0.2);
    ctx.bezierCurveTo(w * 0.22, yBase - 120 + wave, w * 0.38, yBase + 130 - wave * 0.35, w * 0.56, yBase + 18);
    ctx.bezierCurveTo(w * 0.72, yBase - 92 - wave * 0.5, w * 0.86, yBase + 105 + wave * 0.25, w + 90, yBase - 20);
    ctx.stroke();
  }

  function drawFairy(f) {
    f.x += f.speed;
    if (f.x > w + 60) f.x = -80;
    const y = f.baseY + Math.sin(tick * 1.6 + f.phase) * f.amp;
    const size = 20 * f.size;
    ctx.save();
    ctx.translate(f.x, y);
    ctx.rotate(Math.sin(tick + f.phase) * 0.18);
    ctx.globalAlpha = 0.56;
    const wing = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 1.5);
    wing.addColorStop(0, 'rgba(255,255,255,0.92)');
    wing.addColorStop(0.42, 'rgba(210,255,255,0.42)');
    wing.addColorStop(1, 'rgba(210,255,255,0)');
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.ellipse(-size * 0.8, -size * 0.16, size * 0.92, size * 0.34, -0.35, 0, Math.PI * 2);
    ctx.ellipse(size * 0.8, -size * 0.16, size * 0.92, size * 0.34, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function renderVfx() {
    tick += 0.016;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of stars) drawStar(s);
    drawRibbon(0, h * 0.36, 0.19, 0.1);
    drawRibbon(1, h * 0.62, 0.15, 1.7);
    drawRibbon(2, h * 0.76, 0.10, 3.1);
    for (const f of fairies) drawFairy(f);
    ctx.restore();
    requestAnimationFrame(renderVfx);
  }

  addEventListener('resize', resizeCanvas, { passive: true });
  resizeCanvas();
  renderVfx();
})();
