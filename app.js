'use strict';
const $ = id => document.getElementById(id);
// Window openings measured in the 768 × 512 display coordinate system.
// The angled wings use quadrilaterals because their frames are seen in perspective.
function wingColumn(x, first, step, glass, ground) {
  return {x, first, step, glass, ground};
}
const buildings = [
  { bays:[[156,185],[200,228],[243,270],[286,312],[329,355],[371,398],[414,440],[457,483],[499,526],[542,568],[584,611]],
    rows:[[367,404],[327,354],[294,320],[260,285],[226,251],[193,217],[159,184],[126,150],[93,117]], lobby:[[156,185],[200,228],[243,270],[286,312],[344,423],[457,483],[499,526],[542,568],[584,611]] },
  { bays:[[218,250],[272,288],[309,325],[346,423],[444,459],[481,496],[518,548]],
    rows:[[366,404],[318,347],[284,311],[249,275],[215,241],[180,207],[145,171],[110,136],[73,99]], lobby:[[220,246],[268,325],[346,422],[444,499],[520,543]] },
  { bays:[[233,269],[311,340],[353,414],[429,456],[499,533]],
    rows:[[390,431],[346,375],[311,338],[274,301],[237,264],[200,227],[163,190],[126,153],[85,115]], lobby:[[233,269],[311,340],[353,414],[429,456],[499,533]] },
  {
    bays:[[214,259],[278,323],[343,388],[407,451],[473,515],[537,578]],
    rows:[[354,400],[311,338],[274,300],[238,263],[201,226],[165,190],[129,153],[93,117]],
    lobby:[[214,259],[278,323],[343,451],[473,515],[537,578]],
    wing:[
      wingColumn([111,126],[194,188],[22.8,23.5],[16,17],[363,359,382,392]),
      wingColumn([135,151],[183,177],[24,25],[17,19],[359,357,399,393]),
      wingColumn([164,175],[166,158],[26,27],[20,22],[356,355,399,402]),
      wingColumn([180,186],[156,150],[27,28],[20,22],[355,354,404,405])
    ]
  },
  {
    bays:[[198,236],[256,294],[314,352],[372,410],[431,469],[490,529]],
    rows:[[352,405],[310,336],[276,299],[242,265],[209,232],[175,198],[140,164],[105,130]],
    lobby:[[198,236],[256,293],[334,402],[432,469],[491,529]],
    wing:[
      wingColumn([578,585],[146,151],[28,27.5],[22,21],[357,358,397,398]),
      wingColumn([596,602],[164,169],[26,25],[20,19],[359,360,402,402]),
      wingColumn([609,614],[178,182],[24,23.8],[19,18],[361,361,403,404]),
      wingColumn([621,625],[188,192],[23,22],[17,16],[362,363,405,405])
    ]
  }
];
// The same demo layouts are used for a column at every residential level.
const demoStacks = [
  {queue: 1, defaultBay: 5, columns: [
    ['42-79', '45-12'], ['44-18'], ['47-02', '50-15'], ['49-21'], ['49-75', '50-67'],
    ['42-42'], ['44-24'], ['49-78'], ['49-54'], ['93-24', '94-2'], ['93-47', '94-57']
  ]},
  {queue: 2, defaultBay: 3, columns: [
    ['35-76', '44-13'], ['46-49', '52-56'], ['51-53', '47-36'], ['40-37', '53-92'],
    ['48-5', '49-49'], ['43-26', '53-06'], ['43-76', '48-96', '52-14']
  ]},
  {queue: 2, defaultBay: 2, columns: [
    ['35-06', '57-61'], ['56-61', '67-72'], ['66-46', '70-25'],
    ['43-19', '62-65', '63-73'], ['48-09', '51-37', '68-55']
  ]},
  {queue: 1, defaultBay: 6, columns: [
    ['47-02'], ['44-18'], ['49-75'], ['49-78'], ['42-79','45-12'],
    ['44-24'], ['42-42'], ['49-21','50-15'], ['49-54','50-67'], ['93-24','93-47']
  ]},
  {queue: 2, defaultBay: 2, columns: [
    ['35-06','35-76'], ['46-49'], ['40-37'], ['43-19','43-26'], ['48-5','48-09'],
    ['51-37','51-53'], ['52-14','52-56'], ['53-06','53-92'], ['56-61','57-61'], ['66-46','68-55']
  ]}
];
const layoutBySlug = new Map(layouts.map(layout => [layout.slug, layout]));
function openingsFor(building, level) {
  const [top, bottom] = building.rows[level - 1];
  const front = (level === 1 ? building.lobby : building.bays)
    .map(([left, right]) => ({left, right, top, bottom}));
  if (!building.wing) return front;

  const row = building.rows.length - level;
  const wing = building.wing.map(({x:[left, right], first, step, glass, ground}) => {
    const [topLeft, topRight] = first.map((y,i) => y + step[i] * row);
    const [tl,tr,bl,br] = level === 1 ? ground :
      [topLeft, topRight, topLeft + glass[0], topRight + glass[1]];
    return {left, right, top:Math.min(tl,tr), bottom:Math.max(bl,br),
      points:[left,tl,right,tr,right,br,left,bl].join(' ')};
  });
  return [...front, ...wing].sort((a,b) => a.left - b.left);
}
function demoLayouts(facade, level, bay) {
  const {queue, columns} = demoStacks[facade];
  if (level === 1) {
    const building = buildings[facade];
    const opening = openingsFor(building,level)[bay];
    const center = (opening.left + opening.right) / 2;
    const distances = openingsFor(building,2).map(({left,right}) => Math.abs((left + right) / 2 - center));
    bay = distances.indexOf(Math.min(...distances));
  }
  return columns[bay].map(area => layoutBySlug.get('q'+queue+'-'+area));
}
let current=1, floor=1, start=null, suppressUntil=0;
const scene=$('scene'),panel=$('panel'),content=$('panelContent');
const pad=n=>String(n).padStart(2,'0');
const house=()=>'Фасад '+pad(current+1);
let litFloor = 0;
const asset = i => 'assets/facade-' + i + '.webp';
function lightFloor(value) {
  const old = scene.querySelector('.illuminated');
  if (old) old.classList.remove('illuminated');
  litFloor = value;
  const row = scene.querySelector('[data-floor="' + value + '"]');
  if (row) {
    row.classList.add('illuminated');
    const b = buildings[current], [top,bottom] = b.rows[value - 1];
    const marker = scene.querySelector('.floor-marker');
    marker.style.transform = 'translate(' + (openingsFor(b,value).at(-1).right + 1) + 'px,' + ((top + bottom) / 2) + 'px)';
    marker.querySelector('text').textContent = pad(value);
  }
  $('floorAction').hidden = !value;
  $('floorNumber').textContent = 'Этаж ' + pad(value);
}
function fitScene() {
  const b = buildings[current], stage = $('stage');
  const ratio = stage.clientWidth / stage.clientHeight;
  if (!ratio) return;
  const openings = openingsFor(b,2);
  const left = openings[0].left;
  const right = openings.at(-1).right;
  const width = Math.max(right - left + 98, Math.min(768, 512 * ratio));
  // Fit the central construction sequence without cutting off roof or lobby.
  const height = Math.min(512, Math.max(current === 0 ? 402 : 455, width / ratio));
  const centerY = current === 0 ? 240 : 248;
  const center = b.wing ? Math.max(width / 2, Math.min(768 - width / 2, (left + right) / 2)) : 384;
  scene.setAttribute('viewBox', [center-width/2, centerY-height/2, width, height].join(' '));
}
let activeBay = 0;
function windowLight(x1,x2,y1,y2,index) {
  const w=x2-x1,h=y2-y1;
  const panes=Math.max(2,Math.round(w/12));
  let glass='';
  for(let p=0;p<panes;p++){
    glass+='<rect x="'+(x1+p*w/panes+0.6)+'" y="'+y1+'" width="'+(w/panes-1.3)+'" height="'+h+'" fill="url(#lamplight)" opacity="'+(0.66+((p+index)%3)*0.12)+'"/>';
  }
  return '<g class="windowLight" style="--delay:'+index*17+'ms"><rect class="bloom" x="'+x1+'" y="'+y1+'" width="'+w+'" height="'+h+'"/>'+glass+'</g>';
}
function renderScene(){
  const b = buildings[current];
  scene.innerHTML = '<defs><linearGradient id="lamplight" x2="0.25" y2="1"><stop stop-color="#fff2b1"/><stop offset=".36" stop-color="#ffc771"/><stop offset="1" stop-color="#ff9e44" stop-opacity=".64"/></linearGradient></defs><image href="'+asset(current)+'" width="768" height="512"/>' +
    b.rows.map((_,index)=>{
      const level = index + 1;
      return '<g class="storey" data-floor="'+level+'">'+openingsFor(b,level).map(({left,right,top,bottom,points},j)=>{
        const label = 'Этаж '+level+', окно '+(j+1);
        const shape = points ? 'polygon points="'+points+'"' :
          'rect x="'+left+'" y="'+top+'" width="'+(right-left)+'" height="'+(bottom-top)+'"';
        const light = points ? '' : windowLight(left,right,top,bottom,j);
        return '<g>'+light+'<'+shape+' class="hit" data-bay="'+j+'" role="button" tabindex="-1" aria-label="'+label+'"/></g>';
      }).join('')+'</g>';
    }).join('') + '<g class="floor-marker" aria-hidden="true"><path d="M0 0h15"/><circle cx="28" r="10"/><text x="28" y="3.6" text-anchor="middle"></text></g>';
  fitScene();
  selectWindow(scene.querySelector('[data-floor="5"] .hit[data-bay="'+demoStacks[current].defaultBay+'"]'));
}
function select(index){
 const oldImage = scene.querySelector('image')?.cloneNode(false);
 const oldView = scene.getAttribute('viewBox');
 const direction = index > current ? 1 : -1;
 const changed = (index+buildings.length)%buildings.length !== current;
 current=(index+buildings.length)%buildings.length;
 $('stage').style.setProperty('--facade-image', 'url('+asset(current)+')');
 $('num').textContent=pad(current+1);$('facadeTotal').textContent='/ '+pad(buildings.length);$('house').textContent=house();
 $('tabs').innerHTML=buildings.map((b,i)=>'<button data-house="'+i+'" aria-pressed="'+(i===current)+'" class="tab '+(i===current?'active':'')+'" aria-label="Фасад '+pad(i+1)+'"><span class="thumb" style="background-image:url('+asset(i)+')"></span><span><span class="tab-label">Фасад </span>'+pad(i+1)+'</span></button>').join('');
 renderScene();
 if(changed){
   siteMotion.changeFacade(scene,oldImage,oldView,direction);
   siteMotion.reveal($('house'));
 }
}
function openPanel(html){content.innerHTML=html;if(!panel.open)panel.showModal();siteMotion.reveal(content);panel.scrollTop=0;panel.querySelector('.close').focus()}
const catalogFloors = [...new Set(layouts.flatMap(layout => layout.floors))].sort((a, b) => b - a);
const gallery = ['Детская комната', 'Рабочий кабинет', 'Кухня-гостиная', 'Гостиная с камином'];
let queueFilter = 0;
const areaFormat = new Intl.NumberFormat('ru-RU', {minimumFractionDigits:2, maximumFractionDigits:2});
const planImage = layout => 'assets/catalog/' + layout.slug + '.webp';

