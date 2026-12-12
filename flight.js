const apartmentTour = (() => {
  const dialog = document.getElementById('tour');
  const video = dialog.querySelector('video');
  const canvas = dialog.querySelector('canvas');
  const result = dialog.querySelector('.tour-result');
  const status = dialog.querySelector('.tour-status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const filmAsset = (layout, extension) => 'assets/tour/'+layout.slug+'.'+extension+'?v=3';
  const filmSlug = 'q1-42-42';
  const interiorCue = 71 / 24; // Interior clip offset in the recorded route.
  // First frame of the Blender window clip, projected onto the 768 × 512 facade.
  const windowFrame = {x: 254.63736, y: 176.48018, width: 259.17156, height: 127.74619};
  const example = dialog.querySelector('.tour-example');
  const route = dialog.querySelector('.tour-route');
  const routeMap = dialog.querySelector('#route-map');
  const toggleRoute = dialog.querySelector('.route-toggle');
  let selection, film, hit, level, tourFloor, windowPlans = [], request = 0, frame = 0, mediaLoad, routePoints = [];
  let matchedWindow = false, clipUrl;
  const rooms = createRoomTour(dialog, video, moveMarker);

  function showRoute(show) {
    routeMap.hidden = !show;
    toggleRoute.textContent = show ? 'Скрыть маршрут' : 'Показать маршрут';
    toggleRoute.setAttribute('aria-expanded',String(show));
    if (show) moveMarker();
  }

  function moveMarker() {
    if (routeMap.hidden || !routePoints.length) return;
    const time = video.currentTime + (matchedWindow ? 0 : interiorCue);
    const next = routePoints.findIndex(point => point[0] > time);
    const a = routePoints[next < 0 ? routePoints.length-1 : Math.max(0,next-1)];
    const b = next < 0 ? a : routePoints[next];
    const t = b[0]===a[0] ? 0 : (time-a[0])/(b[0]-a[0]);
    const marker = routeMap.querySelector('i');
    marker.style.left = (a[1]+(b[1]-a[1])*t)*100+'%';
    marker.style.top = (a[2]+(b[2]-a[2])*t)*100+'%';
  }

  async function loadRoute(layout) {
    route.hidden = true;
    routePoints = [];
    showRoute(false);
    if (layout !== film) return;
    try {
      const response = await fetch(filmAsset(layout,'path.json'));
      if (!response.ok) return;
      const points = await response.json();
      if (selection !== layout || points.length < 2) return;
      routePoints = points;
      routeMap.querySelector('img').src = planImage(layout);
      routeMap.querySelector('polyline').setAttribute('points',points.map(p => p[1]+','+p[2]).join(' '));
      route.hidden = false;
    } catch { /* The film remains available if the optional route overlay fails. */ }
  }

  toggleRoute.onclick = () => showRoute(routeMap.hidden);
  video.addEventListener('timeupdate',moveMarker);

  function choose(windowHit) {
    hit = windowHit;
    level = Number(hit.closest('.storey').dataset.floor);
    windowPlans = demoLayouts(current,level,Number(hit.dataset.bay));
    // Keep the facade pose while the selected window's card or film is open.
    const camera = hit.closest('.camera');
    camera.style.transform = getComputedStyle(camera).transform;
    camera.style.transition = 'none';
    showWindowPlans();
  }

  function showWindowPlans() {
    floor = level;
    if (windowPlans.length === 1) {
      showWindowPlan(windowPlans[0].slug);
      return;
    }
    const featured = windowPlans.find(layout => layout.slug === filmSlug) ?? windowPlans[0];
    openPanel('<p class="window-address">'+address()+'</p><h2>Планировки проёма</h2>'+
      '<p class="note">Демонстрационная подборка. Эти же схемы показаны в проёмах этого ряда на других этажах.</p>'+
      insideButton(featured)+'<div class="units">'+windowPlans.map(layout => layoutButton(layout,true)).join('')+'</div>');
  }

  function showWindowPlan(slug) {
    if (!windowPlans.some(layout => layout.slug === slug)) return;
    floor = level;
    showDesign(slug,true);
  }

  function openFlight(slug) {
    if (!hit) return;
    const layout = windowPlans.find(item => item.slug === slug);
    if (!layout) return;
    selection = layout;
    film = layoutBySlug.get(filmSlug);
    matchedWindow = slug === filmSlug && current === 0 && level === 5 && hit.dataset.bay === '5';
    example.hidden = film === selection;
    video.setAttribute('aria-label', example.hidden ? 'Пролёт по выбранной планировке' : example.textContent);
    tourFloor = level;
    panel.close();
    dialog.showModal();
    dialog.querySelector('.tour-exit').focus({preventScroll:true});
    dialog.querySelector('#tour-title').textContent = selection.title;
    dialog.querySelector('.result-location').textContent = address();
    dialog.querySelector('.result-plan').src = planImage(selection);
    const number = selection.unitsByFloor[tourFloor];
    const description = example.hidden ? 'Демо-пролёт. ' : example.textContent+'. ';
    dialog.querySelector('.result-detail').textContent = description+(number ?
      ''+selection.queue+' очередь · квартира № '+number+' · '+tourFloor+' этаж.' :
      'Для этого этажа в демо нет номера квартиры.');
    loadRoute(selection);

    if (reduced.matches) {
      finish();
      dialog.querySelector('.tour-replay').textContent = 'Запустить пролёт';
    } else play();
  }

  function address() {
    return house()+' · Этаж '+level+' · Окно '+(Number(hit.dataset.bay)+1);
  }
  function stop() {
    rooms.stop();
    request++;
    cancelAnimationFrame(frame);
    mediaLoad?.abort();
    video.pause();
    video.removeAttribute('style');
  }
  function finish(message = '') {
    stop();
    canvas.hidden = true;
    result.hidden = false;
    dialog.classList.add('finished');
    status.textContent = message;
    if (dialog.open) dialog.querySelector('.tour-replay').focus({preventScroll:true});
  }

  const smoothStep = value => {
    const t = Math.max(0,Math.min(1,value));
    return t*t*(3-2*t);
  };

  function photographedOpening() {
    const bounds = hit.getBBox();
    if (hit.localName === 'polygon') {
      return {x:bounds.x+bounds.width*.5, y:bounds.y+bounds.height*.5,
        w:bounds.width*.8, h:bounds.height*.56};
    }
    const panes = Math.max(2,Math.round(bounds.width/12));
    const paneWidth = bounds.width/panes;
    const bay = Number(hit.dataset.bay);
    let x = bounds.x+(Math.floor((panes-1)/2)+0.5)*paneWidth;
    let w = paneWidth*.90;
    // These central bays use unequal mullion spacing. The third facade has
    // full-height panes, while the first two have a horizontal transom.
    if (level > 1 && current === 1 && bay === 3) {x = 381.5; w = 10.5;}
    if (level > 1 && current === 2 && bay === 2) {x = 384; w = 20;}
    const fullHeight = current === 2 && level > 1;
    return {
      x, w,
      y:bounds.y+bounds.height*(fullHeight ? .50 : .32),
      h:bounds.height*(fullHeight ? .97 : .60)
    };
  }

  function drawApproach(image, token) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      video.style.opacity = '1';
      rooms.start(matchedWindow ? 0 : 71);
      return;
    }

    const opening = matchedWindow ? {x: 384.5, y: 238.5} : photographedOpening();
    const stage = document.getElementById('stage');
    const duration = matchedWindow ? 1650 : 2240;
    let width, height, ratio, matrix, clip, startX, startY, endX, endY, zoomX, zoomY, endSlope;
    let started = false;
    let began;

    function measure() {
      width = dialog.clientWidth;
      height = dialog.clientHeight;
      ratio = Math.min(devicePixelRatio, 2);
      matrix = hit.getScreenCTM();
      clip = stage.getBoundingClientRect();
      startX = matrix.e + matrix.a * opening.x;
      startY = matrix.f + matrix.d * opening.y;
      endX = width / 2;
      endY = height / 2;
      endSlope = 0;
      if (matchedWindow) {
        // Match the video's centered object-fit: cover at the point of handoff.
        const cover = Math.max(width / video.videoWidth, height / video.videoHeight);
        const frameWidth = video.videoWidth * cover;
        const frameHeight = video.videoHeight * cover;
        zoomX = frameWidth / (windowFrame.width * matrix.a);
        zoomY = frameHeight / (windowFrame.height * matrix.d);
        endX += ((opening.x - windowFrame.x) / windowFrame.width - .5) * frameWidth;
        endY += ((opening.y - windowFrame.y) / windowFrame.height - .5) * frameHeight;
        // Keep approaching at the initial scale rate of the Blender camera.
        const scaleRate = .38;
        endSlope = scaleRate * duration / 1000 / Math.max(Math.log(zoomX), Math.log(zoomY));
      } else {
        // The opening must pass all four edges before the photo layer is removed.
        zoomX = zoomY = Math.max(width / (opening.w * matrix.a), height / (opening.h * matrix.d)) * 1.24;
      }
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.imageSmoothingQuality = 'high';
    }

    function paint(now) {
      if (token !== request) return;
      began ??= now;
      if (width !== dialog.clientWidth || height !== dialog.clientHeight) measure();
      const progress = Math.min(1, (now - began) / duration);
      const pan = smoothStep(progress / .72);
      const zoomProgress = smoothStep(progress) + endSlope * progress * progress * (progress - 1);
      const scaleX = Math.pow(zoomX, zoomProgress);
      const scaleY = Math.pow(zoomY, zoomProgress);
      const x = startX + (endX - startX) * pan;
      const y = startY + (endY - startY) * pan;
      const imageScaleX = matrix.a * scaleX;
      const imageScaleY = matrix.d * scaleY;

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(20,18,15,'+smoothStep(progress / .35)+')';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + (clip.left - startX) * scaleX, y + (clip.top - startY) * scaleY,
        clip.width * scaleX, clip.height * scaleY);
      ctx.clip();
      const imageX = x - opening.x * imageScaleX;
      const imageY = y - opening.y * imageScaleY;
      const cropL = Math.max(0, -imageX / imageScaleX);
      const cropT = Math.max(0, -imageY / imageScaleY);
      const cropR = Math.min(768, (width - imageX) / imageScaleX);
      const cropB = Math.min(512, (height - imageY) / imageScaleY);
      if (cropR > cropL && cropB > cropT) {
        const cropW = cropR - cropL;
        const cropH = cropB - cropT;
        const imageRatioX = image.naturalWidth / 768;
        const imageRatioY = image.naturalHeight / 512;
        ctx.drawImage(image, cropL * imageRatioX, cropT * imageRatioY, cropW * imageRatioX, cropH * imageRatioY,
          imageX + cropL * imageScaleX, imageY + cropT * imageScaleY, cropW * imageScaleX, cropH * imageScaleY);
      }
      ctx.restore();

      canvas.style.opacity = String(smoothStep(progress / .12));
      if (!matchedWindow) {
        const paneW = opening.w * imageScaleX;
        const paneH = opening.h * imageScaleY;
        const reveal = smoothStep((progress - .37) / .41);
        // At first the glass shows the facade reflection; the interior gradually takes over.
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = reveal;
        ctx.fillStyle = ctx.shadowColor = '#fff';
        ctx.shadowBlur = Math.min(8, paneW * .12, paneH * .12) * ratio;
        ctx.fillRect(x - paneW / 2, y - paneH / 2, paneW, paneH);
        ctx.restore();

        video.style.opacity = reveal > 0 ? '1' : '0';
        video.style.filter = progress < 1 ? 'brightness(' + (.57 + .43 * smoothStep((progress - .39) / .61)) + ')' : '';
        if (!started && progress >= .58) {
          started = true;
          startFilm(token);
        }
      }
      if (progress === 1) {
        canvas.hidden = true;
        canvas.style.removeProperty('opacity');
        video.removeAttribute('style');
        rooms.start(matchedWindow ? 0 : 71);
        return;
      }
      frame = requestAnimationFrame(paint);
    }

    canvas.style.opacity = '0';
    canvas.hidden = false;
    frame = requestAnimationFrame(paint);
  }

  function waitForMedia(event, signal) {
    return new Promise((resolve, reject) => {
      video.addEventListener(event, resolve, {once: true, signal});
      video.addEventListener('error', reject, {once: true, signal});
      signal.addEventListener('abort', reject, {once: true});
    });
  }

  function startFilm(token) {
    video.play().catch(() => {
      if (token === request) finish('Не удалось запустить пролёт. Открыта схема квартиры.');
    });
  }

  async function play() {
    stop();
    const token = request;
    dialog.querySelector('.tour-replay').textContent = 'Повторить пролёт';
    showRoute(false);
    dialog.classList.remove('finished');
    result.hidden = true;
    canvas.hidden = true;
    video.style.opacity = '0';
    status.textContent = 'Загрузка пролёта…';
    const image = new Image();
    image.src = asset(current);
    mediaLoad = new AbortController();
    const {signal} = mediaLoad;
    try {
      const decode = image.decode();
      const prepareFilm = async () => {
        // Local servers without byte ranges otherwise seek back to frame zero.
        if (!clipUrl) {
          const response = await fetch(filmAsset(film, matchedWindow ? 'window.mp4' : 'interior.mp4'), {signal});
          if (!response.ok) throw new Error('Film unavailable');
          const blob = await response.blob();
          if (signal.aborted) return;
          video.src = clipUrl = URL.createObjectURL(blob);
        }
        if (video.readyState < HTMLMediaElement.HAVE_METADATA) await waitForMedia('loadedmetadata', signal);
        if (signal.aborted) return;
        if (video.currentTime > .025) {
          const seek = waitForMedia('seeked', signal);
          video.currentTime = 0;
          await seek;
        }
        if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) await waitForMedia('loadeddata', signal);
      };
      await Promise.all([decode, prepareFilm()]);
      if (token !== request) return;
      status.textContent = '';
      drawApproach(image, token);
    } catch {
      if (token === request) finish('Не удалось загрузить пролёт. Открыта схема квартиры.');
    }
  }


  video.onerror = () => {if (dialog.open) finish('Видео недоступно. Открыта схема квартиры.');};
  dialog.querySelector('.tour-exit').onclick = () => dialog.close();
  dialog.querySelector('.tour-skip').onclick = () => finish();
  dialog.querySelector('.tour-replay').onclick = play;
  dialog.querySelector('.tour-plans').onclick = () => {
    dialog.close();
    floor = tourFloor;
    queueFilter = selection.queue;
    showDesign(selection.slug,true);
  };
  function releaseFacade() {
    const camera = hit?.closest('.camera');
    if (camera && !dialog.open) {
      camera.style.removeProperty('transition');
      camera.style.removeProperty('transform');
    }
  }
  document.getElementById('panel').addEventListener('close', releaseFacade);
  dialog.onclose = () => {
    releaseFacade();
    stop();
    video.removeAttribute('src');
    video.load();
    if (clipUrl) URL.revokeObjectURL(clipUrl);
    clipUrl = null;
    video.style.clipPath = '';
    if (!panel.open) hit?.focus({preventScroll:true});
  };
  reduced.addEventListener('change', () => {if(reduced.matches && dialog.open) finish();});
  return {
    choose, openFlight, address, showWindowPlans, showWindowPlan,
    hasAlternatives: () => windowPlans.length > 1
  };
})();
