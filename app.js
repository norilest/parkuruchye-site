(() => {
  'use strict';
  const { zones, routes, seasons } = window.PARK_DATA;
  const $ = id => document.getElementById(id);
  const icons = {
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    moon:'<path d="M20 14A8 8 0 0 1 10 4 8.5 8.5 0 1 0 20 14Z"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    cube:'<path d="m12 3 9 5v9l-9 5-9-5V8Z M3 8l9 5 9-5m-9 5v9m-4.5-17 9 5"/>',
    map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Z M9 3v16m6-14v16"/>',
    leaf:'<path d="M20 3C10 2 2 8 5 16s17 5 15-13Z M6 18 16 8m-6 6 1-5m-1 5 5-1"/>',
    sparkles:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z M20 2v4m-2-2h4"/>',
    layers:'<path d="m12 3 10 6-10 6L2 9Z M2 13l10 6 10-6 M2 17l10 6 10-6"/>',
    plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
    maximize:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
    rotate:'<path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9 8a3 3 0 0 1 6 1c0 2-3 2-3 5m0 3v.1"/>',
    play:'<path d="m8 4 12 8-12 8Z"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    chevron:'<path d="m9 6 6 6-6 6"/>', back:'<path d="m15 6-6 6 6 6"/>',
    bookmark:'<path d="M6 3h12v18l-6-4-6 4Z"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/>',
    thread:'<path d="M4 20c0-7 16-2 16-9S4 14 4 7s16-5 16-5"/>',
    pointer:'<path d="m5 3 3 17 4-6 7-2Z"/>',
    pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
    heart:'<path d="M12 20S2 14 2 8a5 5 0 0 1 10-1A5 5 0 0 1 22 8c0 6-10 12-10 12Z"/>',
    accessibility:'<circle cx="12" cy="4" r="2"/><path d="m4 8 8 2 8-2m-8 2v5m0 0-5 7m5-7 5 7"/>',
    image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m3 18 6-6 4 4 3-3 5 5"/>'
  };
  const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.sparkles}</svg>`;
  const hydrateIcons = (root = document) => root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
  let page = 'explore', selected = null, selectedRoute = null, filter = 'all', search = '', tab = 'object', season = 'summer', tour = null, toastTimer;
  let storageAvailable = true;
  const readStored = key => { try { const a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?[...new Set(a)].filter(id=>zones.some(z=>z.id===id)):[]; } catch { return []; } };
  let saved = readStored('friendship-saved-v1'), visited = readStored('friendship-visited-v1');
  const persist = () => { try { localStorage.setItem('friendship-saved-v1',JSON.stringify(saved));localStorage.setItem('friendship-visited-v1',JSON.stringify(visited)); } catch { storageAvailable=false; } };
  const scene = new window.ParkScene($('park-model'), id => selectZone(id));
  window.parkScene = scene;
  const zoneById = id => zones.find(z=>z.id===id);
  function toast(message) { clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,4200); }
  function setHash() { const target = `#${page}${selected && (page==='explore'||page==='routes')?'/'+selected:''}`;if(location.hash!==target)history.pushState(null,'',target); }
  function renderPassport() {
    $('passport-count').textContent=`${visited.length} / 6`;
    $('passport-fragments').innerHTML=zones.map((z,i)=>`<button class="fragment ${visited.includes(z.id)?'collected':''}" data-select="${z.id}" aria-label="${z.country}: ${visited.includes(z.id)?'пространство открыто':'открыть пространство'}" title="${z.country}"><svg viewBox="0 0 28 28" aria-hidden="true"><path d="m14 2 12 12-12 12L2 14Z M14 8l6 6-6 6-6-6Z"/>${visited.includes(z.id)?'<path d="M2 14h6m12 0h6M14 2v6m0 12v6"/>':''}</svg></button>`).join('');
  }
  function renderList() {
    const isRoutes=page==='routes';
    $('sidebar-eyebrow').textContent=isRoutes?'КАЖДОМУ — СВОЯ ПРОГУЛКА':'ВАША ПРОГУЛКА НАЧИНАЕТСЯ ЗДЕСЬ';
    $('sidebar-title').innerHTML=isRoutes?'Следуйте <br>своему ритму.':'Парк, который <br>объединяет.';
    $('sidebar-description').innerHTML=isRoutes?'Выберите готовый маршрут <br>или соберите собственный.':'Шесть культур. Одна история. <br>Выберите, с чего начать.';
    $('filter-row').hidden=isRoutes;
    $('list-title').textContent=isRoutes?'МАРШРУТЫ ПО ПАРКУ':filter==='architecture'?'ОБЪЕКТЫ АРХИТЕКТУРЫ':'ШЕСТЬ ПРОСТРАНСТВ';
    $('search').placeholder=isRoutes?'Найти маршрут':'Найти место в парке';
    $('search').setAttribute('aria-label',isRoutes?'Поиск маршрута':'Поиск по объектам парка');
    const matches=z=>[z.country,z.title,z.object].some(s=>s.toLocaleLowerCase('ru').includes(search));
    const items=isRoutes?routes.filter(r=>(r.title+' '+r.subtitle).toLocaleLowerCase('ru').includes(search)):zones.filter(matches);
    $('list-count').textContent=String(items.length).padStart(2,'0');
    $('object-list').classList.toggle('route-list',isRoutes);
    $('object-list').innerHTML=items.map(z=>isRoutes?`<button class="object-item ${selectedRoute===z.id?'active':''}" data-route="${z.id}" aria-pressed="${selectedRoute===z.id}"><span class="route-icon">${icon(z.icon)}</span><span class="object-info"><b>${z.title}</b><small>${z.subtitle}</small></span>${icon('chevron')}</button>`:`<button class="object-item ${selected===z.id?'active':''}" style="--zone-color:${z.color}" data-select="${z.id}" aria-pressed="${selected===z.id}"><span class="object-number">${z.number}</span><span class="object-info"><b>${filter==='architecture'?z.object:z.country}</b><small>${filter==='architecture'?z.country:z.title}</small></span>${icon('chevron')}</button>`).join('') || '<p class="empty-search">Ничего не найдено.<br>Попробуйте другое название.</p>';
    if(isRoutes)$('object-list').insertAdjacentHTML('beforeend',`<button class="saved-route-toggle" data-route="saved">${icon('bookmark')}Моя прогулка<span style="margin-left:auto">${saved.length}</span></button>`);
    scene.setVisible(!isRoutes && search ? items.map(z=>z.id) : null);
  }
  function detailHead(image, alt) { return `<div class="detail-top"><span class="project-tag">${icon('layers')}Проектное решение</span><button class="icon-button" data-close-detail aria-label="Закрыть карточку">${icon('close')}</button></div><div class="detail-image-wrap"><img class="detail-image" src="${image}" alt="${alt}" width="800" height="650"><span class="image-label">КОНЦЕПТУАЛЬНАЯ ВИЗУАЛИЗАЦИЯ</span></div>`; }
  function renderWelcome() {
    $('detail-panel').innerHTML=detailHead(zones[0].image,`Концептуальная визуализация: ${zones[0].object}`)+`<div class="detail-kicker">ВАШ ПАРК. ВАША ИСТОРИЯ.</div><h2>Шесть культур.<br>Одна прогулка.</h2><p class="detail-description">Познакомьтесь с парком, где архитектура, природа и традиции сплетаются в общий орнамент.</p><div class="welcome-line"></div><div class="welcome-features"><div>${icon('pointer')}Выбирайте места на макете</div><div>${icon('thread')}Находите свой маршрут</div><div>${icon('sparkles')}Собирайте орнамент дружбы</div></div><div class="welcome-actions"><button class="primary-button" data-start-tour>${icon('play')}Начать знакомство</button></div><p class="detail-footnote">Вы исследуете проект реконструкции. Изображения показывают предлагаемый облик пространств.</p>`;
  }
  function renderDetail() {
    const z=zoneById(selected);if(!z){renderWelcome();return;}
    const isSaved=saved.includes(z.id);
    $('detail-panel').innerHTML=detailHead(z.image,`Концептуальная визуализация: ${z.object}`)+`<div class="detail-kicker" style="--zone-color:${z.color}"><span class="country-dot"></span>${z.country}<span>·</span>${z.number} / 06</div><h2>${z.title}</h2><p class="detail-description">${z.description}</p><div class="detail-tabs" role="tablist" aria-label="Подробнее о пространстве"><button id="tab-object" role="tab" aria-selected="${tab==='object'}" aria-controls="detail-tabpanel" class="${tab==='object'?'active':''}" data-tab="object">Главный объект</button><button id="tab-idea" role="tab" aria-selected="${tab==='idea'}" aria-controls="detail-tabpanel" class="${tab==='idea'?'active':''}" data-tab="idea">Идея места</button></div><div class="detail-body" id="detail-tabpanel" role="tabpanel" aria-labelledby="tab-${tab}"><h3>${tab==='object'?z.object:z.tag}</h3><p>${tab==='object'?z.objectDescription:z.detail}</p></div><div class="detail-meta">${icon(tab==='object'?'cube':'leaf')}<span>${tab==='object'?z.material:z.plants}</span></div><div class="detail-actions"><button class="primary-button ${isSaved?'saved':''}" data-save="${z.id}">${icon(isSaved?'check':'plus')}${isSaved?'В моей прогулке':'Добавить в прогулку'}</button><button class="secondary-button" data-share="${z.id}" aria-label="Поделиться пространством ${z.title}">${icon('share')}</button></div><button class="detail-link" data-page="routes">${icon('thread')}Посмотреть маршруты</button><p class="detail-footnote">Образ и материалы показаны на стадии концепции. Точные параметры уточняются в проекте.</p>`;
  }
  function selectZone(id, updateHash=true) {
    if(!zoneById(id))return;
    if(!['explore','routes'].includes(page))navigate('explore',false);
    selected=id;tab='object';scene.setSelection(id);
    $('selection-announcement').textContent=`Открыто пространство: ${zoneById(id).country}, ${zoneById(id).title}.`;
    if(!visited.includes(id)){visited.push(id);persist();renderPassport();}
    renderList();renderDetail();$('detail-panel').classList.add('is-open');
    if(tour){const index=tour.ids.indexOf(id);if(index>=0){tour.index=index;renderTour();}else endTour();}
    if(updateHash)setHash();
  }
  function selectRoute(id,updateHash=true) {
    const route=id==='saved'?{id:'saved',title:'Моя прогулка',subtitle:'Ваши избранные пространства',zones:saved,description:'Места, которые вы сохранили. Порядок остановок соответствует порядку добавления.',label:'Собрано вами'}:routes.find(r=>r.id===id);
    if(!route)return;
    selectedRoute=id;selected=null;scene.setSelection(null);scene.setRoute(route.zones);renderList();
    const first=zoneById(route.zones[0]);
    $('detail-panel').innerHTML=detailHead(first?first.image:zones[0].image,'Концептуальная визуализация пространства на маршруте')+`<div class="detail-kicker">${route.label}</div><h2>${route.title}</h2><p class="detail-description">${route.description}</p><div class="detail-tabs"><span class="project-tag" style="padding-bottom:12px">${route.zones.length} ${route.zones.length===1?'остановка':route.zones.length<5?'остановки':'остановок'}</span></div>${route.zones.length?route.zones.map((zoneId,i)=>{const z=zoneById(zoneId);return `<button class="route-stop" data-select="${z.id}"><span>${i+1}</span><span>${z.country}<small>${z.title}</small></span></button>`;}).join(''):'<p class="route-empty">Откройте любое пространство и нажмите «Добавить в прогулку». Здесь появится ваш маршрут.</p>'}<div class="detail-actions"><button class="primary-button" ${route.zones.length?'':'disabled'} data-start-route="${id}">${icon('play')}Пройти по остановкам</button></div>${id==='saved'&&saved.length?'<button class="detail-link" data-clear-saved>Очистить мою прогулку</button>':''}<p class="detail-footnote">Маршрут демонстрационный. Расстояния, время и доступность будут уточнены после привязки к генплану.</p>`;
    $('detail-panel').classList.add('is-open');if(updateHash)setHash();
  }
  function navigate(next,updateHash=true) {
    if(!['explore','routes','spaces','nature','about','visitor'].includes(next))next='explore';
    page=next;selected=null;selectedRoute=null;search='';$('search').value='';scene.setSelection(null);scene.setRoute([]);scene.setVisible(null);endTour(false);
    $('workspace').hidden=!['explore','routes'].includes(page);$('content-view').hidden=!$('workspace').hidden;
    document.querySelectorAll('.navigation [data-page]').forEach(button=>{const active=button.dataset.page===page;button.classList.toggle('active',active);if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
    document.querySelector('.navigation').classList.remove('open');$('menu-button').setAttribute('aria-expanded','false');
    $('detail-panel').classList.remove('is-open');
    if(page==='explore'||page==='routes'){renderList();renderWelcome();if(page==='routes')selectRoute('friendship',false);}
    else renderContent();
    if(updateHash)setHash();
    document.title=`${{explore:'Исследовать парк',routes:'Маршруты',spaces:'Шесть пространств',nature:'Природа',about:'О проекте',visitor:'Посетителю'}[page]} — Нить дружбы`;
  }
  const heading=(eyebrow,title,description,side='')=>`<div class="page-heading"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${description}</p></div>${side?`<span class="eyebrow">${side}</span>`:''}</div>`;
  function renderContent() {
    const root=$('content-view');
    if(page==='spaces')root.innerHTML=heading('ОРНАМЕНТ ДРУЖБЫ','Шесть пространств. Один парк.','У каждого места — свой характер, материал и история. Выберите пространство, чтобы найти его на макете.','ПРОЕКТНЫЕ ПРЕДЛОЖЕНИЯ')+`<div class="space-grid">${zones.map(z=>`<button class="space-card" data-select="${z.id}" style="--zone-color:${z.color}"><img src="${z.image}" alt="${z.object}: концептуальная визуализация" loading="lazy" width="800" height="500"><div class="space-card-body"><span class="eyebrow">${z.country}</span><h2>${z.title}</h2><p>${z.tag}</p><div class="space-card-foot"><span>Исследовать пространство</span>${icon('plus')}</div></div></button>`).join('')}</div><p class="section-note">Изображения взяты из материалов концепции проекта. Они передают предлагаемый характер пространств и не являются фотографиями реализованных объектов.</p>`;
    if(page==='nature'){
      const s=seasons[season];
      root.innerHTML=heading('ПРИРОДА РЯДОМ','У парка четыре настроения.','Меняются краски, свет и фактуры. Узнайте, как может раскрываться ландшафт в течение года.')+`<div class="seasons" aria-label="Время года">${Object.entries(seasons).map(([id,item])=>`<button class="season-button ${season===id?'active':''}" data-season="${id}" aria-pressed="${season===id}">${item.title}</button>`).join('')}</div><div class="nature-feature"><img src="${zones[season==='winter'?5:season==='spring'?2:1].image}" alt="Концептуальное изображение пространства; не сезонная съёмка" width="800" height="650"><div class="nature-copy" aria-live="polite"><span class="eyebrow">${s.title} В ПАРКЕ</span><h2>${s.caption}</h2><p>${s.text}</p><div class="tag-list">${s.tags.map(tag=>`<span>${tag}</span>`).join('')}</div></div></div><p class="section-note">Это предварительные сезонные сценарии. Изображение иллюстрирует пространство, а не выбранный сезон. Точный ассортимент, фотографии растений и календарь цветения добавим после утверждения посадок.</p><div class="nature-zones">${zones.map(z=>`<article class="nature-zone"><h3>${z.title}</h3><p>${z.plants}</p><button data-select="${z.id}">Найти пространство на макете</button></article>`).join('')}</div>`;
    }
    if(page==='about')root.innerHTML=heading('ПРОЕКТ РЕКОНСТРУКЦИИ · УРУЧЬЕ-6','Разные истории. Общий узор.','«Орнамент дружбы» объединяет шесть тематических пространств в единую архитектурно-ландшафтную композицию.')+`<div class="about-feature"><img src="${zones[0].image}" alt="${zones[0].object}: концептуальная визуализация" width="800" height="750"><div class="about-copy"><span class="eyebrow">ИДЕЯ МЕСТА</span><h2>От одного узора —<br>к целому парку.</h2><p>Белорусский орнамент задаёт ритм композиции. Его геометрия продолжается в мощении, деталях павильонов, цветниках и навигации. Пространство Беларуси становится композиционным ядром у воды.</p><p>Маршрут «Нить дружбы» связывает пространства Беларуси, России, Китая, Узбекистана, Казахстана и Армении. Мотивы и материалы получают современную авторскую интерпретацию.</p><button class="primary-button" data-start-tour>${icon('play')}Посмотреть шесть пространств</button></div></div><div class="principles"><div>${icon('thread')}<h3>Единый маршрут</h3><p>Последовательность мест помогает воспринимать парк как цельную прогулку с разным характером остановок.</p></div><div>${icon('cube')}<h3>Смысл в деталях</h3><p>В каждой зоне культурный мотив раскрывается через форму, материал и взаимодействие со светом.</p></div><div>${icon('leaf')}<h3>Ландшафт связывает</h3><p>Растительность, вода и рельеф становятся общим окружением для архитектуры и повседневной жизни парка.</p></div></div><p class="section-note">Путеводитель показывает концепцию реконструкции. Условный макет не воспроизводит генплан. Авторские сведения, точные параметры и модель парка будут добавлены по мере подготовки материалов.</p>`;
    if(page==='visitor')root.innerHTML=heading('ПОЛЕЗНО ПЕРЕД ПРОГУЛКОЙ','Начните с простого.','Парк Уручье-6, Минск. Здесь появится проверенная информация для посещения.')+`<div class="visitor-notice">${icon('info')}<span>Сейчас вы смотрите прототип путеводителя по проекту реконструкции. Показанные новые объекты — проектные предложения. Их наличие на территории не подтверждено.</span></div><div class="visitor-grid"><article class="visitor-card">${icon('pin')}<h2>Как добраться</h2><p>В материалах проекта территория расположена между проспектом Независимости, МКАД, улицами Шафарнянской и Городецкой. Точные входы и подходы отметим на модели после её привязки к генплану.</p><button class="secondary-button" data-page="explore">Открыть условный макет</button></article><article class="visitor-card">${icon('accessibility')}<h2>Доступность маршрутов</h2><p>Информация о лестницах, уклонах и покрытиях будет добавлена после проверки проекта. Демонстрационные маршруты пока не имеют подтверждённого статуса безбарьерных.</p></article><article class="visitor-card">${icon('bookmark')}<h2>Ваша прогулка</h2><p>Сохраняйте интересные пространства в карточках. Подборка хранится в этом браузере и доступна в разделе маршрутов.</p><button class="secondary-button" data-show-saved>Посмотреть мою прогулку (${saved.length})</button></article><article class="visitor-card">${icon('info')}<h2>Удобства и правила</h2><p>Входы, места отдыха, сервисы и правила посещения появятся здесь после подтверждения. Режим работы и другие условия в прототипе не задаются.</p><button class="secondary-button" data-open-help>Как пользоваться путеводителем</button></article></div>`;
  }
  function renderTour() {
    const bar=$('tour-bar');if(!tour){bar.hidden=true;return;}
    const z=zoneById(tour.ids[tour.index]);
    bar.hidden=false;bar.innerHTML=`<button class="icon-button" data-tour-back ${tour.index===0?'disabled':''} aria-label="Предыдущая остановка">${icon('back')}</button><span>${z.country}<small>Остановка ${tour.index+1} из ${tour.ids.length} · ${z.title}</small></span><button class="primary-button" data-tour-next>${tour.index===tour.ids.length-1?'Завершить':'Дальше'}</button><button class="icon-button" data-end-tour aria-label="Завершить экскурсию">${icon('close')}</button>`;
  }
  function startTour(routeId='friendship') {
    const ids=routeId==='saved'?[...saved]:[...(routes.find(r=>r.id===routeId)||routes[0]).zones];if(!ids.length)return;
    if(page!=='routes')navigate('routes',false);
    selectedRoute=routeId;tour={ids,index:0};scene.setRoute(ids);selectZone(ids[0]);renderTour();
    if(matchMedia('(max-width: 600px)').matches)$('workspace').scrollIntoView({behavior:'smooth'});
  }
  function endTour(notify=false) { tour=null;$('tour-bar').hidden=true;if(notify)toast('Знакомство завершено. Продолжайте исследовать парк в своём ритме.'); }
  document.addEventListener('click',async event=>{
    const button=event.target.closest('button,a.brand');if(!button)return;
    if(button.matches('a.brand')){event.preventDefault();navigate('explore');}
    if(button.dataset.page)navigate(button.dataset.page);
    if(button.dataset.select)selectZone(button.dataset.select);
    if(button.dataset.route)selectRoute(button.dataset.route);
    if(button.dataset.filter){filter=button.dataset.filter;document.querySelectorAll('[data-filter]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});renderList();}
    if(button.dataset.tab){tab=button.dataset.tab;renderDetail();$('tab-'+tab).focus({preventScroll:true});}
    if(button.dataset.save){const id=button.dataset.save,exists=saved.includes(id);saved=exists?saved.filter(z=>z!==id):[...saved,id];persist();renderDetail();if(page==='routes')renderList();toast(exists?'Место убрано из вашей прогулки.':storageAvailable?'Место добавлено в вашу прогулку.':'Место добавлено на время этой сессии: браузер не разрешил постоянное сохранение.');}
    if(button.dataset.share){const url=new URL(location.href);url.hash='explore/'+button.dataset.share;try{await navigator.clipboard.writeText(url.href);toast('Ссылка на пространство скопирована.');}catch{clearTimeout(toastTimer);$('toast').replaceChildren(document.createTextNode('Ссылка на пространство: '));const link=document.createElement('a');link.href=url.href;link.textContent=url.href;$('toast').append(link);$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,12000);}}
    if(button.hasAttribute('data-close-detail')){$('detail-panel').classList.remove('is-open');selected=null;scene.setSelection(null);renderList();renderWelcome();setHash();}
    if(button.hasAttribute('data-start-tour'))startTour();
    if(button.dataset.startRoute)startTour(button.dataset.startRoute);
    if(button.hasAttribute('data-tour-next')&&tour){if(tour.index===tour.ids.length-1)endTour(true);else{tour.index++;selectZone(tour.ids[tour.index]);renderTour();}}
    if(button.hasAttribute('data-tour-back')&&tour&&tour.index>0){tour.index--;selectZone(tour.ids[tour.index]);renderTour();}
    if(button.hasAttribute('data-end-tour'))endTour();
    if(button.dataset.season){season=button.dataset.season;renderContent();document.querySelector(`[data-season="${season}"]`).focus({preventScroll:true});}
    if(button.hasAttribute('data-show-saved')){navigate('routes');selectRoute('saved');}
    if(button.hasAttribute('data-clear-saved')){saved=[];persist();selectRoute('saved');toast('Ваша прогулка очищена.');}
    if(button.hasAttribute('data-open-help'))$('help-dialog').showModal();
    if(button.hasAttribute('data-close-dialog'))$('help-dialog').close();
  });
  $('search').addEventListener('input',event=>{search=event.target.value.trim().toLocaleLowerCase('ru');renderList();});
  $('theme-button').addEventListener('click',()=>{const evening=document.body.classList.toggle('evening');scene.setEvening(evening);$('theme-button').setAttribute('aria-pressed',String(evening));$('theme-button').setAttribute('aria-label',evening?'Включить дневной режим':'Включить вечерний режим');$('theme-button').innerHTML=icon(evening?'moon':'sun');});
  $('view-volume').addEventListener('click',()=>setView(false));$('view-plan').addEventListener('click',()=>setView(true));
  function setView(plan){scene.setView(plan);$('view-volume').classList.toggle('active',!plan);$('view-plan').classList.toggle('active',plan);$('view-volume').setAttribute('aria-pressed',String(!plan));$('view-plan').setAttribute('aria-pressed',String(plan));$('rotate-view').disabled=plan;}
  $('zoom-in').addEventListener('click',()=>scene.setZoom(scene.zoom*1.3));$('zoom-out').addEventListener('click',()=>scene.setZoom(scene.zoom/1.3));$('reset-view').addEventListener('click',()=>scene.reset());$('rotate-view').addEventListener('click',()=>scene.rotate());
  $('help-button').addEventListener('click',()=>$('help-dialog').showModal());$('tour-button').addEventListener('click',()=>startTour());
  $('menu-button').addEventListener('click',()=>{const open=document.querySelector('.navigation').classList.toggle('open');$('menu-button').setAttribute('aria-expanded',String(open));});
  $('help-dialog').addEventListener('click',event=>{if(event.target===$('help-dialog')){const rect=event.target.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)event.target.close();}});
  document.addEventListener('keydown',event=>{
    if(event.target.matches('[data-tab]')&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
      event.preventDefault();tab=event.key==='Home'?'object':event.key==='End'?'idea':tab==='object'?'idea':'object';renderDetail();$('tab-'+tab).focus({preventScroll:true});
    }
    if(event.key==='/'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)&&!$('workspace').hidden&&!$('help-dialog').open){event.preventDefault();$('search').focus();}
    if(event.key==='Escape'){$('detail-panel').classList.remove('is-open');document.querySelector('.navigation').classList.remove('open');$('menu-button').setAttribute('aria-expanded','false');}
  });
  function readHash(){const [next,id]=location.hash.slice(1).split('/');navigate(next||'explore',false);if(zoneById(id))selectZone(id,false);}
  window.addEventListener('popstate',readHash);window.addEventListener('hashchange',readHash);
  hydrateIcons();renderPassport();readHash();
})();
