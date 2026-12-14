/* Ночное освещение той же модели: фонари и динамическая площадь 1.1. */
(() => {
 class ParkNight {
  constructor(T,scene,model,redraw,mount){
   Object.assign(this,{T,scene,redraw,mount,enabled:false,inView:true,frame:null,lastDraw:0,epoch:performance.now()});
   this.group=new T.Group();this.group.name='Night lighting / park and square 1.1';this.group.visible=false;scene.add(this.group);
   this.palette=['#ff7562','#a5c5ff','#71e6af','#63dfef','#ffc56b','#e49bff'].map(c=>new T.Color(c));
   this.leds=[];this.lampMaterials=[];this.lamps=[];this.materials=new Set();
   model.updateMatrixWorld(true);
   const matrix=new T.Matrix4();
   model.traverse(o=>{
    if(!o.isMesh)return;
    const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>this.materials.add(m));
    if(!mats.some(m=>/Светильник.*рассеиватель/i.test(m.name)))return;
    o.geometry.computeBoundingBox();const center=o.geometry.boundingBox.getCenter(new T.Vector3());
    if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);this.lamps.push(center.clone().applyMatrix4(matrix).applyMatrix4(o.matrixWorld));}}
    else this.lamps.push(center.applyMatrix4(o.matrixWorld));
   });
   for(const m of this.materials){
    if(/^(Sail LED|LED стекла)/i.test(m.name))this.leds.push({material:m,color:m.emissive.clone(),intensity:m.emissiveIntensity});
    if(/Светильник.*рассеиватель/i.test(m.name))this.lampMaterials.push({material:m,color:m.color.clone(),emissive:m.emissive.clone(),intensity:m.emissiveIntensity});
   }
   const square=scene.getObjectByName('Circular_granite_plinth')||scene.getObjectByName('Circular granite plinth');
   // Find by material as well: GLTFLoader normalizes spaces in node names.
   let podium=square;
   if(!podium)model.traverse(o=>{if(!podium&&o.isMesh&&/Circular.*granite.*plinth/i.test(o.name))podium=o;});
   if(podium){const box=new T.Box3().setFromObject(podium);this.center=box.getCenter(new T.Vector3());}
   else this.center=new T.Vector3(23.907747,0,-6.073751).add(model.position);
   this.center.y=.024;
   this.createLamps();this.createSquare();
   this.motion=matchMedia('(prefers-reduced-motion: reduce)');
   this.visibility=()=>this.sync();document.addEventListener('visibilitychange',this.visibility);this.motion.addEventListener('change',this.visibility);
   this.observer=new IntersectionObserver(entries=>{this.inView=entries[0].isIntersecting;this.sync();});this.observer.observe(mount);
   mount.dataset.nightLamps=String(this.lamps.length);
  }
  glowMaterial(billboard=false){
   const T=this.T;
   return new T.ShaderMaterial({
    uniforms:{uColor:{value:new T.Color('#ffd49c')},uOpacity:{value:billboard?.78:.25},uSize:{value:billboard?.25:.88}},
    vertexShader:billboard?`varying vec2 vUv;uniform float uSize;
     void main(){vUv=uv;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*uSize;gl_Position=projectionMatrix*p;}`:
     `varying vec2 vUv;uniform float uSize;void main(){vUv=uv;vec3 p=position*uSize;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform vec3 uColor;uniform float uOpacity;
     void main(){float r=length(vUv-.5)*2.;float a=pow(max(0.,1.-r),2.6)*uOpacity;if(a<.002)discard;gl_FragColor=vec4(uColor,a);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     }`,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:true,toneMapped:false
   });
  }
  createLamps(){
   const T=this.T;if(!this.lamps.length)return;
   const haloGeo=new T.PlaneGeometry(1,1),poolGeo=new T.PlaneGeometry(1,1);poolGeo.rotateX(-Math.PI/2);
   this.halos=new T.InstancedMesh(haloGeo,this.glowMaterial(true),this.lamps.length);
   this.pools=new T.InstancedMesh(poolGeo,this.glowMaterial(false),this.lamps.length);
   const matrix=new T.Matrix4();
   this.lamps.forEach((p,i)=>{matrix.makeTranslation(p.x,p.y,p.z);this.halos.setMatrixAt(i,matrix);matrix.makeTranslation(p.x,.0215,p.z);this.pools.setMatrixAt(i,matrix);});
   this.halos.name='Warm lamp halos';this.pools.name='Warm pools on paths';this.halos.frustumCulled=false;this.pools.frustumCulled=false;
   this.halos.renderOrder=10;this.pools.renderOrder=9;this.group.add(this.halos,this.pools);
  }
  createSquare(){
   const T=this.T;
   this.squareMaterial=new T.ShaderMaterial({
    uniforms:{uTime:{value:0}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform float uTime;
     void main(){vec2 p=vUv-.5;float r=length(p)*2.;float a=atan(p.y,p.x)+uTime*.075;
      vec3 hue=.62+.38*cos(a*2.+vec3(0.,2.094,4.188));
      float edge=(1.-smoothstep(.012,.026,abs(r-.945)))*.75;
      float inner=(1.-smoothstep(.008,.025,abs(r-.286)))*.65;
      float wash=pow(max(0.,1.-r),1.6)*.17;
      float alpha=max(max(edge,inner),wash);if(alpha<.002)discard;
      gl_FragColor=vec4(hue,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }`,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:true,toneMapped:false,side:T.DoubleSide
   });
   const floor=new T.Mesh(new T.PlaneGeometry(2.4,2.4),this.squareMaterial);floor.rotation.x=-Math.PI/2;floor.position.copy(this.center);floor.renderOrder=8;this.group.add(floor);
   this.lights=[];
   for(let i=0;i<3;i++){const a=i*Math.PI*2/3,l=new T.PointLight(this.palette[i*2],.10,1.5,2);l.position.copy(this.center).add(new T.Vector3(Math.cos(a)*.27,.20,Math.sin(a)*.27));this.group.add(l);this.lights.push(l);}
   this.podiumMaterials=[...this.materials].filter(m=>/LED подиума/i.test(m.name)).map(m=>({material:m,color:m.emissive.clone(),intensity:m.emissiveIntensity}));
  }
  colorAt(phase,out){const i=Math.floor(phase),t=phase-i;return out.copy(this.palette[i%6]).lerp(this.palette[(i+1)%6],t*t*(3-2*t));}
  update(seconds){
   this.squareMaterial.uniforms.uTime.value=seconds;
   this.leds.forEach((item,i)=>{this.colorAt(seconds*.12+i%6,item.material.emissive);item.material.emissiveIntensity=2.2;});
   this.podiumMaterials.forEach(item=>{this.colorAt(seconds*.12,item.material.emissive);item.material.emissiveIntensity=2.4;});
   this.lights.forEach((l,i)=>this.colorAt(seconds*.12+i*2,l.color));
   this.mount.dataset.nightPhase=seconds.toFixed(2);
  }
  setEnabled(enabled){
   this.enabled=enabled;this.group.visible=enabled;
   this.lampMaterials.forEach(({material:m,color,emissive,intensity})=>{m.color.copy(enabled?new this.T.Color('#fff1cf'):color);m.emissive.copy(enabled?new this.T.Color('#ffc881'):emissive);m.emissiveIntensity=enabled?2.1:intensity;});
   if(enabled)this.update(this.motion.matches?0:(performance.now()-this.epoch)/1000);
   else [...this.leds,...this.podiumMaterials].forEach(({material:m,color,intensity})=>{m.emissive.copy(color);m.emissiveIntensity=intensity;});
   this.mount.dataset.nightLighting=enabled?'on':'off';this.sync();
  }
  sync(){
   const run=this.enabled&&this.inView&&!document.hidden&&!this.motion.matches;
   if(!run){if(this.frame)cancelAnimationFrame(this.frame);this.frame=null;return;}
   if(this.frame)return;
   const tick=now=>{this.frame=null;if(!this.enabled||!this.inView||document.hidden||this.motion.matches)return;
    if(now-this.lastDraw>=40){this.lastDraw=now;this.update((now-this.epoch)/1000);this.redraw();}
    this.frame=requestAnimationFrame(tick);
   };this.frame=requestAnimationFrame(tick);
  }
 }
 window.ParkNight=ParkNight;
})();
