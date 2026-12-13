/* Одно посещение относится к объекту, один ромб — ко всей стране. */
(() => {
 const progress=(country,points,visited)=>{
  const ids=points.filter(p=>p.collectible&&p.sectionId===country.id).map(p=>p.id);
  const marked=new Set(visited),done=ids.filter(id=>marked.has(id)).length;
  return {done,total:ids.length,complete:ids.length>0&&done===ids.length,remaining:ids.filter(id=>!marked.has(id))};
 };
 window.PARK_PASSPORT={progress};
})();
