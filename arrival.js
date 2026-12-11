(() => {
  const section = document.querySelector('#journey');
  const video = section.querySelector('video');
  const backdrop = section.querySelector('canvas');
  const context = backdrop.getContext('2d');
  const standaloneFacade = document.documentElement.dataset.exhibit === 'apartment';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-width:620px) and (orientation:portrait)');
  const screen = section.querySelector('.journey-screen');
  const facade = section.querySelector('.facade-screen');
  const film = section.querySelector('.journey-film');
  const loadProgress = section.querySelector('.journey-loading progress');
  const loadPercent = section.querySelector('.journey-loading-percent');
  const frameStatus = section.querySelector('.journey-frame-status');
  // Buffer through the arrival-to-construction transition before prompting to scroll.
  const introDuration = 6;
  const clamp = value => Math.max(0, Math.min(1, value));

  function reveal(progress) {
    const ready = progress >= .84;
    facade.inert = !ready;
    film.style.opacity = 1 - clamp((progress - .79) / .05);
    if (ready || progress < .72) {
      video.style.transform = '';
      return;
    }
    // The portrait edit ends on a 665px-wide crop of the 1280px landscape frame.
    const matrix = document.getElementById('scene').getScreenCTM();
    if (!matrix) return;
    const rect = screen.getBoundingClientRect();
    const fit = getComputedStyle(video).objectFit === 'cover' ? Math.max : Math.min;
    const sceneWidth = portrait.matches ? 768 * 665 / 1280 : 768;
    const sceneHeight = portrait.matches ? sceneWidth * 16 / 9 : 432;
    const scale = fit(video.offsetWidth / sceneWidth, video.offsetHeight / sceneHeight);
    const t = clamp((progress - .72) / .1);
    const mix = t*t*(3-2*t);
    const zoom = 1 + (matrix.a / scale - 1) * mix;
    const x = (matrix.e + 384 * matrix.a - rect.left - video.offsetLeft - video.offsetWidth / 2) * mix;
    const y = (matrix.f + 232 * matrix.d - rect.top - video.offsetTop - video.offsetHeight / 2) * mix;
    video.style.transformOrigin = 'center';
    video.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
  }

  let scheduled = 0;
  let target = 0;
  let failed = false;
  let frameStatusTimer = 0;

  function showFrameStatus(waiting) {
    if (waiting) {
      if (!frameStatusTimer && !frameStatus.textContent) {
        frameStatusTimer = setTimeout(() => {
          frameStatusTimer = 0;
          frameStatus.textContent = 'Загружаем кадр…';
        }, 150);
      }
      return;
    }
    clearTimeout(frameStatusTimer);
    frameStatusTimer = 0;
    if (frameStatus.textContent) frameStatus.textContent = '';
  }

  function updateLoading(moving, filmVisible) {
    const buffered = video.buffered;
    const introEnd = Number.isFinite(video.duration) ? Math.min(introDuration, video.duration) : introDuration;
    let introBuffered = 0;
    let targetBuffered = false;
    for (let i = 0; i < buffered.length; i++) {
      const start = buffered.start(i);
      const end = buffered.end(i);
      if (start === 0) introBuffered = end;
      if (start <= target && target < end) targetBuffered = true;
    }
    const percent = Math.floor(clamp(introBuffered / introEnd) * 100);
    if (loadProgress.value !== percent) {
      loadProgress.value = percent;
      loadPercent.textContent = percent + '%';
    }
    section.classList.toggle('intro-ready', percent === 100);
    showFrameStatus(moving && filmVisible && (!targetBuffered || video.readyState < 2));
  }

  function seek() {
    if (!video.seeking && video.readyState >= 1 && Math.abs(video.currentTime - target) > .016) {
      video.currentTime = target;
    }
  }

  function update() {
    scheduled = 0;
    if (!section.classList.contains('scrub')) return;
    const distance = section.offsetHeight - screen.offsetHeight;
    const offset = screen.getBoundingClientRect().top - section.getBoundingClientRect().top;
    const progress = Math.min(1, Math.max(0, offset / distance));
    const moving = progress > .006;
    section.classList.toggle('moving', moving);
    if (progress < .72 && current !== 1) select(1);
    reveal(progress);
    // Leave the last view in place before the next section scrolls over it.
    target = Number.isFinite(video.duration) ? Math.min(progress / .79, 1) * (video.duration - 1 / 24) : 0;
    updateLoading(moving, progress < .84);
    if (!Number.isFinite(video.duration)) return;
    seek();
  }

  function schedule() {
    if (!scheduled) scheduled = requestAnimationFrame(update);
  }

  function paint() {
    if (context && video.readyState >= 2) context.drawImage(video,0,0,96,54);
    seek();
    schedule();
  }

  let requested;
  let pending;
  let objectUrl;

  async function configure() {
    const active = !standaloneFacade && !failed && !reduced.matches && !navigator.connection?.saveData;
    section.classList.toggle('scrub',active);
    if (!active) {
      reveal(1);
      showFrameStatus(false);
      target = 0;
      if (video.readyState >= 1) video.currentTime = 0;
      return;
    }
    update();
    const source = portrait.matches ? video.dataset.mobileSrc : video.dataset.src;
    if (requested === source) return;
    requested = source;
    pending?.abort();
    pending = new AbortController();
    const {signal} = pending;
    video.poster = portrait.matches ? video.dataset.mobilePoster : video.dataset.poster;
    try {
      // Seek directly on hosts with range support. Local previews can use a blob.
      const response = await fetch(source, {signal, headers: {Range: 'bytes=0-0'}});
      if (!response.ok) throw new Error('Film unavailable');
      const blob = response.status === 206 ? null : await response.blob();
      if (signal.aborted) return;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = blob ? URL.createObjectURL(blob) : null;
      video.src = objectUrl || source;
      video.preload = 'auto';
      video.load();
    } catch { if (!signal.aborted) disable(); }
  }

  function disable() {
    failed = true;
    reveal(1);
    showFrameStatus(false);
    section.classList.remove('scrub');
  }

  video.addEventListener('loadedmetadata',schedule);
  video.addEventListener('emptied',schedule);
  video.addEventListener('progress',schedule);
  video.addEventListener('loadeddata',paint);
  video.addEventListener('seeked',paint);
  video.addEventListener('error',disable);
  portrait.addEventListener('change',configure);
  reduced.addEventListener('change',configure);
  addEventListener('pageshow',schedule);
  addEventListener('resize',schedule);
  addEventListener('scroll',schedule,{passive:true});
  configure();
})();
