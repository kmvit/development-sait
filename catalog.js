// Fictional inventory. The first scheme also carries the interactive apartment tour.
const layouts = [
  [1,42.42,1,'tour'], [1,38.6,1,'compact'], [1,63.8,2,'garden'],
  [2,46.8,1,'corner'], [2,68.4,2,'family'], [2,75.2,2,'terrace']
].map(([queue,area,rooms,plan],index) => {
  const floors = Array.from({length:8},(_,i)=>i+1);
  const unitsByFloor = Object.fromEntries(floors.map(f=>[f,String(f*100+index+1)]));
  const size = area.toFixed(2);
  return {queue,area,rooms,plan,floors,unitsByFloor,slug:'q'+queue+'-'+size.replace('.','-'),
    title:rooms+'-комнатная '+size.replace('.',',')+' м²'};
});
