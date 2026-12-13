// Measure only after the video has expanded the scroll track. Before that
// the browser considers both large images close enough to fetch immediately.
document.addEventListener('DOMContentLoaded', () => {
  const images = document.querySelectorAll('.scene-track img[data-src]');
  function load(img) {
    img.src = img.dataset.src;
    delete img.dataset.src;
  }
  if (!('IntersectionObserver' in window)) {
    images.forEach(load);
    return;
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      load(entry.target);
      observer.unobserve(entry.target);
    }
  }, {rootMargin:'1200px 0px'});
  images.forEach(img => observer.observe(img));
});

(() => {
  const album = document.querySelector('.album-view');
  const rooms = [...document.querySelectorAll('[data-still]')];
  const photo = album.querySelector('img');
  const link = album.querySelector('a');
  const caption = album.querySelector('span');
  let active = 0;
  function show(index) {
    active = (index + rooms.length) % rooms.length;
    const room = rooms[active];
    rooms.forEach(button => button.setAttribute('aria-pressed',String(button===room)));
    photo.src = link.href = 'assets/demo/interior-'+room.dataset.still+'.webp';
    photo.alt = room.textContent;
    caption.textContent = '0'+(active+1)+' / 04　'+room.textContent;
    siteMotion.reveal(photo);
  }
  rooms.forEach((button,i) => button.onclick = () => show(i));
  const [prev,next] = album.querySelectorAll('button');
  prev.onclick = () => show(active-1);
  next.onclick = () => show(active+1);
})();
