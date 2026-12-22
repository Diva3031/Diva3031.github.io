(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (selector, root = document) => root.querySelector(selector);
  const random = (min, max) => Math.random() * (max - min) + min;

  /* ===== 1. 动态壁纸：星屑 + 樱花粒子 ===== */
  const canvas = $('#sakura-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');

    if (ctx) {
      let width = 0;
      let height = 0;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let particles = [];

      const resize = () => {
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const count = Math.min(90, Math.max(30, Math.floor((width * height) / 24000)));
        particles = Array.from({ length: count }, () => ({
          x: random(0, width),
          y: random(0, height),
          r: random(1.2, 3.4),
          speed: random(0.25, 0.9),
          drift: random(-0.35, 0.35),
          angle: random(0, Math.PI * 2),
          spin: random(-0.02, 0.02),
          alpha: random(0.25, 0.8),
          hue: Math.random() > 0.35 ? 330 : 190
        }));
      };

      const draw = () => {
        ctx.clearRect(0, 0, width, height);

        for (const p of particles) {
          p.y += p.speed;
          p.x += p.drift + Math.sin(p.angle) * 0.25;
          p.angle += p.spin;

          if (p.y > height + 12) {
            p.y = -12;
            p.x = random(0, width);
          }
          if (p.x > width + 12) p.x = -12;
          if (p.x < -12) p.x = width + 12;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = `hsla(${p.hue}, 100%, 78%, 0.9)`;
          ctx.shadowColor = `hsla(${p.hue}, 100%, 70%, 0.9)`;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.7, p.r * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (!reduceMotion) requestAnimationFrame(draw);
      };

      resize();
      window.addEventListener('resize', resize, { passive: true });
      draw();
    }
  }

  /* ===== 2. 光标光晕 ===== */
  const glow = $('#cursor-glow');
  if (glow && !reduceMotion && window.matchMedia('(pointer: fine)').matches) {
    let gx = window.innerWidth / 2;
    let gy = window.innerHeight / 2;
    let tx = gx;
    let ty = gy;

    window.addEventListener('pointermove', (event) => {
      tx = event.clientX;
      ty = event.clientY;
    }, { passive: true });

    const follow = () => {
      gx += (tx - gx) * 0.12;
      gy += (ty - gy) * 0.12;
      glow.style.transform = `translate3d(${gx}px, ${gy}px, 0) translate(-50%, -50%)`;
      requestAnimationFrame(follow);
    };

    follow();
  }

  /* ===== 3. 滚动出现动画 ===== */
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const targets = document.querySelectorAll(
      '.post-entry, .first-entry, .post-content h2, .post-content h3, .post-content blockquote, .post-content img'
    );

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

    targets.forEach((el) => {
      el.classList.add('reveal');
      io.observe(el);
    });
  }

  /* ===== 4. 音乐播放器 ===== */
  const player = $('#music-player');
  if (!player) return;

  const audio = $('#music-audio');
  const titleEl = $('#music-title');
  const artistEl = $('#music-artist');
  const toggleBtn = $('#music-toggle');
  const nextBtn = $('#music-next');
  const progressBar = $('#music-progress-bar');
  const timeEl = $('#music-time');
  const volume = $('#music-volume');

  const MUSIC_CONFIG = {
    // false：使用内置星夜氛围音乐，不需要 MP3
    // true：播放 static/music/ 下的 MP3；失败时自动回退内置音乐
    useLocalTracks: false,
    tracks: [
      { title: '星夜漫游', artist: '我的歌单', src: '/music/theme.mp3' },
      { title: '樱花微风', artist: '我的歌单', src: '/music/sakura.mp3' }
    ]
  };

  const SYNTH_PRESETS = [
    {
      title: '星夜漫游',
      notes: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 659.25],
      pattern: [0, 2, 4, 5, 4, 2, 3, 1, 0, 4, 5, 6, 5, 3, 2, 1],
      tempo: 340
    },
    {
      title: '樱花微风',
      notes: [293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 739.99],
      pattern: [0, 1, 2, 4, 3, 2, 1, 0, 2, 3, 5, 4, 3, 2, 1, 0],
      tempo: 400
    },
    {
      title: '电子梦境',
      notes: [220.00, 261.63, 329.63, 392.00, 440.00, 523.25, 659.25],
      pattern: [0, 2, 4, 6, 5, 4, 2, 0, 1, 3, 5, 4, 3, 2, 1, 0],
      tempo: 300
    }
  ];

  let localIndex = 0;
  let synthIndex = 0;
  let isPlaying = false;
  let usingSynth = false;
  let synthCtx = null;
  let synthTimer = null;
  let synthGain = null;
  let synthStart = 0;
  let synthStep = 0;

  const currentSynth = () => SYNTH_PRESETS[synthIndex % SYNTH_PRESETS.length];

  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const setProgress = (ratio) => {
    const safe = Math.max(0, Math.min(1, ratio));
    progressBar.style.width = `${safe * 100}%`;
  };

  const setPlayingUI = (playing) => {
    isPlaying = playing;
    player.classList.toggle('is-playing', playing);
    toggleBtn.textContent = playing ? '❚❚' : '▶';
    toggleBtn.setAttribute('aria-label', playing ? '暂停' : '播放');
  };

  const ensureSynthCtx = () => {
    if (!synthCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      synthCtx = new AC();
    }
    if (synthCtx.state === 'suspended') synthCtx.resume();
    return synthCtx;
  };

  const stopSynth = () => {
    if (synthTimer) {
      clearInterval(synthTimer);
      synthTimer = null;
    }
    if (synthGain) {
      try { synthGain.disconnect(); } catch (error) {}
      synthGain = null;
    }
    usingSynth = false;
  };

  const startSynth = () => {
    if (!ensureSynthCtx()) return;
    stopSynth();
    usingSynth = true;
    audio.pause();

    const preset = currentSynth();
    titleEl.textContent = preset.title;
    artistEl.textContent = '内置氛围音乐';

    synthGain = synthCtx.createGain();
    synthGain.gain.value = (Number(volume.value) / 100) * 0.35;
    synthGain.connect(synthCtx.destination);

    synthStep = 0;
    synthStart = performance.now();

    const playNote = () => {
      if (!usingSynth || !synthCtx) return;

      const freq = preset.notes[preset.pattern[synthStep % preset.pattern.length]];
      const now = synthCtx.currentTime;
      const osc = synthCtx.createOscillator();
      const gain = synthCtx.createGain();

      osc.type = synthStep % 4 === 0 ? 'triangle' : 'sine';
      osc.frequency.value = freq;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      osc.connect(gain);
      gain.connect(synthGain);
      osc.start(now);
      osc.stop(now + 0.58);

      synthStep += 1;

      const elapsed = (performance.now() - synthStart) / 1000;
      setProgress((elapsed % 180) / 180);
      timeEl.textContent = formatTime(elapsed % 180);
    };

    playNote();
    synthTimer = setInterval(playNote, preset.tempo);
    setPlayingUI(true);
  };

  const pauseSynth = () => {
    stopSynth();
    setPlayingUI(false);
  };

  const updateLabels = () => {
    const track = MUSIC_CONFIG.tracks[localIndex];
    titleEl.textContent = track?.title || '星夜电台';
    artistEl.textContent = track?.artist || '点击播放';
  };

  const playLocalOrSynth = async () => {
    const track = MUSIC_CONFIG.tracks[localIndex];

    if (!MUSIC_CONFIG.useLocalTracks || !track || !track.src) {
      startSynth();
      return;
    }

    ensureSynthCtx();
    stopSynth();
    titleEl.textContent = track.title;
    artistEl.textContent = track.artist;
    audio.src = track.src;
    audio.volume = Number(volume.value) / 100;

    try {
      await audio.play();
      setPlayingUI(true);
    } catch (error) {
      startSynth();
    }
  };

  toggleBtn.addEventListener('click', async () => {
    ensureSynthCtx();

    if (isPlaying) {
      if (usingSynth) {
        pauseSynth();
      } else {
        audio.pause();
        setPlayingUI(false);
      }
      return;
    }

    if (usingSynth) {
      startSynth();
      return;
    }

    if (audio.src) {
      try {
        await audio.play();
        setPlayingUI(true);
        return;
      } catch (error) {
        startSynth();
        return;
      }
    }

    await playLocalOrSynth();
  });

  nextBtn.addEventListener('click', () => {
    if (MUSIC_CONFIG.useLocalTracks) {
      localIndex = (localIndex + 1) % MUSIC_CONFIG.tracks.length;
    } else {
      synthIndex = (synthIndex + 1) % SYNTH_PRESETS.length;
    }

    stopSynth();
    audio.pause();
    audio.removeAttribute('src');
    usingSynth = false;
    setPlayingUI(false);
    playLocalOrSynth();
  });

  volume.addEventListener('input', () => {
    const value = Number(volume.value) / 100;
    audio.volume = value;
    if (synthGain) synthGain.gain.value = value * 0.35;
  });

  audio.addEventListener('timeupdate', () => {
    if (usingSynth) return;

    const duration = audio.duration;
    if (Number.isFinite(duration) && duration > 0) {
      setProgress(audio.currentTime / duration);
      timeEl.textContent = formatTime(audio.currentTime);
    }
  });

  audio.addEventListener('ended', () => {
    localIndex = (localIndex + 1) % MUSIC_CONFIG.tracks.length;
    playLocalOrSynth();
  });

  updateLabels();
  setProgress(0);
})();
