(() => {
  const reader = document.querySelector('[data-article-reader]');
  const src = document.querySelector('.article-body[data-audio-src]')?.dataset.audioSrc;
  if (!reader || !src) return;

  const audio = new Audio();
  audio.preload = 'metadata';
  const play = reader.querySelector('[data-reader-play]');
  const mute = reader.querySelector('[data-reader-mute]');
  const slider = reader.querySelector('[data-reader-progress]');
  const current = reader.querySelector('[data-reader-current]');
  const duration = reader.querySelector('[data-reader-duration]');
  const remaining = reader.querySelector('[data-reader-remaining]');
  const status = reader.querySelector('[data-reader-status]');
  const speeds = reader.querySelectorAll('[data-speed]');

  const formatTime = seconds => {
    if (!Number.isFinite(seconds)) return '--:--';
    const whole = Math.max(0, Math.floor(seconds));
    const fields = [Math.floor(whole / 60) % 60, whole % 60];
    if (whole >= 3600) fields.unshift(Math.floor(whole / 3600));
    return fields.map((n, i) => i ? String(n).padStart(2, '0') : n).join(':');
  };

  function updateTimeline() {
    const hasDuration = Number.isFinite(audio.duration) && audio.duration > 0;
    slider.disabled = !hasDuration;
    slider.value = hasDuration ? 100 * audio.currentTime / audio.duration : 0;
    slider.style.setProperty('--played', slider.value + '%');
    current.textContent = formatTime(audio.currentTime);
    duration.textContent = formatTime(audio.duration);
    remaining.textContent = hasDuration
      ? '-' + formatTime((audio.duration - audio.currentTime) / audio.playbackRate)
      : '--:--';
    slider.setAttribute('aria-valuetext', current.textContent + ' of ' + duration.textContent);
  }

  const wave = reader.querySelector('[data-reader-wave]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const levels = new Float32Array(36);
  const bars = Array.from({ length: levels.length * 2 }, () => document.createElement('span'));
  wave.replaceChildren(...bars);

  // Sample the MP3's volume and send each peak outwards from the center.
  const samples = new Float32Array(2048);
  let context;
  let analyser;
  let frame;
  let lastSample = 0;

  function drawWave(now) {
    if (now - lastSample >= 40) {
      lastSample = now;
      analyser.getFloatTimeDomainData(samples);
      let energy = 0;
      for (const sample of samples) energy += sample * sample;
      const rms = Math.sqrt(energy / samples.length);
      levels.copyWithin(1, 0);
      levels[0] = Math.min(1, Math.sqrt(rms * 4));
      levels.forEach((level, i) => {
        const height = 0.06 + 0.94 * level * (1 - i / levels.length);
        const scale = 'scaleY(' + height.toFixed(3) + ')';
        bars[levels.length - 1 - i].style.transform = scale;
        bars[levels.length + i].style.transform = scale;
      });
    }
    frame = requestAnimationFrame(drawWave);
  }

  function syncWave() {
    cancelAnimationFrame(frame);
    if (analyser && !audio.paused && !audio.muted && !audio.error && !reducedMotion.matches) {
      frame = requestAnimationFrame(drawWave);
    } else {
      levels.fill(0);
      bars.forEach(bar => bar.style.removeProperty('transform'));
    }
  }

  // Keep native playback available when Web Audio cannot analyse the source.
  async function connectWave() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context || location.protocol === 'file:' || new URL(audio.src).origin !== location.origin) return;
    try {
      context ??= new Context();
      if (context.state !== 'running') await context.resume();
      if (!analyser) {
        const node = context.createAnalyser();
        node.fftSize = samples.length;
        node.connect(context.destination);
        context.createMediaElementSource(audio).connect(node);
        analyser = node;
      }
      syncWave();
    } catch {
      // Analysis is optional. The media element can still play independently.
    }
  }

  function updateState() {
    const playing = !audio.paused && !audio.ended && !audio.error;
    reader.classList.toggle('is-playing', playing);
    reader.classList.toggle('is-muted', audio.muted);
    play.setAttribute('aria-label', playing ? 'Pause article audio' : 'Play article audio');
    mute.setAttribute('aria-label', audio.muted ? 'Unmute audio' : 'Mute audio');
    if (audio.error) status.textContent = 'Audio unavailable';
    else if (audio.ended) status.textContent = 'Finished';
    else if (playing) status.textContent = audio.muted ? 'Playing · muted' : 'Playing';
    else status.textContent = audio.currentTime ? 'Paused' : 'Ready to play';
    syncWave();
  }

  play.addEventListener('click', () => {
    if (!audio.paused) return audio.pause();
    if (audio.error) audio.load();
    connectWave();
    audio.play().catch(error => {
      if (error.name === 'AbortError') return;
      updateState();
      if (!audio.error) status.textContent = 'Playback blocked';
    });
  });

  mute.addEventListener('click', () => { audio.muted = !audio.muted; });
  slider.addEventListener('input', () => {
    if (slider.disabled) return;
    audio.currentTime = audio.duration * slider.value / 100;
    updateTimeline();
  });
  speeds.forEach(button => button.addEventListener('click', () => {
    audio.playbackRate = Number(button.dataset.speed);
    speeds.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    updateTimeline();
  }));

  for (const event of ['play', 'pause', 'ended', 'volumechange', 'error']) {
    audio.addEventListener(event, updateState);
  }
  for (const event of ['loadedmetadata', 'durationchange', 'timeupdate', 'ended']) {
    audio.addEventListener(event, updateTimeline);
  }
  reducedMotion.addEventListener?.('change', syncWave);
  window.addEventListener('pagehide', () => audio.pause());
  audio.src = src;
  updateTimeline();
})();