function showFloors() {
  const buttons = catalogFloors.map(number =>
    '<button data-floor="' + number + '">' + number + ' этаж</button>').join('');
  openPanel('<h2>Этажи комплекса</h2><p class="note">В демо представлены планировки двух домов.</p><div class="floorList">' + buttons + '</div>');
}

function layoutButton(layout, fromWindow = false) {
  const number = layout.unitsByFloor[floor];
  const label = number ? '№ '+number : 'Схема из каталога';
  const action = fromWindow ? 'data-window-layout' : 'data-layout';
  return '<button class="unit realUnit" '+action+'="' + layout.slug + '">' +
    '<img loading="lazy" class="planThumb" src="' + planImage(layout) + '" alt="">' +
    '<span class="queue">' + layout.queue + ' очередь · '+label+'</span><strong>' + layout.rooms +
    '-комнатная</strong><span class="area">' + areaFormat.format(layout.area) + ' м²</span></button>';
}

function showUnits(value, queue = 0) {
  floor = value;
  const onFloor = layouts.filter(layout => layout.floors.includes(floor));
  queueFilter = queue;
  const visible = onFloor.filter(layout => !queue || queue === layout.queue);
  const filters = onFloor.length ? '<div class="catalogFilters" aria-label="Дом по очереди строительства">' +
    [0, 1, 2].map(q => '<button aria-pressed="' + (q === queue) + '" data-queue="' +
      q + '">' + (q ? 'Дом ' + q + '-й очереди' : 'Оба дома') + '</button>').join('') + '</div>' : '';
  let list;
  if (visible.length) {
    list = '<div class="units">' + visible.map(layout => layoutButton(layout)).join('') + '</div>';
  } else {
    list = '<p class="catalogEmpty">В демо для этого этажа' +
      (queue ? ' в выбранной очереди' : '') + ' нет планировок.</p>';
  }
  openPanel('<button class="back" data-back="floors">← Все этажи</button><h2>Этаж ' + floor +
    '</h2><p class="note">Планировки для демонстрации интерфейса.</p>' +
    filters + list);
}

