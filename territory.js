(() => {
  const {items, image, imageAlt, width, height} = territoryData;
  const element = id => document.getElementById(id);
  const viewport = element('map-scroll');
  const world = element('map-world');
  const list = element('map-list');
  const pins = element('map-pins');
  const contours = element('contours');
  const filters = element('map-filters');
  const details = element('map-details');
  const categories = ['Все', ...new Set(items.map(item => item.category))];
  let category = 'Все';
  let selected = items[0];
  let zoom = 1;
  let drag = null;
  let ignoreClickUntil = 0;
  viewport.addEventListener('pointerdown', event => {
    if (zoom === 1 || event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, left:viewport.scrollLeft, top:viewport.scrollTop, moved:false};
  });
  viewport.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    if (!drag.moved) viewport.setPointerCapture(event.pointerId);
    drag.moved = true;
    viewport.scrollLeft = drag.left - dx;
    viewport.scrollTop = drag.top - dy;
  });
  function finishDrag() {
    if (drag?.moved) ignoreClickUntil = performance.now() + 200;
    drag = null;
  }
  window.addEventListener('pointerup', finishDrag);
  viewport.addEventListener('pointercancel', finishDrag);
  viewport.addEventListener('click', event => {
    if (performance.now() < ignoreClickUntil) event.stopPropagation();
  }, true);
  const numbered = item => String(items.indexOf(item) + 1).padStart(2, '0');
  const located = item => Number.isFinite(item.x) && Number.isFinite(item.y);
  const available = () => items.filter(item => category === 'Все' || item.category === category);
  const base = element('map-base');
  base.loading = 'lazy';
  base.width = width;
  base.height = height;
  base.style.height = 'auto';
  base.dataset.src = image;
  base.alt = imageAlt || 'Жилой квартал с высоты';
  viewport.style.setProperty('--map-ratio', width + '/' + height);
  function node(tag, text, className) {
    const result = document.createElement(tag);
    result.textContent = text;
    if (className) result.className = className;
    return result;
  }
  function reveal(item) {
    if (!located(item) || zoom === 1) return;
    viewport.scrollTo({
      left:world.clientWidth * item.x / 100 - viewport.clientWidth / 2,
      top:world.clientHeight * item.y / 100 - viewport.clientHeight / 2
    });
  }
  function choose(item, pan = false) {
    selected = item;
    list.value = item.id;
    element('map-location-note').hidden = located(item);
    for (const pin of pins.children) pin.setAttribute('aria-pressed', String(pin.dataset.id === item.id));
    for (const area of contours.children) area.classList.toggle('chosen', area.dataset.id === item.id);
    const content = [];
    if (item.image) {
      const figure = document.createElement('figure');
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.src = item.image;
      img.alt = item.imageAlt || item.title;
      figure.append(img);
      content.push(figure);
    }
    content.push(node('h3', item.title), node('p', item.description));
    if (item.locationNote || !located(item)) content.push(node('p', item.locationNote || 'Для этого объекта нет отметки на схеме.', 'position-note'));
    if (Number.isInteger(item.facade)) {
      const facade = node('a', 'Выбрать окно ↗', 'map-facade-link');
      facade.href = '#facades';
      facade.dataset.facade = item.facade;
      content.push(facade);
    }
    details.replaceChildren(...content);
    siteMotion.reveal(details);
    if (pan) reveal(item);
  }
  function renderCategory() {
    const subset = available();
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button.textContent === category));
    list.replaceChildren(...subset.map(item => new Option(numbered(item) + ' · ' + item.title, item.id)));
    pins.replaceChildren();
    contours.replaceChildren();
    for (const item of subset.filter(located)) {
      if (item.polygon) {
        const area = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        area.setAttribute('points', Array.isArray(item.polygon) ? item.polygon.join(' ') : item.polygon);
        area.dataset.id = item.id;
        area.addEventListener('click', () => choose(item));
        contours.append(area);
      }
      const pin = node('button', numbered(item), 'map-pin');
      pin.dataset.id = item.id;
      pin.dataset.kind = item.category === 'Двор' ? 'yard' : 'building';
      pin.style.left = item.x + '%';
      pin.style.top = item.y + '%';
      pin.setAttribute('aria-label', item.title);
      pin.append(node('span', item.title, 'pin-name'));
      pin.addEventListener('click', () => choose(item));
      pins.append(pin);
    }
    choose(subset.includes(selected) ? selected : subset[0], true);
  }
  for (const label of categories) {
    const filter = node('button', label);
    filter.addEventListener('click', () => { category = label; renderCategory(); });
    filters.append(filter);
  }
  list.addEventListener('change', () => choose(items.find(item => item.id === list.value), true));
  function scale(step) {
    zoom = Math.min(2.5, Math.max(1, zoom + step));
    world.style.width = zoom * 100 + '%';
    viewport.classList.toggle('zoomed', zoom > 1);
    element('map-scale').textContent = Math.round(zoom * 100) + '%';
    element('map-minus').disabled = zoom === 1;
    element('map-plus').disabled = zoom === 2.5;
    reveal(selected);
  }
  element('map-plus').onclick = () => scale(0.5);
  element('map-minus').onclick = () => scale(-0.5);
  scale(0);
  renderCategory();
})();
