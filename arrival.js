(() => {
  const section = document.querySelector('#journey');
  const video = section.querySelector('video');
  const backdrop = section.querySelector('canvas');
  const context = backdrop.getContext('2d');
  const standaloneFacade = document.documentElement.dataset.exhibit === 'apartment';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const screen = section.querySelector('.journey-screen');
  const facade = section.querySelector('.facade-screen');
  const film = section.querySelector('.journey-film');
  const clamp = value => Math.max(0, Math.min(1, value));

  function reveal(progress) {
    const ready = progress >= .84;
    facade.inert = !ready;
    film.style.opacity = 1 - clamp((progress - .79) / .05);
    if (ready || progress < .72) {
      video.style.transform = '';
      return;
    }
    // Register the final 16:9 crop against the same SVG coordinates as the windows.
    const matrix = document.getElementById('scene').getScreenCTM();
    if (!matrix) return;
    const rect = screen.getBoundingClientRect();
    const fit = getComputedStyle(video).objectFit === 'cover' ? Math.max : Math.min;
    const scale = fit(video.offsetWidth / 768, video.offsetHeight / 432);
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
    section.classList.toggle('moving', progress > .006);
    if (progress < .72 && current !== 1) select(1);
    screen.style.setProperty('--mobile-flight', clamp(progress / .13));
    reveal(progress);
    if (!Number.isFinite(video.duration)) return;
    // Leave the last view in place before the next section scrolls over it.
    target = Math.min(progress / .79, 1) * (video.duration - 1 / 24);
    seek();
  }

  function schedule() {
    if (!scheduled) scheduled = requestAnimationFrame(update);
  }

  function paint() {
    if (context && video.readyState >= 2) context.drawImage(video,0,0,96,54);
    seek();
  }

  async function configure() {
    const active = !standaloneFacade && !failed && !reduced.matches && !navigator.connection?.saveData;
    section.classList.toggle('scrub',active);
    if (!active) {
      reveal(1);
      target = 0;
      if (video.readyState >= 1) video.currentTime = 0;
      return;
    }
    update();
    if (video.src) return;
    try {
      // Seek directly on hosts with range support. Local previews can use a blob.
      const response = await fetch(video.dataset.src, {headers: {Range: 'bytes=0-0'}});
      if (!response.ok) throw new Error('Film unavailable');
      if (response.status === 206) {
        video.src = video.dataset.src;
      } else {
        video.src = URL.createObjectURL(await response.blob());
      }
      video.preload = 'auto';
      video.load();
    } catch { disable(); }
  }

  function disable() {
    failed = true;
    reveal(1);
    section.classList.remove('scrub');
  }

  video.addEventListener('loadedmetadata',schedule);
  video.addEventListener('loadeddata',paint);
  video.addEventListener('seeked',paint);
  video.addEventListener('error',disable);
  reduced.addEventListener('change',configure);
  addEventListener('pageshow',schedule);
  addEventListener('resize',schedule);
  addEventListener('scroll',schedule,{passive:true});
  configure();
})();