function insideButton(layout) {
  return '<button class="inside-button" data-flight="'+layout.slug+'">Посмотреть внутри</button>';
}

function showDesign(slug, fromWindow = false) {
  const layout = layouts.find(item => item.slug === slug && (fromWindow || item.floors.includes(floor)));
  if (!layout) return;
  const back = fromWindow ? (apartmentTour.hasAlternatives() ? '<button class="back" data-back="window">← Планировки проёма</button>' : '') +
    '<p class="window-address">'+apartmentTour.address()+'</p>' :
    '<button class="back" data-back="units">← Планировки этажа</button>';
  const launch = fromWindow ? insideButton(layout) : '';
  const number = layout.unitsByFloor[floor];
  const note = fromWindow ?
    'Демонстрационная планировка для выбранного окна. '+(number ?
      ''+layout.queue+' очередь · '+floor+' этаж · квартира № '+number+'.' :
      'Для '+floor+' этажа в демо нет номера квартиры для этой схемы.') :
    layout.queue+' очередь · '+floor+' этаж · Квартира № '+number;
  const units = !fromWindow && layout.floors.length > 1 ?
    '<label class="unit-selector">Квартира и этаж <select data-unit-select="'+slug+'">'+
    layout.floors.map(n => '<option value="'+n+'"'+(n===floor ? ' selected' : '')+
    '>'+n+' этаж · № '+layout.unitsByFloor[n]+'</option>').join('')+'</select></label>' : '';
  openPanel(back+'<h2>'+layout.title+'</h2><p class="note">'+note+'</p>'+units+launch+
    '<a class="planFull" href="' + planImage(layout) + '" target="_blank" rel="noopener" aria-label="Открыть планировку в полном размере"><img src="' + planImage(layout) + '" alt="План квартиры ' + layout.title + '"><span>Увеличить схему ↗</span></a>' +
    '<section class="designGallery"><h3>Варианты интерьера</h3><p class="note">Иллюстрации для демонстрационного проекта.</p>' +
    '<figure><img id="roomImage" class="interior" src="assets/catalog/interior-2.webp" alt="Кухня-гостиная"><figcaption id="roomCaption">Кухня-гостиная</figcaption></figure>' +
    '<div class="roomChoices" aria-label="Выбрать интерьер">' + [2,3,0,1].map(i =>
      '<button data-room="' + i + '" aria-pressed="' + (i === 2) + '">' + gallery[i] + '</button>').join('') +
    '</div></section>');
}

