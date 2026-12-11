/* Сменный слой визуализации. Не зависит от карточек, маршрутов и навигации. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const zones = window.PARK_DATA.zones;
  class ParkScene {
    constructor(svg, onSelect) {
      this.svg = svg; this.onSelect = onSelect;
      this.angle = -.28; this.zoom = 1; this.plan = false; this.evening = false;
      this.selected = null; this.route = []; this.visible = null;
      this.trees = this.makeTrees();
      this.render();
      this.resizeObserver = new ResizeObserver(() => this.schedule());
      this.resizeObserver.observe(svg);
      svg.addEventListener('click', event => {
        if (this.dragged) return;
        const node = event.target.closest('[data-zone]');
        if (node) onSelect(node.dataset.zone);
      });
      svg.addEventListener('keydown', event => {
        const node = event.target.closest('[data-zone]');
        if (node && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onSelect(node.dataset.zone); }
      });
      svg.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.target.closest('[data-zone]')) return;
        this.drag = { x: event.clientX, angle: this.angle }; this.dragged = false;
        svg.setPointerCapture(event.pointerId);
      });
      svg.addEventListener('pointermove', event => {
        if (!this.drag || this.plan) return;
        const delta = event.clientX - this.drag.x;
        if (Math.abs(delta) > 5) { this.dragged = true; this.angle = this.drag.angle + delta * .005; this.schedule(); }
      });
      const release = () => { this.drag = null; setTimeout(() => { this.dragged = false; }, 0); };
      svg.addEventListener('pointerup', release); svg.addEventListener('pointercancel', release);
      svg.addEventListener('wheel', event => { if (!event.ctrlKey && !event.metaKey) { event.preventDefault(); this.setZoom(this.zoom + (event.deltaY < 0 ? .08 : -.08)); } }, { passive: false });
    }
    project(x, y, z = 0) {
      const angle = this.plan ? 0 : this.angle;
      const rx = x * Math.cos(angle) - y * Math.sin(angle), ry = x * Math.sin(angle) + y * Math.cos(angle);
      return [550 + rx * this.zoom, 480 + (ry * (this.plan ? .91 : .58) - z * (this.plan ? .14 : 1)) * this.zoom];
    }
    point(x, y, z = 0) { return this.project(x, y, z).map(v => v.toFixed(2)).join(','); }
    polygon(points, attrs = '') { return `<polygon points="${points.map(p => this.point(...p)).join(' ')}" ${attrs}/>`; }
    smooth(points, z = 0, closed = false) {
      const pp = points.map(p => this.project(p[0], p[1], z));
      if (closed) { let d = `M ${(pp[0][0]+pp[pp.length-1][0])/2},${(pp[0][1]+pp[pp.length-1][1])/2}`; pp.forEach((p,i) => {const n = pp[(i+1)%pp.length];d += ` Q ${p[0]},${p[1]} ${(p[0]+n[0])/2},${(p[1]+n[1])/2}`;});return d+' Z'; }
      return pp.reduce((d,p,i) => d + `${i ? ' L' : 'M'} ${p[0].toFixed(2)},${p[1].toFixed(2)}`, '');
    }
    circle(x,y,r,z = 0) { return Array.from({length:36},(_,i) => [x+Math.cos(i*Math.PI/18)*r,y+Math.sin(i*Math.PI/18)*r,z]); }
    schedule() { if (this.frame) return; this.frame = requestAnimationFrame(() => { this.frame = null; this.render(); }); }
    setSelection(id) { this.selected = id; this.schedule(); }
    setRoute(ids) { this.route = ids || []; this.schedule(); }
    setVisible(ids) { this.visible = ids; this.schedule(); }
    setView(plan) { this.plan = plan; this.schedule(); }
    setEvening(evening) { this.evening = evening; this.schedule(); }
    setZoom(zoom) { this.zoom = Math.max(.7, Math.min(1.7, zoom)); this.schedule(); }
    rotate() { this.angle += Math.PI/6; this.schedule(); }
    reset() { this.angle = -.28; this.zoom = 1; this.schedule(); }
    makeTrees() {
      let seed = 41; const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
      const trees = [], ring = [zones[3],zones[1],zones[5],zones[2],zones[4],zones[3]].map(z => z.position);
      const distance = (p,a,b) => { const vx=b[0]-a[0],vy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vy)/(vx*vx+vy*vy)));return Math.hypot(p[0]-a[0]-t*vx,p[1]-a[1]-t*vy); };
      for (let i=0;i<1100 && trees.length<163;i++) {
        const x=rand()*850-425,y=rand()*640-320;
        if ((x/425)**2+(y/320)**2>1 || Math.abs(x-(Math.sin(y*.012)*42+45))<38) continue;
        if (zones.some(z => Math.hypot(z.position[0]-x,z.position[1]-y)<63)) continue;
        if (ring.some((p,i) => i>0 && distance([x,y],ring[i-1],p)<22)) continue;
        if (distance([x,y],zones[0].position,zones[1].position)<23 || distance([x,y],zones[0].position,zones[4].position)<23) continue;
        trees.push({x,y,h:24+rand()*27,r:11+rand()*9,variant:Math.floor(rand()*5),birch:x<-140&&y<0});
      }
      return trees;
    }
    tree(tree) {
      const {x,y,h,r,variant,birch}=tree, p=this.project(x,y), top=this.project(x,y,h), s=this.zoom;
      const colors=this.evening?['#51634a','#637251','#465c46','#70825c','#596b4c']:['#80956a','#94a779','#6c855c','#a0af85','#7b916a'];
      const fill=colors[variant];
      if(this.plan)return `<circle cx="${p[0]}" cy="${p[1]}" r="${r*s}" fill="${fill}"/><circle cx="${p[0]-3*s}" cy="${p[1]-3*s}" r="${r*.65*s}" fill="${fill}" filter="url(#tree-light)"/>`;
      return `<ellipse cx="${p[0]+5*s}" cy="${p[1]+2*s}" rx="${r*1.1*s}" ry="${r*.36*s}" fill="#526847" opacity=".15"/><path d="M${p[0]},${p[1]} L${top[0]},${top[1]+3*s}" stroke="${birch?'#e1ddc8':'#82755a'}" stroke-width="${birch?4:3}"/><ellipse cx="${top[0]}" cy="${top[1]}" rx="${r*s}" ry="${r*1.14*s}" fill="${fill}"/><ellipse cx="${top[0]-r*.25*s}" cy="${top[1]-r*.28*s}" rx="${r*.73*s}" ry="${r*.79*s}" fill="${fill}" filter="url(#tree-light)"/><ellipse cx="${top[0]+r*.35*s}" cy="${top[1]+r*.3*s}" rx="${r*.6*s}" ry="${r*.75*s}" fill="#405835" opacity=".11"/>`;
    }
    building(zone) {
      const [x,y]=zone.position, p=(a,b,c=0)=>this.point(x+a,y+b,c), poly=(pts,fill,extra='')=>this.polygon(pts.map(a=>[x+a[0],y+a[1],a[2]||0]),`fill="${fill}" ${extra}`);
      let out=this.polygon(this.circle(x,y,47),`fill="${this.evening?'#716c55':'#d6cdb9'}" stroke="${this.evening?'#8b8064':'#e8e1ce'}" stroke-width="3"`);
      if(zone.id==='belarus') {
        const screen = [[-29,3],[29,3],[29,34],[-29,34]];
        const diamond = [[-3,29],[3,29],[3,24],[8,24],[8,21],[13,21],[13,15],
          [8,15],[8,12],[3,12],[3,7],[-3,7],[-3,12],[-8,12],[-8,15],[-13,15],
          [-13,21],[-8,21],[-8,24],[-3,24]];
        const screenPath = points => 'M' + points.map(([a,h]) => p(a,-21,h)).join(' L') + ' Z';
        out+=`<path d="${screenPath(screen)} ${screenPath(diamond)}" fill="#795340" fill-rule="evenodd"/>`;
        out+=poly([[-29,-21,3],[-29,-3,3],[-29,-3,34],[-29,-21,34]],'#8f664d');
        out+=this.polygon(this.circle(x,y,9,10),'fill="#b68e64" stroke="#8c7050" stroke-width="1.5"');
        for (const [a,b] of [[-29,-21],[29,-21],[-29,21],[29,21]]) {
          out+=`<path d="M${p(a,b)} L${p(a,b,37)}" fill="none" stroke="#a27c55" stroke-width="${4*this.zoom}"/>`;
        }
        out+=poly([[-34,25,34],[34,25,34],[34,25,38],[-34,25,38]],'#977453');
        out+=poly([[-34,-26,38],[34,-26,38],[34,25,38],[-34,25,38]],'#c5a781');
      } else if(zone.id==='china') {
        out+=poly([[-37,0,0],[37,0,0],[37,0,46],[-37,0,46]],'#ddd9c5');
        const c=this.project(x,y,21);out+=`<ellipse cx="${c[0]}" cy="${c[1]}" rx="${17*this.zoom}" ry="${21*this.zoom*(this.plan?.4:1)}" fill="${this.evening?'#58674b':'#95a77a'}" stroke="#cbc5ae" stroke-width="2"/>`;
      } else if(zone.id==='armenia') {
        [-22,0,23].forEach((a,i)=>{const h=[29,44,35][i];out+=poly([[a-7,0,0],[a+7,0,0],[a+7,0,h],[a-7,0,h]],'#b59d89');out+=`<path d="M${p(a,0,h-8)} L${p(a-4,0,h-15)} L${p(a,0,h-23)} L${p(a+4,0,h-15)}Z" fill="none" stroke="#856e60" stroke-width="1.3"/>`;});
      } else if(zone.id==='kazakhstan') {
        const corners=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*29,Math.sin(i*Math.PI/4)*29]);
        corners.forEach(a=>{out+=`<path d="M${p(...a)} L${p(...a,32)} L${p(0,0,54)}" fill="none" stroke="#a78958" stroke-width="${2.5*this.zoom}"/>`;});
        out+=this.polygon(this.circle(x,y,8,51),'fill="none" stroke="#8c704a" stroke-width="3"');
      } else {
        [[-27,-20],[27,-20],[27,20],[-27,20]].forEach(a=>{out+=`<path d="M${p(...a)} L${p(...a,32)}" stroke="#a98d61" stroke-width="${4*this.zoom}"/>`;});
        out+=poly([[-34,-26,33],[34,-26,33],[34,26,33],[-34,26,33]],'#b7a785');
        out+=poly([[-34,-26,33],[34,-26,33],[28,0,54],[-28,0,54]],zone.id==='russia'?'#9b9b80':'#bea989');
        out+=poly([[-34,26,33],[34,26,33],[28,0,54],[-28,0,54]],zone.id==='russia'?'#c5bd9f':'#d5c19d');
        if(zone.id==='uzbekistan')out+=poly([[-23,-18,0],[23,-18,0],[23,-18,24],[-23,-18,24]],'#668b90');
      }
      // Небольшие скамьи по краям площадок.
      out+=poly([[-26,37,5],[0,37,5],[0,42,5],[-26,42,5]],'#a38b67');
      return out;
    }
    render() {
      const dark=this.evening, scale=this.zoom;
      const land=[[-426,-126],[-356,-257],[-166,-326],[48,-328],[265,-248],[418,-84],[427,83],[304,263],[90,323],[-121,303],[-332,222],[-429,56]];
      const landPath=this.smooth(land,0,true),soil=this.smooth(land,-15,true), ground=dark?'#526247':'#cbd4b6';
      let html=`<defs><filter id="tree-light"><feComponentTransfer><feFuncR type="linear" slope="1.07"/><feFuncG type="linear" slope="1.06"/><feFuncB type="linear" slope="1.04"/></feComponentTransfer></filter><filter id="land-shadow" x="-30%" y="-50%" width="170%" height="220%"><feGaussianBlur stdDeviation="17"/></filter><clipPath id="land-clip"><path d="${landPath}"/></clipPath></defs>`;
      html+=`<path d="${this.smooth(land,-35,true)}" fill="${dark?'#091b12':'#859c72'}" opacity=".16" filter="url(#land-shadow)"/><path d="${soil}" fill="${dark?'#58614b':'#b0ba99'}" stroke="${dark?'#68745a':'#c5ccad'}" stroke-width="2"/><path d="${landPath}" fill="${ground}" stroke="${dark?'#71805f':'#dce2c8'}" stroke-width="2"/>`;
      html+='<g clip-path="url(#land-clip)">';
      for(let i=0;i<5;i++){const pts=land.map(([x,y])=>[x*(.96-i*.04)+12*i,y*(.96-i*.03)]);html+=`<path d="${this.smooth(pts,0,true)}" fill="none" stroke="${dark?'#738565':'#e5e9d4'}" opacity=".45" stroke-width="1"/>`;}
      const stream=Array.from({length:70},(_,i)=>{const y=-400+i*12;return [Math.sin(y*.012)*42+45,y];});
      html+=`<path d="${this.smooth(stream)}" fill="none" stroke="${dark?'#64786a':'#adc3b1'}" stroke-width="${39*scale}"/><path d="${this.smooth(stream)}" fill="none" stroke="${dark?'#729384':'#bfd8ce'}" stroke-width="${29*scale}"/><path d="${this.smooth(stream.map(([x,y])=>[x-5,y]))}" fill="none" stroke="${dark?'#8bac99':'#d8e8db'}" opacity=".65" stroke-width="${2*scale}"/>`;
      const ring=[zones[3],zones[1],zones[5],zones[2],zones[4],zones[3]].map(z=>z.position);
      const walks=[ring,[zones[1].position,zones[0].position,zones[4].position],[zones[0].position,zones[3].position],[zones[0].position,zones[2].position],[[-430,135],zones[3].position],[[415,-35],zones[2].position]];
      walks.forEach(path=>{html+=`<path d="${this.smooth(path)}" fill="none" stroke="${dark?'#a29c7b':'#e4deca'}" stroke-width="${19*scale}" stroke-linejoin="round"/><path d="${this.smooth(path)}" fill="none" stroke="${dark?'#b4a987':'#f3edda'}" stroke-width="${14*scale}" stroke-linejoin="round"/>`;});
      const route=this.route.length?this.route.map(id=>zones.find(z=>z.id===id)).filter(Boolean).map(z=>z.position):ring;
      if(route.length>1)html+=`<path class="route-path" d="${this.smooth(route)}" fill="none" stroke="${this.route.length?'#bc784d':'#b49a73'}" opacity="${this.route.length?1:.7}" stroke-width="${this.route.length?3:2}"/>`;
      html+='</g>';
      const drawables=[...this.trees.map(t=>({y:this.project(t.x,t.y)[1],type:'tree',data:t})),...zones.map(z=>({y:this.project(...z.position)[1],type:'building',data:z}))];
      drawables.sort((a,b)=>a.y-b.y).forEach(item=>{html+=item.type==='tree'?this.tree(item.data):this.building(item.data);});
      // Маркеры всегда поверх растительности; связь с данными по постоянному id.
      const rect=this.svg.getBoundingClientRect(),unit=1/Math.max(.25,Math.min(rect.width/1100,rect.height/820));
      zones.forEach(zone=>{
        if(this.visible && !this.visible.includes(zone.id))return;
        const active=zone.id===this.selected,[x,y]=this.project(...zone.position,78),[gx,gy]=this.project(...zone.position,3);
        const fill=dark?(active?'#bacba6':'#334a39'):(active?'#365d43':'#fffdf5'),text=dark?(active?'#25382b':'#e8edde'):(active?'#fff':'#3e5b3e');
        html+=`<g class="map-node" data-zone="${zone.id}" tabindex="0" role="button" aria-label="${zone.country}: ${zone.title}" aria-pressed="${active}"><circle cx="${x}" cy="${y}" r="${22*unit}" fill="transparent"/><line x1="${x}" y1="${y+12*unit}" x2="${gx}" y2="${gy}" stroke="${dark?'#c2cfab':'#879673'}" stroke-width="1"/><ellipse cx="${gx}" cy="${gy}" rx="6" ry="3" fill="${zone.color}"/><circle class="node-ring" cx="${x}" cy="${y}" r="${(active?17:15)*unit}" fill="none" stroke="${active?(dark?'#baca9d':'#597a4c'):'transparent'}" stroke-width="1"/><circle class="pin-face" cx="${x}" cy="${y}" r="${13*unit}" fill="${fill}" stroke="${active?fill:(dark?'#7b8b68':'#d0d7c3')}" stroke-width="1.2"/><text class="node-text" x="${x}" y="${y+4*unit}" text-anchor="middle" font-size="${11*unit}" fill="${text}">${zone.number}</text>`;
        if(active)html+=`<rect x="${x+20*unit}" y="${y-12*unit}" width="${(zone.country.length*6.4+19)*unit}" height="${24*unit}" rx="${5*unit}" fill="${dark?'#334a39':'#fffdf5'}"/><text class="node-text" x="${x+29*unit}" y="${y+4*unit}" font-size="${11*unit}" fill="${dark?'#e8edde':'#3e5b3e'}">${zone.country}</text>`;
        html+='</g>';
      });
      this.svg.innerHTML=html;
    }
  }
  window.ParkScene = ParkScene;
})();
