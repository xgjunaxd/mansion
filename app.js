(() => {
  const FRAME_COUNT = 360;
  const REDUCED_MOTION_FRAME = 359;

  // 5 architectural journey beats aligned to Kairo Residences 1080p sequence:
  // 0 (0.00..0.21): Maquette on blueprint ("ONE LINE. AN ENTIRE HOME.") + 4 bottom thumbnails
  // 1 (0.21..0.31): Entrance glass pivot push ("YOUR JOURNEY STARTS HERE.")
  // 2 (0.31..0.55): Living pavilion & linear hearth ("SPACE FOLLOWS THE JOURNEY.")
  // 3 (0.55..0.80): Infinity terrace & ocean cliffs ("THE VIEW WAS DESIGNED FIRST.") + SUNSET / MIDNIGHT
  // 4 (0.80..1.00): Isometric cutaway + spec dossier ("RESIDENCE 04 / YOUR ODYSSEY ENDS AT THE HORIZON.")
  const ACTS = [
    { start: 0.0, end: 0.21, jump: 0.02 },
    { start: 0.21, end: 0.31, jump: 0.24 },
    { start: 0.31, end: 0.55, jump: 0.39 },
    { start: 0.55, end: 0.80, jump: 0.63 },
    { start: 0.80, end: 1.01, jump: 0.96 },
  ];

  const header = document.getElementById("siteHeader");
  const odysseySequence = document.getElementById("odysseySequence");
  const odysseyStage = document.getElementById("odysseyStage");
  const stagePoster = document.getElementById("stagePoster");
  const canvas = document.getElementById("stageCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const midnightLayer = document.getElementById("midnightLayer");

  const actHeads = [...document.querySelectorAll(".act-head")];
  const actDots = [...document.querySelectorAll(".act-dot")];
  const thumbStrip = document.getElementById("thumbStrip");
  const thumbCards = [...document.querySelectorAll(".thumb-card")];
  const atmosphereToggle = document.getElementById("atmosphereToggle");
  const atmoBtns = [...document.querySelectorAll(".atmo-btn")];
  const cutawayHud = document.getElementById("cutawayHud");
  const navNightBtn = document.getElementById("navNightBtn");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frameCache = new Array(FRAME_COUNT);
  let targetProgress = 0;
  let currentProgress = 0;
  let lastDrawnFrame = -1;
  let rafId = 0;
  let activeActIndex = 0;
  let midnightEnabled = false;

  function framePath(index) {
    return `assets/frames/frame_${String(index + 1).padStart(4, "0")}.webp`;
  }

  function loadFrame(index) {
    if (index < 0 || index >= FRAME_COUNT || frameCache[index]) return;
    const img = new Image();
    img.decoding = "async";
    img.src = framePath(index);
    img.onload = () => {
      if (index === 0 || Math.abs(index - Math.round(currentProgress * (FRAME_COUNT - 1))) <= 3) {
        canvas.classList.add("is-ready");
        drawFrame(Math.round(currentProgress * (FRAME_COUNT - 1)));
      }
    };
    frameCache[index] = img;
  }

  function preloadPriorityFrames() {
    loadFrame(0);
    loadFrame(REDUCED_MOTION_FRAME);
    for (let i = 0; i < FRAME_COUNT; i += 8) {
      loadFrame(i);
    }
    let next = 1;
    const batchLoad = () => {
      const limit = Math.min(FRAME_COUNT, next + 12);
      for (; next < limit; next++) {
        loadFrame(next);
      }
      if (next < FRAME_COUNT) {
        if ("requestIdleCallback" in window) {
          window.requestIdleCallback(batchLoad, { timeout: 250 });
        } else {
          setTimeout(batchLoad, 36);
        }
      }
    };
    setTimeout(batchLoad, 80);
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(odysseyStage.clientWidth * dpr));
    const height = Math.max(1, Math.floor(odysseyStage.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      lastDrawnFrame = -1;
      drawFrame(Math.round(currentProgress * (FRAME_COUNT - 1)));
    }
  }

  function findNearestLoadedFrame(targetIndex) {
    const exact = frameCache[targetIndex];
    if (exact && exact.complete && exact.naturalWidth > 0) return exact;
    for (let offset = 1; offset < FRAME_COUNT; offset++) {
      if (targetIndex + offset < FRAME_COUNT) {
        const f = frameCache[targetIndex + offset];
        if (f && f.complete && f.naturalWidth > 0) return f;
      }
      if (targetIndex - offset >= 0) {
        const b = frameCache[targetIndex - offset];
        if (b && b.complete && b.naturalWidth > 0) return b;
      }
    }
    return stagePoster.complete && stagePoster.naturalWidth > 0 ? stagePoster : null;
  }

  function drawCover(img) {
    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    if (!cw || !ch || !iw || !ih) return;

    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawFrame(frameIndex) {
    const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, frameIndex));
    const img = findNearestLoadedFrame(clamped);
    if (!img) return;
    if (clamped === lastDrawnFrame && img === frameCache[clamped]) return;
    drawCover(img);
    if (img === frameCache[clamped]) {
      lastDrawnFrame = clamped;
    }
  }

  function setAtmosphereMode(mode) {
    midnightEnabled = mode === "midnight";
    atmoBtns.forEach((btn) => btn.classList.toggle("is-active", btn.dataset.mode === mode));
    navNightBtn.classList.toggle("is-active", midnightEnabled);
    updateMidnightVisibility();
  }

  function updateMidnightVisibility() {
    const onPoolStage = activeActIndex === 3;
    midnightLayer.classList.toggle("is-active", midnightEnabled && onPoolStage);
  }

  function updateUI(progress) {
    let idx = 0;
    for (let i = 0; i < ACTS.length; i++) {
      if (progress >= ACTS[i].start && progress < ACTS[i].end) {
        idx = i;
        break;
      }
    }
    if (progress >= ACTS[ACTS.length - 1].start) {
      idx = ACTS.length - 1;
    }
    activeActIndex = idx;

    const rect = odysseySequence.getBoundingClientRect();
    header.classList.toggle("is-solid", rect.bottom <= header.offsetHeight + 16);

    actHeads.forEach((el, i) => el.classList.toggle("is-active", i === idx));
    actDots.forEach((dot, i) => dot.classList.toggle("is-active", i === idx));

    thumbStrip.classList.toggle("is-visible", idx === 0);
    atmosphereToggle.classList.toggle("is-visible", idx === 3);
    cutawayHud.classList.toggle("is-visible", idx === 4);

    // Highlight closest thumbnail on Act 0
    thumbCards.forEach((card, i) => card.classList.toggle("is-current", i === 0));
    updateMidnightVisibility();
  }

  function computeScrollProgress() {
    if (reducedMotion) return 1;
    const rect = odysseySequence.getBoundingClientRect();
    const distance = Math.max(1, odysseySequence.offsetHeight - window.innerHeight);
    return Math.min(1, Math.max(0, -rect.top / distance));
  }

  function tick() {
    rafId = 0;
    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) < 0.0005) {
      currentProgress = targetProgress;
    } else {
      currentProgress += diff * 0.22;
      rafId = window.requestAnimationFrame(tick);
    }

    const frameIndex = reducedMotion
      ? REDUCED_MOTION_FRAME
      : Math.round(currentProgress * (FRAME_COUNT - 1));
    drawFrame(frameIndex);
    updateUI(currentProgress);
  }

  function requestRender() {
    targetProgress = computeScrollProgress();
    if (!rafId) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function scrollToProgress(p) {
    const distance = Math.max(1, odysseySequence.offsetHeight - window.innerHeight);
    const top = odysseySequence.offsetTop + p * distance;
    window.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
  }

  document.querySelectorAll("[data-jump]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      if (!mobileNav.hidden) {
        mobileNav.hidden = true;
        mobileMenuBtn.setAttribute("aria-expanded", "false");
      }
      scrollToProgress(Number(el.dataset.jump || 0));
    });
  });

  document.getElementById("prevActBtn").addEventListener("click", () => {
    const prev = Math.max(0, activeActIndex - 1);
    scrollToProgress(ACTS[prev].jump);
  });

  document.getElementById("nextActBtn").addEventListener("click", () => {
    const next = Math.min(ACTS.length - 1, activeActIndex + 1);
    scrollToProgress(ACTS[next].jump);
  });

  document.getElementById("replayJourneyBtn").addEventListener("click", (e) => {
    e.preventDefault();
    scrollToProgress(0);
  });

  // SUNSET / MIDNIGHT toggle & Top Nav "NIGHT" shortcut
  atmoBtns.forEach((btn) => {
    btn.addEventListener("click", () => setAtmosphereMode(btn.dataset.mode));
  });

  navNightBtn.addEventListener("click", () => {
    setAtmosphereMode("midnight");
    scrollToProgress(0.63);
  });

  // Mobile Menu
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mobileNav = document.getElementById("mobileNav");
  mobileMenuBtn.addEventListener("click", () => {
    const open = mobileNav.hidden;
    mobileNav.hidden = !open;
    mobileMenuBtn.setAttribute("aria-expanded", String(open));
  });
  mobileNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      mobileNav.hidden = true;
      mobileMenuBtn.setAttribute("aria-expanded", "false");
    });
  });

  // Modals: Private Viewing, Client Portal, 1080p Film
  const bookingModal = document.getElementById("bookingModal");
  const portalModal = document.getElementById("portalModal");
  const filmModal = document.getElementById("filmModal");
  const journeyFilmVideo = document.getElementById("journeyFilmVideo");

  function closeFilm() {
    journeyFilmVideo.pause();
    filmModal.hidden = true;
  }

  document.querySelectorAll(".open-booking-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      mobileNav.hidden = true;
      bookingModal.hidden = false;
      document.getElementById("bookName").focus();
    });
  });
  document.getElementById("closeBookingBtn").addEventListener("click", () => {
    bookingModal.hidden = true;
  });
  bookingModal.addEventListener("click", (e) => {
    if (e.target === bookingModal) bookingModal.hidden = true;
  });

  document.getElementById("openPortalBtn").addEventListener("click", () => {
    portalModal.hidden = false;
    document.getElementById("portalEmail").focus();
  });
  document.getElementById("closePortalBtn").addEventListener("click", () => {
    portalModal.hidden = true;
  });
  portalModal.addEventListener("click", (e) => {
    if (e.target === portalModal) portalModal.hidden = true;
  });

  document.getElementById("openFilmBtn").addEventListener("click", () => {
    filmModal.hidden = false;
    journeyFilmVideo.currentTime = 0;
    journeyFilmVideo.play().catch(() => {});
  });
  document.getElementById("closeFilmBtn").addEventListener("click", closeFilm);
  filmModal.addEventListener("click", (e) => {
    if (e.target === filmModal) closeFilm();
  });

  // Form Submissions
  document.getElementById("bookingForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("bookEmail").value.trim();
    document.getElementById("bookingStatus").textContent = `Private viewing request confirmed — architectural brief sent to ${email}.`;
    e.target.reset();
  });

  document.getElementById("portalForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const code = document.getElementById("portalCode").value.trim();
    document.getElementById("portalStatus").textContent = `Dossier vault unlocked for ${code || "KR-04"} — CAD & engineering sheets ready.`;
    e.target.reset();
  });

  document.getElementById("contactForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("contactEmail").value.trim();
    const estate = document.getElementById("contactEstate").value;
    document.getElementById("contactStatus").textContent = `Architectural dossier for ${estate} queued for ${email}.`;
    e.target.reset();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!bookingModal.hidden) bookingModal.hidden = true;
    if (!portalModal.hidden) portalModal.hidden = true;
    if (!filmModal.hidden) closeFilm();
  });

  window.addEventListener("scroll", requestRender, { passive: true });
  window.addEventListener("resize", () => {
    resizeCanvas();
    requestRender();
  });

  resizeCanvas();
  if (reducedMotion) {
    loadFrame(REDUCED_MOTION_FRAME);
    currentProgress = 1;
    targetProgress = 1;
    drawFrame(REDUCED_MOTION_FRAME);
    updateUI(1);
  } else {
    preloadPriorityFrames();
    currentProgress = computeScrollProgress();
    targetProgress = currentProgress;
    drawFrame(Math.round(currentProgress * (FRAME_COUNT - 1)));
    updateUI(currentProgress);
  }
})();