function changeRoom(index) {
  const image = $('roomImage');
  image.src = 'assets/catalog/interior-' + index + '.webp';
  image.alt = gallery[index];
  image.decode().then(() => { if (image.isConnected && image.alt === gallery[index]) siteMotion.reveal(image); }).catch(()=>{});
  $('roomCaption').textContent = gallery[index];
  content.querySelectorAll('[data-room]').forEach(button =>
    button.setAttribute('aria-pressed', Number(button.dataset.room) === index));
}

function selectWindow(hit) {
  if (!hit) return;
  const old = scene.querySelector('.hit[tabindex="0"]');
  if (old) old.setAttribute('tabindex','-1');
  hit.setAttribute('tabindex','0');
  activeBay = Number(hit.dataset.bay);
  lightFloor(Number(hit.closest('.storey').dataset.floor));
  $('floorNumber').textContent = 'Этаж ' + litFloor + ' · Окно ' + (activeBay + 1);
}
scene.addEventListener('pointerover', event => {
  if (event.pointerType === 'mouse') selectWindow(event.target.closest('.hit'));
});
scene.addEventListener('focusin', event => selectWindow(event.target.closest('.hit')));
scene.addEventListener('click', event => {
  const hit = event.target.closest('.hit');
  if (!hit || Date.now() < suppressUntil) return;
  selectWindow(hit);
  apartmentTour.choose(hit);
});
scene.addEventListener('keydown', event => {
  const hit = event.target.closest('.hit');
  if (!hit) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    apartmentTour.choose(hit);
  }
  const directions = {ArrowLeft:[0,-1], ArrowRight:[0,1], ArrowUp:[1,0], ArrowDown:[-1,0]};
  if (directions[event.key]) {
    event.preventDefault();
    const [dy,dx] = directions[event.key];
    const row = scene.querySelector('[data-floor="'+(litFloor+dy)+'"]');
    const bays = row?.querySelectorAll('.hit');
    if (bays) bays[Math.max(0,Math.min(bays.length-1,activeBay+dx))].focus();
  }
});
$('floorAction').onclick=()=>apartmentTour.choose(scene.querySelector('.hit[tabindex="0"]'));
$('tabs').onclick=e=>{const tab=e.target.closest('[data-house]');if(tab)select(Number(tab.dataset.house))};
$('map-details').addEventListener('click', event => {
  const link = event.target.closest('[data-facade]');
  if (!link) return;
  select(Number(link.dataset.facade));
  $('tabs').querySelector('[aria-pressed="true"]').focus({preventScroll:true});
});
$('prev').onclick=()=>select(current-1);$('next').onclick=()=>select(current+1);
$('floors').onclick=showFloors;
const mobileNav = document.querySelector('.mobile-navigation');
mobileNav.addEventListener('click', event => {
  if (event.target.closest('a')) mobileNav.open = false;
});
panel.querySelector('.close').onclick=()=>panel.close();
panel.onclick = event => {
  if (event.target === panel) {
    const rect = panel.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
    return;
  }
  const button = event.target.closest('button');
  if (!button) return;
  const action = button.dataset;
  if (action.back === 'floors') showFloors();
  if (action.back === 'units') showUnits(floor,queueFilter);
  if (action.back === 'window') apartmentTour.showWindowPlans();
  if (action.floor) showUnits(Number(action.floor));
  if (action.layout) showDesign(action.layout);
  if (action.windowLayout) apartmentTour.showWindowPlan(action.windowLayout);
  if (action.flight) apartmentTour.openFlight(action.flight);
  if (action.queue !== undefined) showUnits(floor,Number(action.queue));
  if (action.room !== undefined) changeRoom(Number(action.room));
};
panel.addEventListener('change',event => {
  const select = event.target.closest('[data-unit-select]');
  if (!select) return;
  floor = Number(select.value);
  showDesign(select.dataset.unitSelect);
  content.querySelector('[data-unit-select]')?.focus({preventScroll:true});
});
const stage=$('stage');
stage.onpointerdown=e=>{start=[e.clientX,e.clientY]};
stage.onpointercancel=()=>start=null;
stage.onpointerup=e=>{if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)){suppressUntil=Date.now()+350;select(current+(dx<0?1:-1))}};
new ResizeObserver(fitScene).observe(stage);
select(document.documentElement.dataset.exhibit === 'apartment' ? 0 : 1);
