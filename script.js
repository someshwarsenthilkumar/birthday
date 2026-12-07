(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.innerWidth <= 768;

  /* ================= SOUND & MUTE CONTROL (NO AUTOPLAY) ================= */
  let audioCtx = null;
  let isMuted = false;
  let userInteracted = false;

  const soundBtn = document.getElementById('soundToggle');
  function updateSoundUi() {
    if (!soundBtn) return;
    soundBtn.textContent = isMuted ? '🔇 Sound: Off' : '🔊 Sound: On';
    soundBtn.setAttribute('aria-pressed', String(!isMuted));
  }

  function playTone(freq, duration = 0.14, type = 'triangle', peak = 0.06) {
    if (isMuted || !userInteracted) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      gain.gain.setValueAtTime(peak, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function playBirthdayTune() {
    if (isMuted || !userInteracted) return;
    [523, 659, 784, 1046, 784, 880, 1046].forEach((freq, i) => {
      setTimeout(() => playTone(freq, 0.2, 'triangle', 0.07), i * 170);
    });
  }

  soundBtn?.addEventListener('click', () => {
    userInteracted = true;
    isMuted = !isMuted;
    updateSoundUi();
    if (!isMuted) playTone(660, 0.12);
  });
  updateSoundUi();

  /* ================= LIGHTWEIGHT CANVAS CONFETTI & FIREWORKS ================= */
  const canvas = document.getElementById('fxCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  let W = window.innerWidth;
  let H = window.innerHeight;
  let sparks = [];
  let confetti = [];
  let rafId = null;

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas, { passive: true });
  resizeCanvas();

  function launchConfetti(count = isMobile ? 28 : 54) {
    if (!ctx || prefersReducedMotion) return;
    const colors = ['#e62429', '#2296f3', '#ff7aa8', '#ffd166', '#9d7bf0'];
    for (let i = 0; i < count; i++) {
      confetti.push({
        x: Math.random() * W,
        y: -10 - Math.random() * 40,
        vx: (Math.random() - 0.5) * 2.5,
        vy: 2 + Math.random() * 3,
        size: 5 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.18,
        color: colors[i % colors.length],
        life: 135 + Math.random() * 50
      });
    }
    startLoop();
  }

  function burstFirework(x, y, count = isMobile ? 34 : 56) {
    if (!ctx || prefersReducedMotion) return;
    const colors = ['#e62429', '#2296f3', '#ff7aa8', '#ffd166', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 1.5 + Math.random() * 4.2;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: colors[i % colors.length],
        size: 1.5 + Math.random() * 2.2,
        life: 52 + Math.random() * 24,
        max: 76
      });
    }
    startLoop();
  }

  function launchCelebration(withTune = false) {
    for (let i = 0; i < (isMobile ? 3 : 5); i++) {
      setTimeout(() => {
        burstFirework(W * (0.2 + Math.random() * 0.6), H * (0.2 + Math.random() * 0.42));
      }, i * 280);
    }
    launchConfetti();
    if (withTune) playBirthdayTune();
  }

  function renderFx() {
    if (!ctx || document.hidden) {
      rafId = null;
      return;
    }
    ctx.clearRect(0, 0, W, H);

    sparks = sparks.filter(s => s.life > 0);
    for (const s of sparks) {
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.04;
      s.life--;
      ctx.globalAlpha = Math.max(0, s.life / s.max);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    confetti = confetti.filter(c => c.life > 0 && c.y < H + 20);
    for (const c of confetti) {
      c.x += c.vx;
      c.y += c.vy;
      c.rot += c.vRot;
      c.life--;
      ctx.save();
      ctx.globalAlpha = Math.min(1, c.life / 40);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 3, c.size, c.size * 0.65);
      ctx.restore();
    }

    ctx.globalAlpha = 1;
    if (sparks.length || confetti.length) {
      rafId = requestAnimationFrame(renderFx);
    } else {
      rafId = null;
    }
  }

  function startLoop() {
    if (!rafId && ctx && !document.hidden) {
      rafId = requestAnimationFrame(renderFx);
    }
  }

  /* ================= 7-SCENE NAVIGATION ================= */
  const scenes = Array.from(document.querySelectorAll('.scene'));
  const stepChips = Array.from(document.querySelectorAll('.step-chip'));
  let currentSceneId = 'scene-gift';

  function showScene(sceneId) {
    currentSceneId = sceneId;
    scenes.forEach(s => s.classList.toggle('is-active', s.id === sceneId));
    stepChips.forEach(chip => {
      chip.classList.toggle('active', chip.dataset.target === sceneId);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (sceneId === 'scene-reveal') {
      launchCelebration(false);
    } else if (sceneId === 'scene-final') {
      launchCelebration(userInteracted);
    }
  }

  stepChips.forEach(chip => {
    chip.addEventListener('click', () => {
      userInteracted = true;
      showScene(chip.dataset.target);
    });
  });

  /* ================= SCENE 1 & 2: GIFT ACCEPTANCE ================= */
  const yesGiftBtn = document.getElementById('yesGiftBtn');
  const noGiftBtn = document.getElementById('noGiftBtn');
  const tryAgainBtn = document.getElementById('tryAgainBtn');
  const giftBoxWrap = document.getElementById('giftBoxWrap');
  const giftBubble = document.getElementById('giftBubble');
  let noHoverCount = 0;

  yesGiftBtn?.addEventListener('click', () => {
    userInteracted = true;
    playTone(660, 0.14);
    giftBoxWrap?.classList.add('is-opening');
    if (giftBubble) giftBubble.textContent = 'Yay!! Opening your Spider-Verse gift... 🎁✨';
    launchConfetti(32);
    setTimeout(() => {
      giftBoxWrap?.classList.remove('is-opening');
      showScene('scene-choose');
    }, 620);
  });

  noGiftBtn?.addEventListener('mouseenter', () => {
    if (noHoverCount < 2) {
      noHoverCount++;
      const dx = noHoverCount === 1 ? 36 : -36;
      noGiftBtn.style.transform = `translateX(${dx}px) rotate(${noHoverCount === 1 ? 6 : -6}deg)`;
      if (giftBubble) giftBubble.textContent = 'Hey!! That NO button is shy! 🥺';
    }
  });

  noGiftBtn?.addEventListener('click', () => {
    userInteracted = true;
    playTone(280, 0.18);
    noGiftBtn.style.transform = '';
    noHoverCount = 0;
    showScene('scene-no');
  });

  tryAgainBtn?.addEventListener('click', () => {
    userInteracted = true;
    playTone(520, 0.14);
    if (giftBubble) giftBubble.textContent = 'Spidey promises this gift is awesome! 🕷️💝';
    showScene('scene-gift');
  });

  /* ================= SCENE 3: CHOOSE YOUR SPIDEY ================= */
  const choiceCards = Array.from(document.querySelectorAll('.spidey-choice'));
  const choiceResultBox = document.getElementById('choiceResultBox');
  const choiceResultMsg = document.getElementById('choiceResultMsg');
  const goToRevealBtn = document.getElementById('goToRevealBtn');

  let spideyMessages = {
    heart: "You make every ordinary hangout feel like the best day ever, Mithunkumar! ❤️",
    web: "No matter how busy life gets, our friendship web stays unbreakable! 🕸️",
    gift: "Time for cake, loud laughs, and birthday chaos! Let's celebrate! 🎁"
  };

  choiceCards.forEach(card => {
    card.addEventListener('click', () => {
      userInteracted = true;
      playTone(720, 0.14);
      choiceCards.forEach(c => c.classList.remove('is-selected'));
      card.classList.add('is-selected');
      const key = card.dataset.choice || 'heart';
      if (choiceResultMsg) choiceResultMsg.textContent = spideyMessages[key] || spideyMessages.heart;
      choiceResultBox?.classList.remove('hidden');
      launchConfetti(22);
    });
  });

  goToRevealBtn?.addEventListener('click', () => {
    userInteracted = true;
    showScene('scene-reveal');
  });

  /* ================= SCENE 4: CAKE & CANDLES ================= */
  const candles = Array.from(document.querySelectorAll('.candle'));
  const blowBtn = document.getElementById('blowBtn');
  const micBtn = document.getElementById('micBtn');
  const candleHint = document.getElementById('candleHint');
  const afterBlowBox = document.getElementById('afterBlowBox');
  const goToCardBtn = document.getElementById('goToCardBtn');
  let blown = false;
  let micStream = null;

  function blowCandles() {
    userInteracted = true;
    if (blown) return;
    blown = true;
    candles.forEach(c => c.classList.add('out'));
    afterBlowBox?.classList.remove('hidden');
    if (candleHint) candleHint.textContent = 'Wish granted!! Happy Birthday Mithunkumar! 🎉';
    launchCelebration(true);
  }

  blowBtn?.addEventListener('click', blowCandles);
  micBtn?.addEventListener('click', async () => {
    userInteracted = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      if (candleHint) candleHint.textContent = 'Microphone unavailable here — tap BLOW THE CANDLES!';
      return;
    }
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const micCtx = new Ctx();
      const source = micCtx.createMediaStreamSource(micStream);
      const analyser = micCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      if (candleHint) candleHint.textContent = 'Mic ready! Blow gently toward your device…';
      let loud = 0;

      const check = () => {
        if (blown) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        loud = rms > 0.13 ? loud + 1 : 0;
        if (loud >= 3) {
          blowCandles();
          micStream.getTracks().forEach(t => t.stop());
          return;
        }
        requestAnimationFrame(check);
      };
      check();
    } catch (_) {
      if (candleHint) candleHint.textContent = 'Mic permission denied — tap BLOW THE CANDLES instead!';
    }
  });

  goToCardBtn?.addEventListener('click', () => {
    userInteracted = true;
    showScene('scene-card');
  });

  /* ================= SCENE 5: CARD & ROAST STICKY ================= */
  let roasts = [
    { tag: 'ROAST #01', text: "Your age is increasing faster than Spider-Man's web speed!" },
    { tag: 'ROAST #02', text: 'Even Doctor Octopus has better time management!' },
    { tag: 'ROAST #03', text: 'With great age comes absolutely no responsibility!' },
    { tag: 'ROAST #04', text: "The multiverse wasn't ready for your nonsense!" }
  ];
  let roastIdx = 0;
  const roastTextEl = document.getElementById('roastStickyText');
  const nextRoastBtn = document.getElementById('nextRoastStickyBtn');

  nextRoastBtn?.addEventListener('click', () => {
    userInteracted = true;
    roastIdx = (roastIdx + 1) % roasts.length;
    if (roastTextEl) roastTextEl.textContent = `${roasts[roastIdx].tag}: ${roasts[roastIdx].text}`;
    playTone(560 + roastIdx * 60, 0.12);
  });

  document.getElementById('goToScrapbookBtn')?.addEventListener('click', () => {
    userInteracted = true;
    showScene('scene-scrapbook');
  });

  /* ================= SCENE 6: 8-PHOTO SCRAPBOOK & LIGHTBOX ================= */
  let photosData = [];
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lbImg');
  const lbCounter = document.getElementById('lbCounter');
  const lbCaption = document.getElementById('lbCaption');
  const lbZoomBtn = document.getElementById('lbZoomBtn');
  let lbIndex = 0;
  let lbZoomed = false;

  function syncPhotosFromDom() {
    const cards = Array.from(document.querySelectorAll('.polaroid'));
    photosData = cards.map((card, idx) => {
      const btn = card.querySelector('.polaroid-btn');
      const img = card.querySelector('img');
      const cap = card.querySelector('figcaption');
      return {
        index: idx,
        url: btn?.dataset.fullUrl || img?.getAttribute('src') || '',
        alt: img?.getAttribute('alt') || `Friendship memory ${idx + 1}`,
        caption: cap?.textContent || ''
      };
    });
  }
  syncPhotosFromDom();

  function updateLb(idx) {
    if (!photosData.length) return;
    lbIndex = (idx + photosData.length) % photosData.length;
    const item = photosData[lbIndex];
    lbZoomed = false;
    lbImg?.classList.remove('is-zoomed');
    if (lbZoomBtn) lbZoomBtn.textContent = '🔍 Zoom In';
    if (lbImg) {
      lbImg.src = item.url;
      lbImg.alt = item.alt;
    }
    if (lbCounter) lbCounter.textContent = `${lbIndex + 1} / ${photosData.length}`;
    if (lbCaption) lbCaption.textContent = item.caption;
  }

  function openLightbox(idx) {
    userInteracted = true;
    if (!lightbox) return;
    lightbox.hidden = false;
    updateLb(idx);
    requestAnimationFrame(() => lightbox.classList.add('is-open'));
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.classList.remove('is-open');
    setTimeout(() => {
      lightbox.hidden = true;
    }, 220);
  }

  document.querySelectorAll('.polaroid-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      openLightbox(Number(btn.dataset.photoIndex || 0));
    });
  });

  document.getElementById('lbCloseBtn')?.addEventListener('click', closeLightbox);
  document.getElementById('lbPrevBtn')?.addEventListener('click', () => updateLb(lbIndex - 1));
  document.getElementById('lbNextBtn')?.addEventListener('click', () => updateLb(lbIndex + 1));
  lbZoomBtn?.addEventListener('click', () => {
    lbZoomed = !lbZoomed;
    lbImg?.classList.toggle('is-zoomed', lbZoomed);
    lbZoomBtn.textContent = lbZoomed ? '🔍 Zoom Out' : '🔍 Zoom In';
  });
  lbImg?.addEventListener('click', () => lbZoomBtn?.click());
  lightbox?.addEventListener('click', e => {
    if (e.target === lightbox) closeLightbox();
  });

  document.addEventListener('keydown', e => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') updateLb(lbIndex - 1);
    else if (e.key === 'ArrowRight') updateLb(lbIndex + 1);
  });

  document.getElementById('goToFinalBtn')?.addEventListener('click', () => {
    userInteracted = true;
    showScene('scene-final');
  });

  /* ================= SCENE 7: FINAL & REPLAY ================= */
  document.getElementById('moreFireworksBtn')?.addEventListener('click', () => {
    userInteracted = true;
    launchCelebration(true);
  });

  document.getElementById('replayAllBtn')?.addEventListener('click', () => {
    userInteracted = true;
    blown = false;
    candles.forEach(c => c.classList.remove('out'));
    afterBlowBox?.classList.add('hidden');
    if (candleHint) candleHint.textContent = 'Tap BLOW THE CANDLES or use your mic!';
    choiceCards.forEach(c => c.classList.remove('is-selected'));
    choiceResultBox?.classList.add('hidden');
    showScene('scene-gift');
  });

  /* ================= HYDRATE FROM FLASK APIS ================= */
  fetch('/api/birthday')
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      if (!d || !Array.isArray(d.spidey_choices)) return;
      d.spidey_choices.forEach(item => {
        if (item.id && item.message) spideyMessages[item.id] = item.message;
      });
    })
    .catch(() => {});

  fetch('/api/roasts')
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      if (d && Array.isArray(d.roasts) && d.roasts.length) {
        roasts = d.roasts;
        if (roastTextEl) roastTextEl.textContent = `${roasts[0].tag}: ${roasts[0].text}`;
      }
    })
    .catch(() => {});

  fetch('/api/photos')
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      if (d && Array.isArray(d.photos) && d.photos.length) {
        photosData = d.photos;
      }
    })
    .catch(() => {});
})();
