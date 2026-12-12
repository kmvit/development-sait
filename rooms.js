function createRoomTour(dialog, video, moveMarker) {
  const ui = dialog.querySelector('.explore');
  const viewer = ui.querySelector('.panorama');
  const hint = ui.querySelector('.explore-help');
  const touch = ui.querySelector('.flight-touch');
  const bar = ui.querySelector('input');
  const play = ui.querySelector('.play-toggle');
  const back = ui.querySelector('.resume-flight');
  const names = {bedroom:'Спальня', hall:'Прихожая', bath:'Ванная', kitchen:'Кухня'};
  // Yaw measured in the rendered panorama, relative to its centre.
  const exits = {
    bedroom:{hall:94}, kitchen:{hall:-140}, bath:{hall:-153},
    hall:{bedroom:-135,bath:87,kitchen:151}
  };
  const controls = {}, doors = {};
  let panorama, room, offset, raf, drag, lastFocus, target;
  const end = () => video.duration - 1/24;

  for (const [key,label] of Object.entries(names)) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => look(key);
    controls[key] = button;
    ui.querySelector('.room-list').append(button);
    if (!doorTracks[key]) continue;
    const door = button.cloneNode();
    door.className = 'door';
    door.setAttribute('aria-label','Осмотреть · ' + label);
    door.innerHTML = '<span>+</span><b>'+label+'</b>';
    door.onclick = () => look(key);
    doors[key] = door;
    ui.querySelector('.doors').append(door);
  }

  function draw() {
    if (ui.hidden || room) return;
    const f = Math.floor(video.currentTime * 24 + .001) + offset + 1;
    const width = ui.clientWidth, height = ui.clientHeight;
    const w = Math.max(width,height*16/9), h = w*9/16;
    for (const [key,track] of Object.entries(doorTracks)) {
      const door = doors[key];
      const point = track[f-track[0][0]];
      door.hidden = true;
      if (!point) continue;
      const x = width/2 + (point[1]-.5)*w;
      const y = height/2 + (point[2]-.5)*h;
      if (x < 27 || x > width-27 || y > height-(height<=500 ? 100 : 177) || y < 72) continue;
      door.hidden = false;
      door.classList.toggle('edge', x<64 || x>width-64);
      door.style.left = x+'px';
      door.style.top = y+'px';
    }
    const current = f < 173 ? 'bedroom' : f < 215 ? 'hall' : 'kitchen';
    for (const key in controls) controls[key].classList.toggle('here',key===current && f>=72);
    bar.value = (target ?? video.currentTime)/end();
    moveMarker();
  }

  function tick() {
    draw();
    if (!ui.hidden && !video.paused && !room) raf = requestAnimationFrame(tick);
  }

  function updatePlay() {
    cancelAnimationFrame(raf);
    if (ui.hidden || room) return;
    play.textContent = video.paused ? '▶' : 'Ⅱ';
    play.setAttribute('aria-label',video.paused ? 'Запустить пролёт' : 'Пауза');
    hint.textContent = video.paused ? 'Листайте или выберите комнату для обзора 360°' : 'Нажмите на дверь или поставьте на паузу';
    tick();
  }
  video.addEventListener('pause',updatePlay);
  video.addEventListener('play',updatePlay);
  video.addEventListener('ended',updatePlay);
  window.addEventListener('resize',draw);
  function toggle() {
    if (!video.paused) return video.pause();
    target = null;
    if (video.currentTime >= end()-.02) video.currentTime = 0;
    video.play().catch(() => { if (!room) hint.textContent='Используйте ползунок для просмотра'; });
  }
  play.onclick = toggle;

  function seek() {
    if (target == null || video.seeking || room || ui.hidden) return;
    if (Math.abs(video.currentTime-target) < .001) target = null;
    else video.currentTime = target;
    draw();
  }
  video.addEventListener('seeked',() => {
    if (target == null) draw();
    else seek();
  });
  function scrub(time) {
    video.pause();
    target = Math.max(0,Math.min(end(),time));
    bar.value = target/end();
    seek();
  }
  bar.oninput = () => scrub(bar.valueAsNumber*end());
  dialog.addEventListener('wheel',e => {
    if (ui.hidden || room || e.ctrlKey) return;
    e.preventDefault();
    scrub((target ?? video.currentTime)+e.deltaY*(e.deltaMode ? .25 : .005));
  },{passive:false});
  touch.onpointerdown = e => {
    touch.setPointerCapture(e.pointerId);
    drag = {y:e.clientY,time:target ?? video.currentTime, moved:false};
  };
  touch.onpointermove = e => {
    if (!drag) return;
    const dy = drag.y-e.clientY;
    if (Math.abs(dy)>4) drag.moved = true;
    if (drag.moved) scrub(drag.time+dy*5/ui.clientHeight);
  };
  touch.onpointerup = () => {
    if (drag && !drag.moved) toggle();
    drag = null;
  };
  touch.onpointercancel = () => {drag=null;};

  function look(key) {
    if (room===key) return;
    video.pause();
    if (!room) lastFocus = document.activeElement;
    target = null;
    room = key;
    dialog.classList.add('looking');
    panorama?.destroy();
    panorama = null;
    back.hidden = viewer.hidden = false;
    back.focus({preventScroll:true});
    for (const id in controls) {
      controls[id].classList.toggle('here',id===key);
      controls[id].setAttribute('aria-pressed',String(id===key));
    }
    hint.textContent = 'Загружаем панораму…';
    const src = 'assets/panorama/'+key+'.jpg';
    function fallback() {
      if (room!==key) return;
      panorama?.destroy();
      panorama = null;
      viewer.replaceChildren();
      const image = new Image();
      image.src = src;
      image.alt = names[key];
      viewer.append(image);
      viewer.scrollLeft = (viewer.scrollWidth-viewer.clientWidth)/2;
      image.onload = () => {viewer.scrollLeft = (viewer.scrollWidth-viewer.clientWidth)/2;};
      hint.textContent = 'Прокручивайте панораму по горизонтали';
      image.onerror = () => {hint.textContent='Не удалось загрузить панораму';};
    }
    try {
      panorama = pannellum.viewer(viewer,{
        type:'equirectangular',panorama:src,autoLoad:true,
        showControls:false,showFullscreenCtrl:false,compass:false,
        hfov:innerWidth<620 ? 75 : 100, minHfov:48,maxHfov:115,
        yaw:key==='hall' ? 119 : 0, pitch:key==='bath' ? -23 : -9,keyboardZoom:false,disableKeyboardCtrl:true,
        hotSpots:Object.entries(exits[key]).map(([id,yaw]) => ({
          pitch:-5, yaw, cssClass:'pano-door',
          createTooltipFunc(node) {
            const button = document.createElement('button');
            button.setAttribute('aria-label','Перейти · '+names[id]);
            button.dataset.label = names[id];
            button.textContent = '↗';
            button.onclick = () => look(id);
            node.append(button);
          }
        })),
        strings:{loadingLabel:'Загружаем панораму…'}
      });
      panorama.on('load',() => {
        if (room===key) hint.textContent = 'Потяните в сторону, чтобы осмотреться';
      });
      panorama.on('error',fallback);
    } catch {fallback();}
  }

  function leave() {
    panorama?.destroy();
    panorama = room = null;
    viewer.replaceChildren();
    back.hidden = viewer.hidden = true;
    dialog.classList.remove('looking');
    for (const button of Object.values(controls)) button.removeAttribute('aria-pressed');
    if (!ui.hidden) {
      updatePlay();
      seek();
      (lastFocus && !lastFocus.hidden ? lastFocus : play).focus({preventScroll:true});
    }
  }
  back.onclick = leave;
  dialog.addEventListener('cancel',e => {
    if (room) {e.preventDefault();leave();}
  });
  dialog.addEventListener('keydown',e => {
    if (ui.hidden || e.target===bar) return;
    const step = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
    if (!step) return;
    e.preventDefault();
    if (!room) scrub((target ?? video.currentTime)+step*.25);
    else if (panorama?.isLoaded()) {
      if (e.key==='ArrowLeft'||e.key==='ArrowRight') panorama.setYaw(panorama.getYaw()+step*12,120);
      else panorama.setPitch(panorama.getPitch()-step*10,120);
    }
  });

  return {
    start(frameOffset) {
      offset = frameOffset;
      ui.hidden = false;
      video.pause();
      updatePlay();
    },
    stop() {
      ui.hidden = true;
      cancelAnimationFrame(raf);
      target = drag = null;
      if (room) leave();
    }
  };
}
