(() => {
 'use strict';
 const {sections,zones,points,routes}=window.PARK_DATA;
 const $=id=>document.getElementById(id);
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const icon=name=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${window.PARK_ICONS[name]||window.PARK_ICONS.pin}</svg>`;
 const pointById=id=>points.find(p=>p.id===id),sectionById=id=>sections.find(s=>s.id===id);
 const progress=section=>window.PARK_PASSPORT.progress(section,points,visited);
 let page='explore',selected=null,selectedRoute=null,sectionFilter='all',filter='all',search='',tour=null,toastTimer,storageAvailable=true;
 const stored=key=>{try{const x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?[...new Set(x.filter(v=>typeof v==='string'))]:[];}catch{return [];}};
 // Opening a card is not a visit. Legacy country-level clicks never unlock
 // the new per-object passport. Explicit point visits have a separate key.
 let visited=stored('friendship-visited-points-v2').filter(pointById);
 let saved=stored('friendship-saved-points-v2').filter(pointById);
 if(!saved.length)saved=[...new Set(stored('friendship-saved-v1').flatMap(id=>pointById(id)?[id]:sectionById(id)?.pointIds||[]))];
 const persist=()=>{try{localStorage.setItem('friendship-visited-points-v2',JSON.stringify(visited));localStorage.setItem('friendship-saved-points-v2',JSON.stringify(saved));}catch{storageAvailable=false;}};
 const scene=new window.ParkScene($('park-model'),id=>select(id));window.parkScene=scene;
 function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,4500);}
 function hash(){const target=`#${page}${selected&&['explore','routes'].includes(page)?'/'+encodeURIComponent(selected):''}`;if(location.hash!==target)history.pushState(null,'',target);}
 function renderPassport(){
  const completed=zones.filter(z=>progress(z).complete).length;
  $('passport-count').textContent=`${completed} / ${zones.length}`;
  $('passport-fragments').innerHTML=zones.map(z=>{const p=progress(z);return `<button class="fragment ${p.complete?'collected':''}" style="--zone-color:${z.color}" data-section="${z.id}" aria-label="${esc(z.country)}: посещено ${p.done} из ${p.total}${p.complete?', орнамент открыт':''}" title="${esc(z.country)}: ${p.done}/${p.total}"><svg viewBox="0 0 28 28" aria-hidden="true"><path class="fragment-shape" d="m14 2 12 12-12 12L2 14Z"/><path class="fragment-pattern" d="m14 8 6 6-6 6-6-6Z M2 14h6m12 0h6M14 2v6m0 12v6"/></svg><small>${p.done}/${p.total}</small></button>`;}).join('');
  $('passport-explanation').textContent=`Отмечено ${visited.filter(id=>pointById(id)?.collectible).length} из 18 мест. Ромб загорается после всех мест страны.`;
  scene.setVisited?.(visited);
 }
 function visiblePoints(){
  const term=search.replaceAll(',','.');
  return points.filter(p=>{
   const section=sectionById(p.sectionId);
   return (sectionFilter==='all'||p.sectionId===sectionFilter)&&(filter!=='unvisited'||!visited.includes(p.id))&&[p.number,p.title,p.description,section.label,section.title].join(' ').toLocaleLowerCase('ru').includes(term);
  });
 }
 function pointRow(p){return `<button class="object-item plan-place ${selected===p.id?'active':''}" data-point="${p.id}" style="--zone-color:${p.color}" aria-pressed="${selected===p.id}"><span class="place-number ${p.sectionId==='russia'?'light-ink':''}">${p.number}</span><span class="object-info"><b>${esc(p.title)}</b><small>${visited.includes(p.id)?'Посещено':esc(sectionById(p.sectionId).label)}</small></span>${visited.includes(p.id)?icon('check'):icon('plus')}</button>`;}
 function renderList(){
  const isRoutes=page==='routes',items=visiblePoints();
  $('sidebar-eyebrow').textContent=isRoutes?'ВЫБЕРИТЕ СВОЮ ПРОГУЛКУ':'ОБЪЕКТЫ ИЗ ЭКСПЛИКАЦИИ';
  $('sidebar-title').innerHTML=isRoutes?'Соберите свою<br>нить дружбы.':'Парк в деталях.';
  $('sidebar-description').textContent=isRoutes?'Выбирайте места и отмечайте посещения.':'20 мест · 7 разделов · два листа генплана.';
  $('filter-row').hidden=isRoutes;$('section-filter-label').hidden=isRoutes;
  $('list-title').textContent=isRoutes?'МАРШРУТЫ ПО ОБЪЕКТАМ':'ЭКСПЛИКАЦИЯ ГЕНПЛАНА';
  $('search').placeholder=isRoutes?'Найти маршрут':'Номер или название места';
  $('search').setAttribute('aria-label',isRoutes?'Поиск маршрута':'Поиск по экспликации');
  $('object-list').classList.toggle('route-list',isRoutes);
  if(isRoutes){
   const rr=routes.filter(r=>(r.title+' '+r.subtitle).toLocaleLowerCase('ru').includes(search));
   $('list-count').textContent=String(rr.length).padStart(2,'0');
   $('object-list').innerHTML=rr.map(r=>`<button class="object-item ${selectedRoute===r.id?'active':''}" data-route="${r.id}" aria-pressed="${selectedRoute===r.id}"><span class="route-icon">${icon('thread')}</span><span class="object-info"><b>${esc(r.title)}</b><small>${esc(r.subtitle)}</small></span>${icon('plus')}</button>`).join('')+`<button class="saved-route-toggle" data-route="saved">${icon('bookmark')}Моя прогулка<span>${saved.length}</span></button>`;
   scene.setVisible(null);
  }else{
   $('list-count').textContent=String(items.length).padStart(2,'0');
   $('object-list').innerHTML=sections.map(s=>{const pp=items.filter(p=>p.sectionId===s.id);if(!pp.length)return '';const done=s.pointIds.filter(id=>visited.includes(id)).length;return `<section class="list-section"><button class="section-heading" data-section="${s.id}" style="--zone-color:${s.color}" aria-label="Раздел ${s.number}: ${esc(s.label)}, ${esc(s.title)}"><span class="section-color"></span><span><b>${s.number} · ${esc(s.label)}</b><small>${s.country?esc(s.title):'0.1 и 0.2'}</small></span><span class="section-progress">${done}/${s.pointIds.length}</span></button>${pp.map(pointRow).join('')}</section>`;}).join('')||'<p class="empty-search">Места не найдены.<br>Попробуйте номер, например 3.2.</p>';
   scene.setVisible(search||sectionFilter!=='all'||filter!=='all'?[...new Set([...items.map(p=>p.id),...(pointById(selected)?[selected]:[])])]:null);
  }
  renderLegend();
 }
 function renderLegend(){
  $('map-legend').innerHTML=sections.map(s=>`<button class="legend-chip ${sectionFilter===s.id?'active':''}" data-filter-section="${s.id}" style="--zone-color:${s.color}" aria-pressed="${sectionFilter===s.id}" aria-label="Показать раздел ${s.number}: ${esc(s.label)}"><i></i>${s.number} ${esc(s.label)}</button>`).join('');
 }
 const detailTop=()=>`<div class="detail-top"><span class="project-tag">${icon('map')}Экспликация генплана</span><button class="icon-button" data-close-detail aria-label="Закрыть карточку">${icon('close')}</button></div>`;
 const storyFor=id=>window.PARK_STORIES?.[id];
 const chosenVisuals=new Map();
 const visualFor=(s,index=0)=>s.images?.[index]||{image:s.image,alt:s.alt};
 function objectVisual(p){const s=storyFor(p.id);if(!s)return '';const index=chosenVisuals.get(p.id)||0,v=visualFor(s,index);return `<figure class="object-visual"><button data-open-visual="${p.id}" data-image-index="${index}" aria-label="Увеличить визуализацию: ${esc(p.title)}"><img src="${v.image}" width="${s.width}" height="${s.height}" alt="${esc(v.alt)}" loading="lazy" decoding="async"><span>${icon('maximize')}Рассмотреть</span></button>${s.images?`<div class="visual-choices" role="group" aria-label="Виды площади">${s.images.map((item,i)=>`<button data-choose-visual="${p.id}" data-image-index="${i}" aria-pressed="${i===index}">${esc(item.label)}</button>`).join('')}</div>`:''}<figcaption>Визуализация проекта · конкурсный альбом, лист ${s.albumPage}</figcaption></figure>`;}
 function objectStory(p){const s=storyFor(p.id);return s?`<div class="object-story"><h3>${esc(s.heading)}</h3><p>${esc(s.concept)}</p><h3>Материалы и детали</h3><p>${esc(s.materials)}</p></div>`:'';}
 function countryProgress(s){
  if(!s.country)return '';
  const p=progress(s);
  return `<div class="country-progress" style="--zone-color:${s.color}"><div><b>${p.complete?'Орнамент открыт':`Орнамент: ${p.done} из ${p.total}`}</b><span>${esc(s.country)}</span></div><progress max="${p.total}" value="${p.done}" aria-label="Посещения: ${esc(s.country)}"></progress><p>${p.complete?'Все места страны отмечены посещёнными.':'Посетите и отметьте все места страны, чтобы зажечь её ромб.'}</p></div>`;
 }
 function renderWelcome(){
  $('detail-panel').innerHTML=detailTop()+`<div class="detail-kicker">ОРНАМЕНТ ДРУЖБЫ</div><h2>Каждое место —<br>часть орнамента.</h2><p class="detail-description">На карте отмечены 20 объектов из двух листов генплана. Номер и цвет совпадают с экспликацией.</p><div class="welcome-features"><div>${icon('pin')}Нажмите на кружок с номером</div><div>${icon('check')}Отметьте посещённое место</div><div>${icon('sparkles')}Откройте все места страны и зажгите её ромб</div></div><p class="detail-footnote">00 — входы. 01–06 — шесть тематических разделов. Названия и назначение мест взяты из генплана.</p><button class="primary-button" data-start-tour>${icon('play')}Все места стран</button>`;
 }
 function renderDetail(){
  const p=pointById(selected),s=p?sectionById(p.sectionId):sectionById(selected);
  if(!s){renderWelcome();return;}
  if(!p){
   $('detail-panel').innerHTML=detailTop()+`<div class="detail-kicker"><span class="section-color" style="--zone-color:${s.color}"></span>РАЗДЕЛ ${s.number}</div><h2>${esc(s.label)}</h2><p class="detail-description">${esc(s.title)}</p>${countryProgress(s)}<div class="detail-places">${s.pointIds.map(id=>{const item=pointById(id);return `<button class="detail-place-link" data-point="${id}"><span class="place-number ${s.id==='russia'?'light-ink':''}" style="--zone-color:${s.color}">${id}</span><span>${esc(item.title)}</span>${visited.includes(id)?icon('check'):icon('plus')}</button>`;}).join('')}</div>`;
   return;
  }
  const done=visited.includes(p.id),isSaved=saved.includes(p.id);
  $('detail-panel').innerHTML=detailTop()+objectVisual(p)+`<div class="detail-kicker"><span class="place-number ${s.id==='russia'?'light-ink':''}" style="--zone-color:${s.color}">${p.number}</span><button data-section="${s.id}" class="inline-section">${s.number} · ${esc(s.label)}</button></div><h2>${esc(p.title)}</h2><p class="detail-description">${esc(p.description)}</p><p class="source-sheet">Генплан ${p.sheet} · объект ${p.number}</p><button class="primary-button visit-button-main ${done?'is-visited':''}" data-visit="${p.id}" aria-pressed="${done}">${icon(done?'check':'pin')}${done?'Посещено · снять отметку':'Отметить посещение'}</button>`+objectStory(p)+`${countryProgress(s)}<div class="detail-actions"><button class="secondary-button" data-save="${p.id}">${icon(isSaved?'check':'bookmark')}${isSaved?'В моей прогулке':'Сохранить место'}</button><button class="secondary-button" data-share="${p.id}" aria-label="Поделиться местом ${p.number}">${icon('share')}</button></div><button class="detail-link" data-section="${s.id}">Все места раздела ${s.number}</button><p class="detail-footnote">Посещения сохраняются в этом браузере${storageAvailable?'.':' только на время сессии.'} Открытие карточки не отмечает посещение.</p>`;
 }
 function select(id,updateHash=true){
  const p=pointById(id),s=sectionById(id);if(!p&&!s)return;
  if(!['explore','routes'].includes(page))navigate('explore',false);
  if(s){sectionFilter=s.id;$('section-filter').value=s.id;}
  if(p&&sectionFilter!=='all'&&sectionFilter!==p.sectionId){sectionFilter='all';$('section-filter').value='all';}
  selected=id;scene.setSelection(id);renderList();renderDetail();$('detail-panel').scrollTop=0;$('detail-panel').classList.add('is-open');
  $('selection-announcement').textContent=p?`${p.number}. ${p.title}. ${p.description}`:`Раздел ${s.number}. ${s.label}. ${s.title}.`;
  if(tour){const i=tour.ids.indexOf(id);if(i>=0){tour.index=i;renderTour();}else endTour();}
  if(updateHash)hash();
 }
 function toggleVisit(id){
  const p=pointById(id);if(!p)return;const s=sectionById(p.sectionId),was=progress(s).complete,exists=visited.includes(id);
  visited=exists?visited.filter(v=>v!==id):[...visited,id];persist();renderPassport();renderList();renderDetail();
  if(!was&&progress(s).complete)toast(`Орнамент ${s.country} открыт: посещены все ${s.pointIds.length} места.`);
  else toast(exists?'Отметка посещения снята.':`Место ${p.number} отмечено посещённым.`);
 }
 function selectRoute(id,updateHash=true){
  const r=id==='saved'?{id,title:'Моя прогулка',subtitle:'Сохранённые места',zones:saved,description:'Места, которые вы сохранили. Порядок соответствует добавлению.',label:'Ваша подборка'}:routes.find(r=>r.id===id);if(!r)return;
  selectedRoute=id;selected=null;scene.setSelection(null);scene.setRoute(r.zones);renderList();
  $('detail-panel').innerHTML=detailTop()+`<div class="detail-kicker">${esc(r.label)}</div><h2>${esc(r.title)}</h2><p class="detail-description">${esc(r.description)}</p><p class="route-count">Мест: ${r.zones.length}</p>${r.zones.map(pid=>{const p=pointById(pid);return `<button class="detail-place-link" data-point="${pid}"><span class="place-number ${p.sectionId==='russia'?'light-ink':''}" style="--zone-color:${p.color}">${p.number}</span><span>${esc(p.title)}</span>${visited.includes(pid)?icon('check'):icon('plus')}</button>`;}).join('')||'<p>Пока нет сохранённых мест.</p>'}<div class="detail-actions"><button class="primary-button" data-start-route="${r.id}" ${r.zones.length?'':'disabled'}>${icon('play')}Открыть по порядку</button></div><p class="detail-footnote">Подборка остановок по генплану. Время и длина прогулки не рассчитываются; на модели показаны проектные дорожки.</p>`;
  $('detail-panel').classList.add('is-open');if(updateHash)hash();
 }
 function navigate(next,updateHash=true){
  page=['explore','routes','spaces','nature','about','visitor'].includes(next)?next:'explore';
  selected=null;selectedRoute=null;search='';$('search').value='';scene.setSelection(null);scene.setRoute([]);scene.setVisible(null);endTour();
  $('workspace').hidden=!['explore','routes'].includes(page);$('content-view').hidden=!$('workspace').hidden;
  document.querySelectorAll('.navigation [data-page]').forEach(b=>{b.classList.toggle('active',b.dataset.page===page);if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  document.querySelector('.navigation').classList.remove('open');$('menu-button').setAttribute('aria-expanded','false');$('detail-panel').classList.remove('is-open');
  if(page==='explore'||page==='routes'){renderList();renderWelcome();if(page==='routes')selectRoute('friendship',false);}else renderContent();
  document.title=`${{explore:'Карта парка',routes:'Прогулки',spaces:'Экспликация',nature:'Ландшафт',about:'О проекте',visitor:'Входы в парк'}[page]} — Орнамент дружбы`;
  if(updateHash)hash();
 }
 const heading=(k,t,p)=>`<div class="page-heading"><div><span class="eyebrow">${esc(k)}</span><h1>${esc(t)}</h1><p>${esc(p)}</p></div></div>`;
 function renderContent(){
  const root=$('content-view');
  if(page==='spaces')root.innerHTML=heading('ЭКСПЛИКАЦИЯ ГЕНПЛАНА','20 мест. Семь разделов.','Входы и тематические объекты из двух листов генплана. Цвет и номер связывают список с картой.')+`<div class="explication-grid">${sections.map(s=>`<article class="explication-section" style="--zone-color:${s.color}"><button class="explication-title" data-section="${s.id}"><span class="section-color"></span><span><b>${s.number} · ${esc(s.label)}</b><small>${esc(s.title)}</small></span>${icon('map')}</button>${s.pointIds.map(id=>{const p=pointById(id);return `<button class="explication-place" data-point="${id}"><span class="place-number ${s.id==='russia'?'light-ink':''}">${id}</span><span><b>${esc(p.title)}</b><small>${esc(p.description)}</small></span>${visited.includes(id)?icon('check'):''}</button>`;}).join('')}</article>`).join('')}</div>`;
  if(page==='nature'){
   const pp=['2.1','2.2','3.4','5.1','5.3','6.1','6.2'].map(pointById);
   root.innerHTML=heading('ЛАНДШАФТНЫЕ МЕСТА','Поляны, вода и камень.','Зелёные пространства и места тихого отдыха, перечисленные в экспликации.')+`<div class="explication-grid">${pp.map(p=>`<article class="visitor-card"><span class="place-number ${p.sectionId==='russia'?'light-ink':''}" style="--zone-color:${p.color}">${p.number}</span><h2>${esc(p.title)}</h2><p>${esc(p.description)}</p><button class="secondary-button" data-point="${p.id}">Найти на карте</button></article>`).join('')}</div>`;
  }
  if(page==='about')root.innerHTML=heading('ПАРК УРУЧЬЕ · ПРОЕКТ РЕКОНСТРУКЦИИ','Орнамент дружбы.','Шесть стран, восемнадцать тематических мест и два входа в одной системе генплана.')+`<div class="about-text"><h2>Цвет связывает место и страну.</h2><p>Раздел 00 объединяет входы 0.1 и 0.2. Разделы 01–06 соответствуют Беларуси, России, Китаю, Узбекистану, Казахстану и Армении. Номера отдельных объектов повторяют обозначения на листах.</p><h2>Соберите свой орнамент.</h2><p>Отмечайте посещения в карточках. Когда отмечены все объекты страны, её ромб в орнаменте загорается цветом этой страны. Для Беларуси нужны 3 места, России — 2, Китая — 4, Узбекистана — 3, Казахстана — 3, Армении — 3.</p><p>Прогресс хранится в вашем браузере. Входы не входят в шесть ромбов. Карточка сама по себе не считается посещением.</p><button class="primary-button" data-page="explore">Открыть карту</button><p class="section-note">Названия и назначение объектов взяты из экспликаций «Генплан 1» и «Генплан 2». 3D-модель показывает проект реконструкции.</p></div>`;
  if(page==='visitor')root.innerHTML=heading('ВХОДЫ В ПАРК','Начало вашей прогулки.','Два входных пространства раздела 00 из экспликации генплана.')+`<div class="visitor-grid">${points.filter(p=>p.sectionId==='entrances').map(p=>`<article class="visitor-card"><span class="place-number" style="--zone-color:${p.color}">${p.number}</span><h2>${esc(p.title)}</h2><p>${esc(p.description)}</p><button class="secondary-button" data-point="${p.id}">Показать вход</button></article>`).join('')}<article class="visitor-card"><h2>Ваша прогулка</h2><p>Сохраняйте места и отмечайте посещения. Сохранённые места и прогресс доступны в этом браузере.</p><button class="secondary-button" data-show-saved>Мои места (${saved.length})</button></article><article class="visitor-card"><h2>О проекте</h2><p>На карте показаны проектные решения. Режим работы и доступность маршрутов здесь не задаются.</p><button class="secondary-button" data-open-help>Как пользоваться картой</button></article></div>`;
 }
 function renderTour(){const bar=$('tour-bar');if(!tour){bar.hidden=true;return;}const p=pointById(tour.ids[tour.index]);bar.hidden=false;bar.innerHTML=`<button class="icon-button" data-tour-back ${tour.index===0?'disabled':''} aria-label="Предыдущее место">${icon('back')}</button><span>${p.number} · ${esc(p.title)}<small>Место ${tour.index+1} из ${tour.ids.length}</small></span><button class="primary-button" data-tour-next>${tour.index===tour.ids.length-1?'Завершить':'Дальше'}</button><button class="icon-button" data-end-tour aria-label="Завершить просмотр">${icon('close')}</button>`;}
 function startTour(id='friendship'){const ids=id==='saved'?[...saved]:[...(routes.find(r=>r.id===id)||routes[0]).zones];if(!ids.length)return;if(page!=='routes')navigate('routes',false);selectedRoute=id;tour={ids,index:0};scene.setRoute(ids);select(ids[0]);renderTour();if(matchMedia('(max-width:600px)').matches)$('workspace').scrollIntoView({behavior:'smooth'});}
 function endTour(){tour=null;$('tour-bar').hidden=true;}
 document.addEventListener('click',async e=>{
  const b=e.target.closest('button,a.brand');if(!b)return;
  if(b.matches('a.brand')){e.preventDefault();navigate('explore');}
  if(b.dataset.page)navigate(b.dataset.page);
  if(b.dataset.point)select(b.dataset.point);
  if(b.dataset.section)select(b.dataset.section);
  if(b.dataset.filterSection){sectionFilter=sectionFilter===b.dataset.filterSection?'all':b.dataset.filterSection;$('section-filter').value=sectionFilter;renderList();if(sectionFilter!=='all')scene.focusSection?.(sectionFilter);else scene.reset();}
  if(b.dataset.route)selectRoute(b.dataset.route);
  if(b.dataset.filter){filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(q=>{q.classList.toggle('active',q===b);q.setAttribute('aria-pressed',String(q===b));});renderList();}
  if(b.dataset.visit)toggleVisit(b.dataset.visit);
  if(b.dataset.save){const id=b.dataset.save;saved=saved.includes(id)?saved.filter(v=>v!==id):[...saved,id];persist();renderDetail();toast(saved.includes(id)?'Место сохранено.':'Место убрано из прогулки.');}
  if(b.dataset.share){const url=new URL(location.href);url.hash='explore/'+b.dataset.share;try{await navigator.clipboard.writeText(url.href);toast('Ссылка на место скопирована.');}catch{toast('Ссылка на место: '+url.href);}}
  if(b.hasAttribute('data-close-detail')){$('detail-panel').classList.remove('is-open');selected=null;scene.setSelection(null);renderList();renderWelcome();hash();}
  if(b.hasAttribute('data-start-tour'))startTour();
  if(b.dataset.startRoute)startTour(b.dataset.startRoute);
  if(b.hasAttribute('data-tour-next')&&tour){if(tour.index===tour.ids.length-1){endTour();toast('Просмотр завершён. Посещения отмечаются отдельно в карточках.');}else{tour.index++;select(tour.ids[tour.index]);}}
  if(b.hasAttribute('data-tour-back')&&tour&&tour.index>0){tour.index--;select(tour.ids[tour.index]);}
  if(b.hasAttribute('data-end-tour'))endTour();
  if(b.hasAttribute('data-show-saved')){navigate('routes');selectRoute('saved');}
  if(b.hasAttribute('data-open-help'))$('help-dialog').showModal();
  if(b.dataset.chooseVisual){const id=b.dataset.chooseVisual;chosenVisuals.set(id,Number(b.dataset.imageIndex)||0);const figure=b.closest('.object-visual'),s=storyFor(id),v=visualFor(s,chosenVisuals.get(id));figure.querySelector('img').src=v.image;figure.querySelector('img').alt=v.alt;figure.querySelector('[data-open-visual]').dataset.imageIndex=b.dataset.imageIndex;figure.querySelectorAll('[data-choose-visual]').forEach(q=>q.setAttribute('aria-pressed',String(q===b)));}
  if(b.dataset.openVisual){const s=storyFor(b.dataset.openVisual),p=pointById(b.dataset.openVisual);if(s&&p){const v=visualFor(s,Number(b.dataset.imageIndex)||0),img=$('visual-dialog').querySelector('img');img.src=v.image;img.alt=v.alt;$('visual-title').textContent=`${p.number} · ${p.title}${v.label?' · '+v.label:''}`;$('visual-dialog').showModal();}}
  if(b.hasAttribute('data-close-visual'))$('visual-dialog').close();
  if(b.hasAttribute('data-close-dialog'))$('help-dialog').close();
 });
 $('search').addEventListener('input',e=>{search=e.target.value.trim().toLocaleLowerCase('ru');renderList();});
 $('section-filter').addEventListener('change',e=>{sectionFilter=e.target.value;renderList();if(sectionFilter!=='all')scene.focusSection?.(sectionFilter);else scene.reset();});
 $('theme-button').addEventListener('click',()=>{const evening=document.body.classList.toggle('evening');scene.setEvening(evening);$('theme-button').setAttribute('aria-pressed',String(evening));$('theme-button').setAttribute('aria-label',evening?'Включить дневной режим':'Включить вечерний режим');$('theme-button').innerHTML=icon(evening?'moon':'sun');});
 function setView(plan){scene.setView(plan);$('view-volume').classList.toggle('active',!plan);$('view-plan').classList.toggle('active',plan);$('view-volume').setAttribute('aria-pressed',String(!plan));$('view-plan').setAttribute('aria-pressed',String(plan));$('rotate-view').disabled=plan;}
 $('view-volume').addEventListener('click',()=>setView(false));$('view-plan').addEventListener('click',()=>setView(true));
 $('zoom-in').addEventListener('click',()=>scene.setZoom(scene.zoom*1.3));$('zoom-out').addEventListener('click',()=>scene.setZoom(scene.zoom/1.3));$('reset-view').addEventListener('click',()=>scene.reset());$('rotate-view').addEventListener('click',()=>scene.rotate());
 $('help-button').addEventListener('click',()=>$('help-dialog').showModal());$('tour-button').addEventListener('click',()=>startTour());
 $('menu-button').addEventListener('click',()=>{const open=document.querySelector('.navigation').classList.toggle('open');$('menu-button').setAttribute('aria-expanded',String(open));});
 document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!$('workspace').hidden&&!$('help-dialog').open){e.preventDefault();$('search').focus();}if(e.key==='Escape'){$('detail-panel').classList.remove('is-open');document.querySelector('.navigation').classList.remove('open');$('menu-button').setAttribute('aria-expanded','false');}});
 function readHash(){const [next,id]=location.hash.slice(1).split('/');navigate(next||'explore',false);if(id)select(decodeURIComponent(id),false);}
 window.addEventListener('popstate',readHash);window.addEventListener('hashchange',readHash);
 window.addEventListener('storage',e=>{if(e.key==='friendship-visited-points-v2'){visited=stored(e.key).filter(pointById);renderPassport();renderList();renderDetail();}});
 document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});
 $('section-filter').innerHTML='<option value="all">Все разделы</option>'+sections.map(s=>`<option value="${s.id}">${s.number} · ${esc(s.label)}</option>`).join('');
 renderPassport();readHash();
})();
