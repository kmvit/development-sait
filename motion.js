// One camera drives the facade photograph and its interactive window geometry.
const siteMotion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const hero = document.querySelector('.hero');
  let frame = 0;
  let pointerX = 0;
  let pointerY = 0;
  const header = document.querySelector('.site-header');
  const tracks = [...document.querySelectorAll('.scene-track')];
  const surfaces = tracks.map(track => track.querySelector('.scene-surface'));
  const clampProgress = value => Math.max(0, Math.min(1, value));

  function paint() {
    frame = 0;
    const headerHeight = header.offsetHeight;
    const travel = Math.max(1, innerHeight - headerHeight);
    const positions = tracks.map(track => track.getBoundingClientRect().top);
    const heights = surfaces.map(surface => surface.offsetHeight);
    surfaces.forEach((surface, index) => {
      const incoming = index === 0 ? 1 : clampProgress((innerHeight - positions[index]) / travel);
      const outgoing = index === surfaces.length - 1 ? 0 : clampProgress((innerHeight - positions[index + 1]) / travel);
      // A tall section scrolls normally until its last controls have come into view.
      surface.style.setProperty('--pin-top', Math.min(headerHeight, innerHeight - heights[index]) + 'px');
      surface.style.setProperty('--recede', (1 - outgoing * .065).toFixed(4));
      surface.style.setProperty('--shade', (outgoing * .46).toFixed(3));
      surface.style.setProperty('--layer-y', ((1 - incoming) * 56 - outgoing * 48) + 'px');
      surface.style.setProperty('--copy-y', ((1 - incoming) * 30 - outgoing * 28) + 'px');

      if (tracks[index].id === 'facades') {
        hero.style.setProperty('--camera-x', pointerX * 8 + 'px');
        hero.style.setProperty('--camera-y', outgoing * -32 + pointerY * 5 + 'px');
        hero.style.setProperty('--title-y', outgoing * -48 + 'px');
      }
    });
  }

  const resizeObserver = new ResizeObserver(requestPaint);
  resizeObserver.observe(header);
  surfaces.forEach(surface => resizeObserver.observe(surface));
  addEventListener('resize', requestPaint);
  requestPaint();

  function requestPaint() {
    if (!frame && !reduced.matches) frame = requestAnimationFrame(paint);
  }
  hero.addEventListener('pointermove', event => {
    if (!fine.matches || reduced.matches || event.pointerType !== 'mouse') return;
    const rect = hero.getBoundingClientRect();
    pointerX = (event.clientX - rect.left) / rect.width * 2 - 1;
    pointerY = (event.clientY - rect.top) / rect.height * 2 - 1;
    requestPaint();
  });
  hero.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; requestPaint(); });
  addEventListener('scroll', requestPaint, {passive:true});
  document.addEventListener('focusin', event => {
    const target = event.target;
    if (reduced.matches || !target.matches(':focus-visible')) return;
    const track = target.closest('.scene-track');
    const next = track?.nextElementSibling;
    if (!next) return;

    // Tabbing backwards can focus a sticky section hidden beneath its successor.
    const headerHeight = header.offsetHeight;
    const trackTop = track.getBoundingClientRect().top;
    const targetBottom = target.getBoundingClientRect().bottom;
    if (trackTop >= headerHeight || targetBottom < next.getBoundingClientRect().top) return;
    const surfaceTop = track.firstElementChild.getBoundingClientRect().top;
    const offset = Math.max(0, targetBottom - surfaceTop - (innerHeight - headerHeight) + 24);
    window.scrollBy({top: trackTop - headerHeight + offset, behavior: 'instant'});
  });
  reduced.addEventListener('change', () => {
    document.getAnimations().filter(animation => animation.id === 'volna-motion').forEach(animation => animation.cancel());
    requestPaint();
  });
  function play(target, frames, duration = 380) {
    if (!target || reduced.matches) return null;
    target.getAnimations().filter(animation => animation.id === 'volna-motion').forEach(animation => animation.cancel());
    const animation = target.animate(frames, {duration, easing:'cubic-bezier(.2,.72,.22,1)'});
    animation.id = 'volna-motion';
    return animation;
  }
  function reveal(target) {
    return play(target,[{opacity:.25,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}]);
  }
  function changeFacade(scene, oldImage, viewBox, direction) {
    const camera = scene.parentElement;
    camera.querySelector('.departing')?.remove();
    if (reduced.matches || !oldImage) return;
    // The outgoing layer only holds the photograph, leaving one active set of floor controls.
    const previous = document.createElementNS('http://www.w3.org/2000/svg','svg');
    previous.setAttribute('class','departing');
    previous.setAttribute('aria-hidden','true');
    previous.setAttribute('viewBox',viewBox);
    previous.append(oldImage);
    camera.prepend(previous);
    const exit = play(previous,[{opacity:1,transform:'translateX(0)'},{opacity:0,transform:'translateX('+(-direction*5)+'%)'}],580);
    exit.finished.catch(()=>{}).finally(()=>previous.remove());
    play(scene,[{opacity:0,transform:'translateX('+(direction*6)+'%) scale(1.035)'},{opacity:1,transform:'translateX(0) scale(1)'}],600);
  }
  return {reveal,play,changeFacade};
})();
