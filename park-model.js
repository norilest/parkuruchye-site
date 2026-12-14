/* Реальная геометрия Blender. Интерфейс карточек сохранён. */
(() => {
 class ParkScene {
  constructor(mount,onSelect) {
   Object.assign(this,{mount,onSelect,zoom:1,plan:false,evening:false,selected:null,route:[],visible:null,dragMode:'pan'});
   mount.innerHTML='<div class="model-status" role="status">Загружаем модель парка…<progress max="100" value="0"></progress></div>';
   this.ready=this.load();
  }
  async load() {
   try {
    const [T,{GLTFLoader},{OrbitControls},{mergeGeometries},{DRACOLoader}]=await Promise.all([import('./vendor/three.module.js'),import('./vendor/GLTFLoader.js'),import('./vendor/OrbitControls.js?v=20261214-controls'),import('./vendor/BufferGeometryUtils.js'),import('./vendor/DRACOLoader.js')]);
    this.T=T;this.scene=new T.Scene();
    this.renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.95;this.renderer.setClearColor(0,0);
    const canvas=this.renderer.domElement;canvas.setAttribute('aria-label','Модель парка: тяните для перемещения; колесо или два пальца — масштаб. Поворот включается отдельной кнопкой.');canvas.tabIndex=0;this.mount.prepend(canvas);
    this.camera=new T.OrthographicCamera(-60,60,60,-60,.01,1500);
    this.bindGestures();
    this.controls=new OrbitControls(this.camera,this.mount);this.controls.enableDamping=false;this.controls.minZoom=.4;this.controls.maxZoom=80;
    this.controls.enablePan=true;this.controls.enableZoom=true;this.controls.zoomToCursor=true;this.controls.panSpeed=1;this.controls.zoomSpeed=1;
    this.controls.mouseButtons={LEFT:T.MOUSE.PAN,MIDDLE:T.MOUSE.DOLLY,RIGHT:T.MOUSE.ROTATE};
    this.controls.touches={ONE:T.TOUCH.PAN,TWO:T.TOUCH.DOLLY_PAN};
    this.controls.listenToKeyEvents(canvas);
    this.controls.addEventListener('start',()=>this.mount.classList.add('is-interacting'));
    this.controls.addEventListener('end',()=>this.mount.classList.remove('is-interacting'));
    this.controls.minPolarAngle=.08;this.controls.maxPolarAngle=Math.PI/2.12;this.controls.screenSpacePanning=true;
    this.controls.addEventListener('change',()=>{this.zoom=this.camera.zoom;this.schedule();});
    this.hemi=new T.HemisphereLight(0xe4f0ff,0x78865b,1.3);this.sun=new T.DirectionalLight(0xfff0d7,1.6);this.sun.position.set(-45,100,65);
    this.fill=new T.DirectionalLight(0xe7eeff,.4);this.fill.position.set(45,40,-60);this.scene.add(this.hemi,this.sun,this.fill);
    const draco=new DRACOLoader();draco.setDecoderPath('./vendor/draco/');draco.setDecoderConfig({type:'wasm'});draco.setWorkerLimit(2);
    const gltf=await new GLTFLoader().setDRACOLoader(draco).loadAsync(window.PARK_DATA.model.src,e=>{const p=this.mount.querySelector('progress');if(p&&e.total)p.value=100*e.loaded/e.total;});draco.dispose();
    this.model=gltf.scene;this.model.updateMatrixWorld(true);this.bounds=new T.Box3().setFromObject(this.model);
    this.center=this.bounds.getCenter(new T.Vector3());this.center.y=0;this.model.position.sub(this.center);this.scene.add(this.model);
    this.model.traverse(o=>{
     if(!o.isMesh)return;
     (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{
      m.side=T.DoubleSide;if(m.transparent)m.depthWrite=false;
      if(/вода|water/i.test(m.name)){m.color.set('#477f8d');m.roughness=.38;m.metalness=.12;}
      if(m.emissive){m.userData.dayEmission=Math.min(m.emissiveIntensity,.45);m.emissiveIntensity=m.userData.dayEmission;}
     });
     if(o.isInstancedMesh){o.computeBoundingBox();o.computeBoundingSphere();}
    });
    this.night=new window.ParkNight(T,this.scene,this.model,()=>this.schedule(),this.mount);
    this.mergeStatic(mergeGeometries);this.addMarkers();
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.mount);
    canvas.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='='){e.preventDefault();this.setZoom(this.zoom*1.2);}if(e.key==='-'){e.preventDefault();this.setZoom(this.zoom/1.2);}if(e.key==='Home'){e.preventDefault();this.reset();}});
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.showError('Видеоконтекст остановлен. Загрузите модель снова.');});
    canvas.addEventListener('webglcontextrestored',()=>this.schedule());
    this.loaded=true;this.mount.querySelector('.model-status')?.remove();this.mount.dataset.modelState='ready';
    this.resize();this.reset();this.setEvening(this.evening);this.setSelection(this.selected);this.setRoute(this.route);this.setVisible(this.visible);this.setVisited(this.visited||[]);this.setDragMode('pan');
    window.dispatchEvent(new CustomEvent('park-model-ready',{detail:{source:window.PARK_DATA.model.src}}));
   }catch(error){console.error('Park model loading failed',error);this.showError('Не удалось открыть 3D-модель. Проверьте соединение и попробуйте ещё раз.');}
  }
  bindGestures(){
   // OrbitControls captures pointers on the common surface, including starts
   // over a numbered marker. A stationary tap selects; a drag or pinch never
   // opens a card when released. Keyboard activation remains a normal click.
   const active=new Map();let moved=false;
   this.mount.style.touchAction='none';
   this.mount.addEventListener('pointerdown',event=>{
    if(active.size===0)moved=false;
    active.set(event.pointerId,{x:event.clientX,y:event.clientY,marker:event.target.closest('.model-pin'),button:event.button});
    if(active.size>1)moved=true;
   },true);
   this.mount.addEventListener('pointermove',event=>{const p=active.get(event.pointerId);if(p&&Math.hypot(event.clientX-p.x,event.clientY-p.y)>5)moved=true;},true);
   const finish=event=>{
    const p=active.get(event.pointerId),tap=event.type==='pointerup'&&p&&active.size===1&&!moved&&p.button===0&&p.marker;
    active.delete(event.pointerId);
    if(tap){const id=p.marker.dataset.zone;queueMicrotask(()=>this.onSelect(id));}
    if(!active.size)this.mount.classList.remove('is-interacting');
   };
   this.mount.addEventListener('pointerup',finish,true);this.mount.addEventListener('pointercancel',finish,true);
  }
  setDragMode(mode){
   this.dragMode=this.plan?'pan':mode;
   if(this.controls){this.controls.mouseButtons.LEFT=this.dragMode==='rotate'?this.T.MOUSE.ROTATE:this.T.MOUSE.PAN;this.controls.touches.ONE=this.dragMode==='rotate'?this.T.TOUCH.ROTATE:this.T.TOUCH.PAN;}
   this.mount.dataset.dragMode=this.dragMode;
   const button=document.getElementById('rotate-view');if(button){button.setAttribute('aria-pressed',String(this.dragMode==='rotate'));button.setAttribute('aria-label',this.dragMode==='rotate'?'Вернуться к перемещению модели':'Включить вращение перетаскиванием');button.title=this.dragMode==='rotate'?'Тяните для вращения. Нажмите, чтобы снова перемещать.':'Поворот модели мышью или одним пальцем';}
   const note=document.querySelector('.scene-note');if(note)note.textContent=this.dragMode==='rotate'?'Тяните — поворот · два пальца — масштаб':'Тяните — перемещение · два пальца — масштаб';
  }
  showError(message) {
   this.mount.dataset.modelState='error';this.mount.querySelector('.model-status')?.remove();
   const box=document.createElement('div');box.className='model-status';box.setAttribute('role','alert');
   const label=document.createElement('span');label.textContent=message;
   const retry=document.createElement('button');retry.className='primary-button';retry.textContent='Повторить';retry.addEventListener('click',()=>location.reload());
   box.append(label,retry);this.mount.append(box);
  }
  mergeStatic(mergeGeometries) {
   // GPU vegetation remains shared; batch only the small opaque CAD details.
   const groups=new Map(),remove=[];this.scene.updateMatrixWorld(true);
   this.model.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material)||o.material.transparent||o.material.map)return;
    const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);
    for(const key of Object.keys(g.attributes))if(!['position','normal'].includes(key))g.deleteAttribute(key);
    if(!g.attributes.normal)g.computeVertexNormals();
    const list=groups.get(o.material)||[];list.push(g);groups.set(o.material,list);remove.push(o);
   });
   this.batched=new this.T.Group();this.batched.name='CAD details / material batches';this.scene.add(this.batched);
   for(const [material,geometries]of groups){const g=mergeGeometries(geometries,false);if(!g)throw new Error('Cannot batch '+material.name);const mesh=new this.T.Mesh(g,material);mesh.name=material.name;this.batched.add(mesh);geometries.forEach(q=>q.dispose());}
   remove.forEach(o=>o.removeFromParent());
  }
  addMarkers() {
   const T=this.T;this.overlay=document.createElement('div');this.overlay.className='model-markers';this.mount.append(this.overlay);this.markers=new Map();
   this.groundMarks=new T.Group();this.scene.add(this.groundMarks);
   this.leaders=document.createElementNS('http://www.w3.org/2000/svg','svg');this.leaders.classList.add('model-leaders');this.overlay.prepend(this.leaders);
   for(const zone of window.PARK_DATA.points){
    const p=zone.modelPosition,world=new T.Vector3(p[0]-this.center.x,.028,-p[1]-this.center.z);
    const button=document.createElement('button');button.className='model-pin'+(zone.sectionId==='russia'?' light-ink':'');button.dataset.zone=zone.id;button.dataset.point=zone.id;button.style.setProperty('--pin-color',zone.color);button.setAttribute('aria-label',`${zone.number}. ${zone.title}`);button.title=`${zone.number} — ${zone.title}`;
    const face=document.createElement('span');face.textContent=zone.number;button.append(face);button.addEventListener('click',event=>{event.stopPropagation();if(event.detail===0)this.onSelect(zone.id);});this.overlay.append(button);
    const ring=new T.Mesh(new T.RingGeometry(.9,.95,48),new T.MeshBasicMaterial({color:zone.color,transparent:true,opacity:.75,side:T.DoubleSide,depthTest:false}));
    const leader=document.createElementNS('http://www.w3.org/2000/svg','line');this.leaders.append(leader);
    ring.rotation.x=-Math.PI/2;ring.position.copy(world);ring.visible=false;ring.renderOrder=8;this.groundMarks.add(ring);this.markers.set(zone.id,{button,world,ring,zone,leader});
   }
  }
  resize() {
   if(!this.renderer||!this.loaded)return;
   const {width,height}=this.mount.getBoundingClientRect();if(width<2||height<2)return;
   this.renderer.setSize(width,height,false);const size=this.bounds.getSize(new this.T.Vector3()),aspect=width/height;
   this.halfHeight=Math.max(size.x/aspect,size.z*(this.plan?1:.79))*.59;
   this.camera.left=-this.halfHeight*aspect;this.camera.right=this.halfHeight*aspect;this.camera.top=this.halfHeight;this.camera.bottom=-this.halfHeight;
   this.camera.updateProjectionMatrix();this.schedule();
  }
  frameCamera(target,zoom=1) {
   if(!this.loaded)return;this.controls.target.copy(target);
   this.camera.position.copy(target).add(this.plan?new this.T.Vector3(0,240,.001):new this.T.Vector3(10,160,170));
   this.camera.zoom=zoom;this.zoom=zoom;this.camera.lookAt(target);this.camera.updateProjectionMatrix();this.controls.update();this.schedule();
  }
  schedule(){if(!this.loaded||this.frame)return;this.frame=requestAnimationFrame(()=>{this.frame=null;this.render();});}
  render(){
   if(!this.loaded||!this.mount.clientWidth||!this.mount.clientHeight)return;
   this.camera.updateMatrixWorld();this.renderer.render(this.scene,this.camera);const w=this.mount.clientWidth,h=this.mount.clientHeight;
   this.leaders.setAttribute('viewBox',`0 0 ${w} ${h}`);
   const layoutKey=[w,h,this.camera.zoom.toFixed(3),...this.camera.quaternion.toArray().map(n=>n.toFixed(3)),this.selected,(this.visible||[]).join(',')].join('|');
   const relayout=layoutKey!==this.markerLayoutKey;this.markerLayoutKey=layoutKey;
   const placed=[];
   const markers=[...this.markers].sort(([a],[b])=>a===this.selected?-1:b===this.selected?1:a.localeCompare(b,undefined,{numeric:true}));
   for(const [id,m]of markers){
    const p=m.world.clone();p.y+=.14;p.project(this.camera);
    m.button.hidden=(this.visible&&!this.visible.includes(id))||p.z< -1||p.z>1||Math.abs(p.x)>1.03||Math.abs(p.y)>1.03;
    m.leader.style.display=m.button.hidden?'none':'';if(m.button.hidden)continue;
    const ax=(p.x+1)*w/2,ay=(1-p.y)*h/2;let x=ax,y=ay,best=Infinity;
    // Keep offsets stable during panning. A camera translation must not shuffle
    // the labels between competing positions around their actual CAD anchors.
    const previous=m.labelOffset||[0,0];
    if(!relayout&&m.labelOffset){x=Math.max(15,Math.min(w-15,ax+previous[0]));y=Math.max(15,Math.min(h-15,ay+previous[1]));}
    else for(let i=-1;i<81;i++){
     const r=i<=0?0:Math.ceil(i/16)*18,t=i*Math.PI/8;
     const dx=i===-1?previous[0]:Math.cos(t)*r,dy=i===-1?previous[1]:Math.sin(t)*r;
     const cx=Math.max(15,Math.min(w-15,ax+dx)),cy=Math.max(15,Math.min(h-15,ay+dy));
     const toolsOverlap=cx>w-75&&cy>h-205?2000:0;
     const collision=toolsOverlap+placed.reduce((sum,q)=>sum+Math.max(0,28-Math.hypot(q[0]-cx,q[1]-cy))**2,0);
     const score=collision*100+Math.hypot(cx-ax,cy-ay)+Math.hypot(cx-ax-previous[0],cy-ay-previous[1])*.25;
     if(score<best){best=score;x=cx;y=cy;}
    }
    if(relayout||!m.labelOffset)m.labelOffset=[x-ax,y-ay];
    placed.push([x,y]);m.button.style.left=`${x}px`;m.button.style.top=`${y}px`;
    m.leader.setAttribute('x1',ax);m.leader.setAttribute('y1',ay);m.leader.setAttribute('x2',x);m.leader.setAttribute('y2',y);m.leader.style.opacity=Math.hypot(x-ax,y-ay)>7?'.65':'0';
   }
   this.mount.dataset.drawCalls=String(this.renderer.info.render.calls);
   this.mount.dataset.viewTarget=this.controls.target.toArray().map(n=>n.toFixed(5)).join(',');
   this.mount.dataset.viewZoom=this.camera.zoom.toFixed(5);
  }
  setSelection(id){
   this.selected=id;if(!this.loaded)return;
   for(const [key,m]of this.markers){m.button.classList.toggle('is-selected',key===id);m.button.setAttribute('aria-pressed',String(key===id));m.ring.visible=key===id||this.route.includes(key);}
   if(id&&this.markers.has(id))this.frameCamera(this.markers.get(id).world.clone().setY(0),10);
   else if(id)this.focusSection(id);this.schedule();
  }
  setRoute(ids){
   this.route=ids||[];if(!this.loaded)return;
   for(const [id,m]of this.markers){const i=this.route.indexOf(id);m.button.classList.toggle('on-route',i!==-1);m.button.dataset.stop=i===-1?'':String(i+1);m.ring.visible=id===this.selected||i!==-1;}
   // Exact CAD route lines already live in the GLB: no invented shortcuts.
   if(this.route.length&&!this.selected)this.frameCamera(new this.T.Vector3(0,0,0),1);
   this.schedule();
  }
  setVisible(ids){this.visible=ids;this.schedule();}
  setVisited(ids){this.visited=ids;if(this.markers)for(const [id,m]of this.markers){m.button.classList.toggle('is-visited',ids.includes(id));m.button.setAttribute('aria-label',`${m.zone.number}. ${m.zone.title}${ids.includes(id)?'. Посещено':''}`);}this.schedule();}
  focusSection(id){
   if(!this.loaded)return;const s=window.PARK_DATA.sections.find(s=>s.id===id);if(!s)return;
   const members=s.pointIds.map(pid=>this.markers.get(pid)?.world).filter(Boolean);if(!members.length)return;
   const box=new this.T.Box3().setFromPoints(members),target=box.getCenter(new this.T.Vector3()).setY(0),size=box.getSize(new this.T.Vector3());
   const aspect=this.mount.clientWidth/this.mount.clientHeight,span=Math.max(size.z*.8,size.x/aspect,6),zoom=Math.max(1,Math.min(10,this.halfHeight*2/(span*1.5)));
   this.frameCamera(target,zoom);
  }
  setView(plan){this.plan=plan;if(!this.loaded)return;this.controls.enableRotate=!plan;if(plan)this.setDragMode('pan');this.resize();this.frameCamera(this.controls.target.clone(),this.zoom);}
  setEvening(evening){
   this.evening=evening;if(!this.loaded)return;this.hemi.intensity=evening?.20:1.3;this.sun.intensity=evening?.18:1.6;this.fill.intensity=evening?.10:.4;this.sun.color.set(evening?'#aabfff':'#fff0d7');this.renderer.toneMappingExposure=evening?1.05:.95;
   const mats=new Set();this.scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>mats.add(m));});
   mats.forEach(m=>{if(m.emissive&&m.userData.dayEmission!==undefined)m.emissiveIntensity=evening?Math.max(m.userData.dayEmission*3,.7):m.userData.dayEmission;});
   if(this.markers)for(const m of this.markers.values())m.ring.material.opacity=evening?.2:.75;
   this.night?.setEnabled(evening);this.schedule();
  }
  setZoom(zoom){this.zoom=Math.max(.4,Math.min(80,zoom));if(!this.loaded)return;this.camera.zoom=this.zoom;this.camera.updateProjectionMatrix();this.controls.update();this.schedule();}
  rotate(){if(!this.loaded||this.plan)return;this.setDragMode(this.dragMode==='rotate'?'pan':'rotate');}
  reset(){if(!this.loaded){this.zoom=1;return;}this.setDragMode('pan');this.frameCamera(new this.T.Vector3(0,0,0),1);}
 }
 window.ParkScene=ParkScene;
})();
