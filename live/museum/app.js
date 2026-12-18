/* ================= Museum of Art, History & Science companion — app logic ================= */
(function(){
  'use strict';

  const view = document.getElementById('view');
  const FAV_KEY = 'museum:favorites';
  const FAV_KEY_LEGACY = 'agm:favorites';
  const RATING_KEY = 'museum:visit-rating';
  const RATING_KEY_LEGACY = 'agm:visit-rating';

  /* ---------- top loading bar (auth only) ---------- */
  let topLoaderBusy = 0;
  let topLoaderClearTimer = null;

  function getTopLoader(){
    return document.getElementById('top-loader');
  }

  function showTopLoader(){
    const el = getTopLoader();
    if(!el) return;
    clearTimeout(topLoaderClearTimer);
    el.classList.remove('is-finishing');
    el.classList.add('is-active');
    el.classList.remove('is-running');
    void el.offsetWidth;
    el.classList.add('is-running');
  }

  function hideTopLoader(){
    const el = getTopLoader();
    if(!el || topLoaderBusy > 0) return;
    el.classList.remove('is-running');
    el.classList.add('is-active', 'is-finishing');
    clearTimeout(topLoaderClearTimer);
    topLoaderClearTimer = setTimeout(() => {
      if(topLoaderBusy > 0) return;
      el.classList.remove('is-active', 'is-running', 'is-finishing');
    }, 130);
  }

  async function withTopLoader(work){
    topLoaderBusy += 1;
    showTopLoader();
    const started = Date.now();
    try {
      return await work();
    } finally {
      const wait = Math.max(0, 180 - (Date.now() - started));
      setTimeout(() => {
        topLoaderBusy = Math.max(0, topLoaderBusy - 1);
        hideTopLoader();
      }, wait);
    }
  }

  /* ---------- helpers ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]
  ));
  const byId = (arr, id) => arr.find(x => x.id === id);
  const AVATAR_PLACEHOLDER = 'images/avatar-placeholder.svg';
  function avatarDisplayUrl(profile){
    return (profile && profile.avatar_url) || AVATAR_PLACEHOLDER;
  }
  function selectOptions(list, current, placeholder){
    const cur = String(current || '').trim();
    const values = list.map(item => (typeof item === 'string' ? item : item.value));
    let html = `<option value="">${esc(placeholder || 'Select…')}</option>`;
    list.forEach(item => {
      const value = typeof item === 'string' ? item : item.value;
      const label = typeof item === 'string' ? item : item.label;
      html += `<option value="${esc(value)}"${cur === value ? ' selected' : ''}>${esc(label)}</option>`;
    });
    if(cur && !values.includes(cur)){
      html += `<option value="${esc(cur)}" selected>${esc(cur)}</option>`;
    }
    return html;
  }

  function tile(tone, caption){
    const bg = (typeof TONES !== 'undefined' && TONES[tone]) || 'var(--surface-alt)';
    return `<div class="tile" style="background:${bg}">${caption ? `<span class="tile__cap">${esc(caption)}</span>` : ''}</div>`;
  }
  function mediaImg(item, caption){
    const src = item && item.image;
    if(!src) return tile(item && item.tone, caption);
    const alt = esc((item && item.title) || caption || 'Artwork');
    return `<img class="card__img" src="${esc(src)}" alt="${alt}" loading="lazy" decoding="async">`;
  }

  /* ---------- favorites ---------- */
  function migrateKey(next, legacy){
    try {
      if(localStorage.getItem(next) != null) return;
      const old = localStorage.getItem(legacy);
      if(old != null){
        localStorage.setItem(next, old);
        localStorage.removeItem(legacy);
      }
    } catch(e){}
  }
  migrateKey(FAV_KEY, FAV_KEY_LEGACY);
  migrateKey(RATING_KEY, RATING_KEY_LEGACY);

  function getFavs(){
    try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; }
    catch(e){ return []; }
  }
  function setFavsLocal(favs){
    localStorage.setItem(FAV_KEY, JSON.stringify(favs));
  }
  function isFav(id){ return getFavs().some(f => f.id === id); }
  function toggleFav(id, kind){
    const favs = getFavs();
    const i = favs.findIndex(f => f.id === id);
    const turningOn = i < 0;
    if(i >= 0) favs.splice(i,1); else favs.push({ id, kind });
    setFavsLocal(favs);
    if(window.MuseumDB && MuseumDB.isSignedIn()){
      MuseumDB.setFavorite(id, kind, turningOn).catch(err => console.error('favorite sync', err));
    }
    return turningOn;
  }
  async function hydrateFavoritesFromCloud(){
    if(!window.MuseumDB || !MuseumDB.isSignedIn()) return;
    try {
      const local = getFavs();
      if(local.length) await MuseumDB.syncFavoritesFromLocal(local);
      const remote = await MuseumDB.fetchFavorites();
      if(remote.length) setFavsLocal(remote);
    } catch(err){
      console.error('hydrate favorites', err);
    }
  }
  function planLink(){
    return `<a class="linkarrow" href="#/favorites" data-nav>View visit plan &#8599;</a>`;
  }

  function isUnknownArtist(artist){
    const s = String(artist || '').trim();
    return !s || /^unknown$/i.test(s);
  }
  function artistLastName(artist){
    if(isUnknownArtist(artist)) return '';
    const s = artist.trim();
    if(/\b(school|workshop)\b/i.test(s) || /^studio of\b/i.test(s) || /^master of\b/i.test(s))
      return s.split(',')[0].trim();
    if(s.includes(',')) return s.split(',')[0].trim();
    const parts = s.split(/\s+/);
    const particles = new Set(['da','de','del','della','di','van','von','le','la']);
    if(parts.length >= 2 && particles.has(parts[parts.length - 2].toLowerCase()))
      return parts.slice(-2).join(' ');
    return parts[parts.length - 1];
  }
  function artworkMetaLine(a){
    return [artistLastName(a.artist), a.year, a.type].filter(Boolean).join(', ');
  }

  /* ---------- cards ---------- */
  function artworkCard(a){
    const meta = artworkMetaLine(a);
    return `<a class="card card--artwork card--selectable" href="#/exhibit/${a.id}" data-nav>
      <div class="card__media card__media--art">${mediaImg(a)}</div>
      <div class="card__body">
        <span class="card__title">${esc(a.title)}</span>
        ${meta ? `<span class="card__detail">${esc(meta)}</span>` : ''}
      </div>
    </a>`;
  }
  function artworkBrowseCard(a){
    return `<a class="card card--artwork-wall card--selectable" href="#/exhibit/${a.id}" data-nav aria-label="${esc(a.title)}">
      ${mediaImg(a)}
    </a>`;
  }
  function exhibitionCard(e){
    return `<a class="card card--selectable" href="#/exhibition/${e.id}" data-nav>
      <div class="card__media card__media--wide">${mediaImg(e, e.title)}</div>
      <div class="card__body">
        <span class="card__meta label">${esc(e.status)}</span>
        <span class="card__title">${esc(e.title)}</span>
        <span class="caption">${esc(e.location || e.dates)}</span>
      </div>
    </a>`;
  }

  /* ================= VIEWS ================= */

  function hscroll(trackClass, itemsHtml, label){
    const region = label ? ` role="region" aria-label="${esc(label)}"` : '';
    const prevLabel = label ? `Previous ${label}` : 'Previous items';
    const nextLabel = label ? `Next ${label}` : 'Next items';
    return `<div class="hscroll"${region}>
      <div class="hscroll__track ${esc(trackClass)}" data-hscroll-track tabindex="0">
        ${itemsHtml}
      </div>
      <div class="hscroll__nav">
        <button type="button" class="hscroll__arrow" data-hscroll-prev aria-label="${esc(prevLabel)}">&#8592;</button>
        <button type="button" class="hscroll__arrow" data-hscroll-next aria-label="${esc(nextLabel)}">&#8594;</button>
      </div>
    </div>`;
  }

  function homeEventCard(ev){
    return `<button type="button" class="event-card event-card--rail" data-open-event="${esc(ev.id)}">
      <div class="event-card__media">${mediaImg(ev)}</div>
      <div class="event-card__body">
        <span class="event-card__title">${esc(ev.title)}</span>
        <span class="caption">${esc(ev.date)} · ${esc(ev.time)}</span>
        <span class="caption">${esc(ev.place)}</span>
      </div>
    </button>`;
  }

  function homeView(){
    const onNow = EXHIBITIONS.filter(e => e.status === 'On now');
    const featured = onNow[0];
    return `
      <nav class="venue-bar" aria-label="Locations">
        ${onNow.map(e => `<a href="#/exhibition/${e.id}" data-nav>${esc(e.location)}</a>`).join('')}
      </nav>
      <section class="home-hero" aria-label="Welcome">
        <div class="home-hero__media">
          <img
            class="home-hero__img"
            src="images/hero.jpg"
            alt="A visitor reaching toward a wall of projected color and light"
            width="2400"
            height="1093"
            decoding="async"
            fetchpriority="high"
          />
        </div>
        <div class="home-hero__scrim" aria-hidden="true"></div>
        <div class="home-hero__content">
          <p class="home-hero__kicker label">Now open</p>
          <h1 class="display home-hero__title">Museum of Alternate Realities</h1>
          <p class="home-hero__lead">Walk through our exhibition and experience worlds unlike our own.</p>
          <a class="btn btn--hero" href="#/tickets" data-nav>Buy tickets</a>
        </div>
        ${featured ? `<a class="now-open" href="#/tickets" data-nav>
          <span class="now-open__kicker label">Now open</span>
          <span class="now-open__title">${esc(featured.title)}</span>
          <span class="now-open__lead">${esc(featured.lead)}</span>
          <span class="now-open__cta">Buy tickets</span>
          <span class="now-open__place">${esc(featured.location)}</span>
        </a>` : ''}
      </section>

      <section class="home-intro">
        <p class="home-intro__kicker label">About the visit</p>
        <h2 class="display home-intro__title">Three worlds on view</h2>
        <p class="home-intro__status label">Now open</p>
        <p>Step into Underwater Depths, Signal Garden, and Lantern Passage. Each room is a place you walk through, built from light, sound, and a headset.</p>
        <p>Check out our exhibitions in these museums: the Des Moines Art Center, the Walker Art Center in Minneapolis, and the Museum of Contemporary Art Chicago.</p>
        <a class="home-intro__more" href="#/exhibitions" data-nav>See what&#8217;s on</a>
      </section>

      <div class="home-content">
        <section class="section">
          <div class="section__head">
            <h2 class="display d-heading">Experience Now</h2>
            <a class="linkarrow" href="#/exhibitions" data-nav>All realities &#8599;</a>
          </div>
          ${hscroll('hscroll__track--exhibits', onNow.map(exhibitionCard).join(''), 'Experience Now')}
        </section>

        <section class="section">
          <div class="section__head">
            <h2 class="display d-heading">Events</h2>
            <a class="linkarrow" href="#/events" data-nav>All events &#8599;</a>
          </div>
          ${hscroll('hscroll__track--events', EVENTS.slice(0,4).map(homeEventCard).join(''), 'Events')}
        </section>
      </div>`;
  }

  function exhibitionsView(){
    return `
      <section class="section">
        <span class="slash label">/ Exhibitions</span>
        <h1 class="display d-heading">Realities on view</h1>
        <div class="grid grid--2" style="margin-top:var(--space-6)">${EXHIBITIONS.map(exhibitionCard).join('')}</div>
      </section>`;
  }

  function exhibitionDetailView(id){
    const e = byId(EXHIBITIONS, id);
    if(!e) return notFound();
    const works = COLLECTION.filter(a => a.exhibition === id);
    return `
      <a class="backlink" href="#/exhibitions" data-nav>&#8592; Exhibitions</a>
      <section class="detail">
        <div>
          <div class="detail__media card__media--wide">${mediaImg(e, e.title)}</div>
        </div>
        <div>
          <div class="badgerow" style="margin-bottom:var(--space-4)">
            <span class="badge ${e.status==='On now'?'badge--accent':''}">${esc(e.status)}</span>
          </div>
          <h1 class="display d-heading">${esc(e.title)}</h1>
          <p class="body-lg" style="margin:var(--space-4) 0">${esc(e.lead)}</p>
          <div class="pair"><span class="pair__label label">Dates</span><span class="pair__value">${esc(e.dates)}</span></div>
          <div class="pair"><span class="pair__label label">Gallery</span><span class="pair__value">${esc(e.gallery)}</span></div>
          <div style="margin-top:var(--space-5);display:flex;gap:var(--space-3);flex-wrap:wrap;align-items:center">
            ${favToggleInline(e.id,'exhibition',e.title)}
            <a class="btn btn--primary" href="#/tickets" data-nav>Buy tickets</a>
            ${isFav(e.id) ? planLink() : `<span class="plan-link-slot" hidden>${planLink()}</span>`}
          </div>
        </div>
      </section>
      <section class="section">
        <p class="prose">${esc(e.about)}</p>
      </section>
      ${works.length ? `<section class="section">
        <div class="section__head"><h2 class="display d-heading">In this exhibition</h2></div>
        <div class="grid grid--auto">${works.map(artworkCard).join('')}</div>
      </section>` : ''}`;
  }

  const INTEREST_TONE = {
    'Underwater Depths':'ink',
    'Signal Garden':'clay',
    'Lantern Passage':'bone'
  };
  const INTEREST_BLURB = {
    'Underwater Depths':'A shared ocean you stand inside.',
    'Signal Garden':'Flowers of light that open when you stop.',
    'Lantern Passage':'A passage where each lantern holds a world.'
  };

  function interestCard(name){
    const count = COLLECTION.filter(a => a.interest===name).length;
    return `<a class="card card--selectable" href="#/interest/${encodeURIComponent(name)}" data-nav>
      <div class="card__media card__media--wide">${tile(INTEREST_TONE[name], name)}</div>
      <div class="card__body">
        <span class="card__meta label">${count} ${count===1?'exhibit':'exhibits'}</span>
        <span class="card__title">${esc(name)}</span>
        <span class="caption">${esc(INTEREST_BLURB[name]||'')}</span>
      </div>
    </a>`;
  }

  function interestsView(){
    return `
      <section class="section">
        <span class="slash label">/ Interests</span>
        <h1 class="display d-heading">Browse by interest</h1>
        <p class="hero__lead">Choose a reality. Each one is a place you enter, not an object you look at.</p>
        <div class="grid grid--3" style="margin-top:var(--space-6)">${INTERESTS.map(interestCard).join('')}</div>
      </section>`;
  }

  function interestDetailView(name){
    if(!INTERESTS.includes(name)) return notFound();
    const works = COLLECTION.filter(a => a.interest===name);
    const totalMins = works.reduce((s,w)=>s+(w.viewMins||0),0);
    return `
      <a class="backlink" href="#/interests" data-nav>&#8592; Interests</a>
      <section class="section">
        <span class="slash label">/ Interest</span>
        <h1 class="display d-heading">${esc(name)}</h1>
        <p class="body-lg" style="margin:var(--space-4) 0">${esc(INTEREST_BLURB[name]||'')}</p>
        <div class="routebar" aria-label="Summary">
          <span class="badge">${works.length} ${works.length===1?'exhibit':'exhibits'}</span>
          <span class="badge">~${totalMins} min total</span>
        </div>
      </section>
      <section class="section">
        <div class="section__head"><h2 class="display d-heading">Exhibits</h2></div>
        <div class="grid grid--auto">${works.map(artworkCard).join('')}</div>
      </section>`;
  }

  const YEAR_RANGES = [
    { id:'before-1500', label:'Before 1500', min:-Infinity, max:1499 },
    { id:'1500-1799', label:'1500\u20131799', min:1500, max:1799 },
    { id:'1800-1899', label:'1800\u20131899', min:1800, max:1899 },
    { id:'1900-1949', label:'1900\u20131949', min:1900, max:1949 },
    { id:'1950-1999', label:'1950\u20131999', min:1950, max:1999 },
    { id:'2000-present', label:'2000\u2013present', min:2000, max:Infinity }
  ];

  function artworkYearValue(a){
    const y = String(a.year || '');
    const century = y.match(/(\d+)\s*(st|nd|rd|th)\s*c\.?\s*CE/i);
    if(century) return Number(century[1]) * 100 - 50;
    const match = y.match(/(\d{3,4})/);
    return match ? Number(match[1]) : null;
  }

  function artworkInYearRange(a, rangeId){
    const range = YEAR_RANGES.find(r => r.id === rangeId);
    if(!range) return true;
    const year = artworkYearValue(a);
    if(year == null) return false;
    return year >= range.min && year <= range.max;
  }

  function filterCollection(state){
    const q = (state.q || '').trim().toLowerCase();
    const type = state.type || 'All';
    const year = state.year || 'All';
    let items = COLLECTION.slice();
    if(type !== 'All') items = items.filter(a => a.type === type);
    if(year !== 'All') items = items.filter(a => artworkInYearRange(a, year));
    if(q) items = items.filter(a =>
      (a.title+' '+a.artist+' '+a.year+' '+a.medium+' '+a.type).toLowerCase().includes(q));
    return items;
  }

  function collectionResultsHtml(items){
    if(!items.length){
      return emptyState('No works found', 'Try a different search term or clear the filter.', 'Clear filters', 'c-clear');
    }
    return `
      <div class="artwork-wall">${items.map(artworkBrowseCard).join('')}</div>
      <div class="collection-more-wrap"><span class="collection-more">View more</span></div>`;
  }

  function collectionView(state){
    const types = Array.from(new Set(COLLECTION.map(a => a.type))).sort();
    const yearRanges = YEAR_RANGES.filter(r => COLLECTION.some(a => artworkInYearRange(a, r.id)));
    const type = state.type || 'All';
    const year = state.year || 'All';
    let filterValue = 'all';
    if(year !== 'All') filterValue = `year:${year}`;
    else if(type !== 'All') filterValue = `type:${type}`;

    const items = filterCollection(state);

    return `
      <section class="section">
        <span class="slash label">/ Works</span>
        <h1 class="display d-heading">Browse works of art</h1>
        <div class="collection-toolbar" style="margin-top:var(--space-6)">
          <div class="searchbar">
            <input class="input" id="c-search" type="search" placeholder="Search by title, artist, year, or medium" value="${esc(state.q||'')}" aria-label="Search works of art" />
          </div>
          <div class="field collection-filter-select">
            <label class="label field__label" for="c-filter">Filter</label>
            <select class="select" id="c-filter" aria-label="Filter by year or type">
              <option value="all" ${filterValue==='all'?'selected':''}>All works</option>
              <optgroup label="Year">
                ${yearRanges.map(r => `<option value="year:${esc(r.id)}" ${filterValue===`year:${r.id}`?'selected':''}>${esc(r.label)}</option>`).join('')}
              </optgroup>
              <optgroup label="Type">
                ${types.map(t => `<option value="type:${esc(t)}" ${filterValue===`type:${t}`?'selected':''}>${esc(t)}</option>`).join('')}
              </optgroup>
            </select>
          </div>
        </div>
        <div id="c-results" style="margin-top:var(--space-6)">${
          collectionResultsHtml(items)
        }</div>
      </section>`;
  }

  function artworkDetailView(id, fromPath){
    const a = byId(COLLECTION, id);
    if(!a) return notFound();
    const room = (typeof ROOMS !== 'undefined' && ROOMS[a.room]) ? ROOMS[a.room].name : '';
    const canSpeak = 'speechSynthesis' in window;
    const BACK_KEY = 'museum:artwork-back';
    let fromHome = false;
    try {
      if(fromPath === 'home') sessionStorage.setItem(BACK_KEY, 'home');
      else if(fromPath && fromPath !== 'exhibit' && fromPath !== 'artwork') sessionStorage.setItem(BACK_KEY, 'exhibits');
      fromHome = sessionStorage.getItem(BACK_KEY) === 'home';
    } catch(_){
      fromHome = fromPath === 'home';
    }
    const backHref = fromHome ? '#/home' : '#/exhibits';
    const backLabel = fromHome ? 'Home' : 'Works of art';
    return `
      <a class="backlink" href="${backHref}" data-nav>&#8592; ${backLabel}</a>
      <section class="detail">
        <div class="detail__media detail__media--art">${mediaImg(a, a.title)}</div>
        <div>
          <span class="label muted">${esc(a.type)}</span>
          <h1 class="display d-heading" style="margin-top:var(--space-2)">${esc(a.title)}</h1>
          <div class="pair"><span class="pair__label label">Artist</span><span class="pair__value">${esc(a.artist)}</span></div>
          <div class="pair"><span class="pair__label label">Date</span><span class="pair__value">${esc(a.year)}</span></div>
          <div class="pair"><span class="pair__label label">Medium</span><span class="pair__value">${esc(a.medium)}</span></div>
          ${room ? `<div class="pair"><span class="pair__label label">Location</span><span class="pair__value">${esc(room)}</span></div>` : ''}
          ${a.viewMins ? `<div class="pair"><span class="pair__label label">Estimated viewing time</span><span class="pair__value">&#8776; ${a.viewMins} min</span></div>` : ''}

          <div class="audioguide" ${canSpeak?'':'hidden'}>
            <button class="btn btn--secondary" id="ag-toggle" type="button" aria-pressed="false">Play audio guide</button>
            <div class="audioguide__meta">
              <span class="label">Audio guide</span>
              <div class="audioguide__bar"><span class="audioguide__fill" id="ag-fill"></span></div>
            </div>
          </div>

          <div style="margin-top:var(--space-5);display:flex;gap:var(--space-3);flex-wrap:wrap;align-items:center">
            ${favToggleInline(a.id,'artwork',a.title)}
            ${a.room ? `<a class="btn btn--secondary" href="#/map/${esc(a.room)}" data-nav>See on map</a>` : ''}
            ${isFav(a.id) ? planLink() : `<span class="plan-link-slot" hidden>${planLink()}</span>`}
          </div>
        </div>
      </section>
      <section class="section">
        <div class="prose"><p>${esc(a.text)}</p></div>
      </section>`;
  }

  /* ---------- blueprint-style floor plan ----------
     Cells are sized differently and arranged so the era walk (order 1..7)
     snakes through an irregular footprint with an interior courtyard. */
  const FLOOR_ROOMS = [
    { id:'r0', x:40,  y:430, w:200, h:90  },  // Lobby (main entrance, check-in & gift shop)
    { id:'r3', x:40,  y:250, w:200, h:180 },  // 1 Classical
    { id:'r4', x:40,  y:40,  w:160, h:210 },  // 2 Gothic (tall)
    { id:'r5', x:200, y:40,  w:180, h:140 },  // 3 Women's Art
    { id:'r6', x:380, y:40,  w:240, h:140 },  // 4 African American Art (wide)
    { id:'r2', x:380, y:180, w:240, h:150 },  // 5 Modern Art (large)
    { id:'r1', x:240, y:250, w:140, h:180 },  // 6 Contemporary (larger, its own entrance)
    { id:'r7', x:380, y:330, w:240, h:140 }   // 7 Interactive (entrance/exit corner)
  ];
  const COURTYARD = { x:200, y:180, w:180, h:70 };

  function wrapLabel(text, max){
    const words = String(text).split(' ');
    const lines = []; let cur = '';
    words.forEach(w => {
      const t = cur ? cur + ' ' + w : w;
      if(t.length > max && cur){ lines.push(cur); cur = w; }
      else cur = t;
    });
    if(cur) lines.push(cur);
    return lines;
  }

  function floorplanSVG(sel, hereRoom, activeFloor){
    const roomLevel = id => (ROOMS[id] && ROOMS[id].floor) || 1;
    // interactive room fills (transparent so the grid shows through)
    const roomRects = FLOOR_ROOMS.map(r => {
      const lvl = roomLevel(r.id);
      const dim = activeFloor != null && lvl !== activeFloor;
      const nm = ROOMS[r.id] ? ROOMS[r.id].name : r.id;
      const selected = sel === r.id;
      const here = r.id === hereRoom;
      let label = nm;
      if(here) label += ' (you are here)';
      if(selected) label += ', selected';
      return `<rect class="room${dim?' room--dimmed':''}" role="button" tabindex="0" data-room="${r.id}" data-level="${lvl}" aria-label="${esc(label)}" aria-pressed="${selected}" data-here="${here}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"></rect>`;
    }).join('');

    // room theme name centered in each room
    const roomLabels = FLOOR_ROOMS.map(r => {
      const nm = ROOMS[r.id] ? ROOMS[r.id].name : r.id;
      const lvl = roomLevel(r.id);
      const dim = activeFloor != null && lvl !== activeFloor;
      const st = [r.id === hereRoom ? 'is-here' : '', sel === r.id ? 'is-selected' : '', dim ? 'room-label--dimmed' : ''].filter(Boolean).join(' ');
      const cx = r.x + r.w/2;
      const lines = wrapLabel(nm, r.w < 160 ? 12 : 18);
      const blockH = lines.length * 20;
      const startY = r.y + r.h/2 - blockH/2 + 14;
      return lines.map((ln,i) =>
        `<text class="room-label ${st}" x="${cx}" y="${startY + i*20}" text-anchor="middle">${esc(ln)}</text>`
      ).join('');
    }).join('');

    // irregular outer shell: main entrance into lobby; exits on east + north
    const outer = [
      'M40,40 L455,40',                      // north wall (west segment)
      'M505,40 L620,40',                     // north wall (east segment, gap 455–505 = north exit)
      'L620,262',                            // right wall (upper)
      'M620,302 L620,470',                   // right wall (lower, gap 262–302 = east exit)
      'L380,470 L380,430 L240,430',          // bottom along Contemporary + Interactive
      'L240,520 L115,520',                   // lobby bottom wall (west of entrance gap)
      'M75,520 L40,520 L40,40'               // past main entrance, up left wall
    ].join(' ');

    // interior partitions; doorways connect rooms in several places so more than one path exists
    const inner = [
      'M40,430 L100,430','M145,430 L240,430',               // lobby -> Classical door (y430)
      'M40,250 L90,250','M125,250 L380,250',                 // 1|2 door + courtyard/Contemporary wall (y250)
      'M200,40 L200,90','M200,125 L200,250',                 // 2|3 door + Gothic/courtyard wall (x200)
      'M380,40 L380,90','M380,125 L380,275','M380,305 L380,360','M380,390 L380,430', // x=380 stack (3|4, 5|6, 6|7 doors)
      'M200,180 L380,180','M380,180 L470,180','M505,180 L620,180', // 4|5 door + courtyard/Women's wall (y180)
      'M380,330 L500,330','M535,330 L620,330',               // Modern|Interactive cross doorway (y330)
      'M240,250 L240,270','M240,305 L240,430'                // Classical|Contemporary cross doorway (x240)
    ].join(' ');

    const here = hereRoom && ROOMS[hereRoom]
      ? (() => {
          const r = FLOOR_ROOMS.find(x => x.id === hereRoom);
          const cx = r.x + r.w/2, cy = r.y + r.h - 26;
          return `<g class="here-mark">
            <circle class="here-ring" cx="${cx}" cy="${cy}" r="17"></circle>
            <circle class="here-ring here-ring--2" cx="${cx}" cy="${cy}" r="11"></circle>
            <circle class="here-dot" cx="${cx}" cy="${cy}" r="6"></circle>
          </g>`;
        })()
      : '';

    // even margin around the full drawing; extra left padding balances east exit label
    const PAD_TOP = 50;
    const PAD_RIGHT = 32;
    const PAD_LEFT = 80;
    const PAD_BOTTOM = 20;
    const contentRight = 700;
    const contentBottom = 594;
    const vbX = 40 - PAD_LEFT;
    const vbY = -PAD_TOP;
    const vbW = contentRight + PAD_RIGHT - vbX;
    const vbH = (contentBottom + PAD_BOTTOM) - vbY;

    return `<svg class="floorplan" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" role="group" aria-label="Floor plan of the reality bays. Select a room for details.">
      <defs>
        <pattern id="bpgrid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0 H0 V20" fill="none" class="bpgrid-line" />
        </pattern>
      </defs>
      <rect class="bp-sheet" x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}"></rect>
      <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="url(#bpgrid)"></rect>
      <text class="bp-anno" x="40" y="30">Reality floor plan &#183; Scale 1:200</text>

      ${roomRects}

      <!-- interior courtyard -->
      <g class="courtyard">
        <text class="court-label" x="${COURTYARD.x + COURTYARD.w/2}" y="${COURTYARD.y + COURTYARD.h/2 + 4}" text-anchor="middle">Courtyard</text>
      </g>

      <path class="wall-outer" d="${outer}"></path>
      <path class="wall-inner" d="${inner}"></path>

      <!-- main entrance (south, centered on lobby doorway gap 75–115) -->
      <line class="bp-accent-stroke" x1="95" y1="556" x2="95" y2="520"></line>
      <polygon class="bp-accent-fill" points="95,512 89,524 101,524"></polygon>
      <text class="entrance-label" x="95" y="582" text-anchor="middle">Main entrance</text>

      <!-- exit (east, arrow points out) -->
      <line class="bp-accent-stroke" x1="602" y1="282" x2="638" y2="282"></line>
      <polygon class="bp-accent-fill" points="646,282 634,276 634,288"></polygon>
      <text class="entrance-label" x="672" y="286" text-anchor="start">Exit</text>

      <!-- exit (north, arrow points out) -->
      <line class="bp-accent-stroke" x1="480" y1="58" x2="480" y2="22"></line>
      <polygon class="bp-accent-fill" points="480,14 474,26 486,26"></polygon>
      <text class="entrance-label" x="480" y="-8" text-anchor="middle">Exit</text>

      <!-- north arrow -->
      <line class="bp-line" x1="665" y1="96" x2="665" y2="68"></line>
      <polygon class="bp-accent-fill" points="665,60 660,70 670,70"></polygon>
      <text class="bp-anno" x="665" y="110" text-anchor="middle">N</text>

      <!-- scale bar (right side, aligned with main entrance label) -->
      <line class="bp-line" x1="520" y1="568" x2="620" y2="568"></line>
      <line class="bp-line" x1="520" y1="564" x2="520" y2="572"></line>
      <line class="bp-line" x1="570" y1="565" x2="570" y2="571"></line>
      <line class="bp-line" x1="620" y1="564" x2="620" y2="572"></line>
      <text class="bp-anno" x="520" y="582" text-anchor="start">0</text>
      <text class="bp-anno" x="620" y="582" text-anchor="end">10 m</text>

      ${roomLabels}
      ${here}
    </svg>`;
  }

  function mapView(state){
    const route = routeState.route;
    const nStops = route ? route.stops.length : 0;
    const dirIndex = Math.min(state.dirIndex || 0, Math.max(0, nStops - 1));
    const hereRoom = nStops ? route.stops[dirIndex].room : null;
    const sel = state.room || null;
    const info = !nStops && sel && ROOMS[sel] ? ROOMS[sel] : null;
    const works = info ? COLLECTION.filter(a => a.room === sel) : [];
    const floorplan = floorplanSVG(sel, hereRoom, state.floor);
    const activeFloor = state.floor;
    const i = dirIndex;
    const n = nStops;
    return `
      <section class="section">
        <span class="slash label">/ Map</span>
        <h1 class="display d-heading">Find your way</h1>
        <div class="map-page" style="margin-top:var(--space-6)">
          <div class="map-floor-tabs" role="group" aria-label="Floor">
            <button type="button" class="floor-tab" data-floor="2" aria-pressed="${activeFloor===2}">2F</button>
            <button type="button" class="floor-tab" data-floor="1" aria-pressed="${activeFloor===1}">1F</button>
          </div>
          <div class="map">
            ${floorplan}
          </div>
          ${nStops
            ? `<div class="map-page__nav navactions">
                ${i>0 ? `<button class="btn btn--secondary" id="dir-prev" type="button">Previous</button>` : ''}
                <span class="spacer"></span>
                ${i < n-1
                  ? `<button class="btn btn--primary" id="dir-next" type="button">Next stop</button>`
                  : `<button class="btn btn--primary" id="dir-finish" type="button">Finish</button>`}
              </div>`
            : `<div class="map-page__foot mapinfo${info ? ' map-page__foot--detail' : ''}" id="map-info">
                ${info
                  ? `<span class="label muted">${info.order === 0 ? 'Before your tour' : `Gallery ${info.order} of 7`}${info.floor === 2 ? ' · Level 2' : ''}</span>
                     <h2 class="display d-heading map-gallery__title">${esc(info.name)}</h2>
                     ${info.blurb ? `<p class="body-lg map-gallery__blurb">${esc(info.blurb)}</p>` : ''}
                     ${works.length ? `<div class="grid grid--auto map-gallery__works">${works.map(artworkCard).join('')}</div>`
                                    : `<p class="muted map-gallery__empty">Step into this bay to enter the reality.</p>`}`
                  : `<p class="muted">Tap a room to see what&#8217;s on display.</p>`}
              </div>
              <div class="map-page__route"><a class="btn btn--secondary" href="#/route" data-nav>Plan a route for directions</a></div>`}
        </div>
      </section>`;
  }

  function eventCard(ev){
    return `<button type="button" class="event-card" data-open-event="${esc(ev.id)}">
      <div class="event-card__media">${mediaImg(ev)}</div>
      <div class="event-card__body">
        <span class="event-card__title">${esc(ev.title)}</span>
        <span class="caption">${esc(ev.date)} · ${esc(ev.time)}</span>
        <span class="caption">${esc(ev.place)}</span>
        ${ev.lead ? `<p class="event-card__lead">${esc(ev.lead)}</p>` : ''}
      </div>
    </button>`;
  }

  function eventsView(){
    return `
      <section class="section">
        <span class="slash label">/ Events</span>
        <h1 class="display d-heading">Upcoming events</h1>
        <p class="hero__lead">Sessions inside other realities. Open an event to read what you will feel, then buy a ticket with your account.</p>
        <div class="event-list" style="margin-top:var(--space-6)">
          ${EVENTS.map(eventCard).join('')}
        </div>
        <p class="events-more">More to come</p>
      </section>`;
  }

  function eventDrawerHtml(ev){
    return `
      <div class="drawer__media">${mediaImg(ev)}</div>
      <h2 class="display d-heading" id="event-drawer-title">${esc(ev.title)}</h2>
      <p class="drawer__lead">${esc(ev.lead || '')}</p>
      <div class="pair"><span class="pair__label label">Date</span><span class="pair__value">${esc(ev.date)}</span></div>
      <div class="pair"><span class="pair__label label">Time</span><span class="pair__value">${esc(ev.time)}${ev.duration ? ` · ${esc(ev.duration)}` : ''}</span></div>
      <div class="pair"><span class="pair__label label">Location</span><span class="pair__value">${esc(ev.place)}</span></div>
      ${ev.host ? `<div class="pair"><span class="pair__label label">Host</span><span class="pair__value">${esc(ev.host)}</span></div>` : ''}
      ${ev.capacity ? `<div class="pair"><span class="pair__label label">Capacity</span><span class="pair__value">${esc(ev.capacity)}</span></div>` : ''}
      ${ev.price ? `<div class="pair"><span class="pair__label label">Price</span><span class="pair__value">${esc(ev.price)}</span></div>` : ''}
      <div class="drawer__about">
        <h3 class="label">About this event</h3>
        <p class="prose">${esc(ev.about || ev.lead || '')}</p>
      </div>
      <div class="drawer__actions">
        <button class="btn btn--primary btn--block" type="button" id="event-buy-ticket" data-event-id="${esc(ev.id)}">Buy ticket</button>
      </div>`;
  }

  /* ---------- route generator ---------- */
  const WALK_MINS = 3; // walking time budgeted per gallery stop

  const roomOrder = id => (ROOMS[id] && typeof ROOMS[id].order === 'number') ? ROOMS[id].order : 99;

  const ROUTE_DUPLICATE_GALLERIES = new Set();

  const GALLERY_CATEGORIES = () => Object.keys(ROOMS)
    .map(id => ({ id, name: ROOMS[id].name, order: ROOMS[id].order }))
    .filter(r => r.order > 0 && !ROUTE_DUPLICATE_GALLERIES.has(r.id))
    .sort((a, b) => a.order - b.order);

  function routeSelectionLabels(interests, galleries){
    const labels = [...(interests || [])];
    (galleries || []).forEach(id => { if(ROOMS[id]) labels.push(ROOMS[id].name); });
    return labels;
  }

  function buildRoute(interests, galleries, budget){
    const hasInterests = interests && interests.length;
    const hasGalleries = galleries && galleries.length;
    const all = COLLECTION.filter(a => {
      const matchInterest = hasInterests && interests.includes(a.interest);
      const matchGallery = hasGalleries && galleries.includes(a.room);
      if(hasInterests && hasGalleries) return matchInterest || matchGallery;
      if(hasInterests) return matchInterest;
      if(hasGalleries) return matchGallery;
      return false;
    });
    // Order works by gallery era order so the walk (and any budget trim) runs oldest -> newest.
    const ordered = all.slice().sort((a,b) => roomOrder(a.room) - roomOrder(b.room));

    let kept = ordered, trimmed = false;
    if(budget){
      kept = [];
      const roomsSeen = new Set();
      let mins = 0;
      for(const w of ordered){
        const add = (w.viewMins || 0) + (roomsSeen.has(w.room) ? 0 : WALK_MINS);
        if(mins + add > budget){ trimmed = true; break; }
        mins += add; roomsSeen.add(w.room); kept.push(w);
      }
      if(!kept.length && ordered.length){ kept = [ordered[0]]; trimmed = ordered.length > 1; }
    }

    const byRoom = {};
    kept.forEach(w => { (byRoom[w.room] = byRoom[w.room] || []).push(w); });
    const roomIds = Object.keys(byRoom).sort((a,b) => roomOrder(a) - roomOrder(b));
    const stops = roomIds.map((rid,i) => ({
      room:rid, name:ROOMS[rid] ? ROOMS[rid].name : rid,
      works:byRoom[rid], order:i+1
    }));
    const minutes = kept.reduce((s,w)=>s+(w.viewMins||0),0) + stops.length*WALK_MINS;
    return { stops, totalWorks:kept.length, minutes, budget:budget||null, trimmed, availableWorks:all.length };
  }

  const BUDGETS = [
    { v:30, label:'30 min' }, { v:60, label:'60 min' },
    { v:90, label:'90 min' }, { v:null, label:'No limit' }
  ];

  function routeView(state){
    const sel = state.interests || [];
    const selGalleries = state.galleries || [];
    const budget = state.budget || null;
    const r = state.route;
    const galleries = GALLERY_CATEGORIES();
    const allSelected = INTERESTS.every(i => sel.includes(i))
      && galleries.every(g => selGalleries.includes(g.id));
    return `
      <section class="section hero">
        <span class="slash label">/ Route</span>
        <h1 class="display d-hero">Plan your route</h1>
        <p class="hero__lead">Choose what you&#8217;d like to see and how long you have. We&#8217;ll suggest an efficient walking route through the galleries, floor by floor.</p>
      </section>

      <section class="section">
        <span class="label field__label">Special interests</span>
        <div class="tabs" id="interest-tabs" role="group" aria-label="Special interests" style="margin:var(--space-3) 0 var(--space-6)">
          <button type="button" class="tab" id="route-select-all" aria-pressed="${allSelected}">All</button>
          ${INTERESTS.map(i => `<button type="button" class="tab" data-interest="${i}" aria-pressed="${sel.includes(i)}">${esc(i)}</button>`).join('')}
          ${galleries.map(g => `<button type="button" class="tab" data-gallery="${g.id}" aria-pressed="${selGalleries.includes(g.id)}">${esc(g.name)}</button>`).join('')}
        </div>
        <span class="label field__label">Visit time</span>
        <div class="tabs" id="budget-tabs" role="group" aria-label="Visit time" style="margin:var(--space-3) 0 var(--space-6)">
          ${BUDGETS.map(b => `<button type="button" class="tab" data-budget="${b.v===null?'':b.v}" aria-pressed="${(b.v||null)===budget}">${esc(b.label)}</button>`).join('')}
        </div>
        <button class="btn ${r ? 'btn--secondary' : 'btn--primary'}" id="gen-route" type="button">${r ? 'Regenerate' : 'Generate route'}</button>
        <span class="field__help" id="route-hint" role="status"></span>
      </section>

      <section class="section" id="route-result">
        ${r ? routeResult(r, sel, selGalleries) : ''}
      </section>`;
  }

  function routeResult(r, sel, selGalleries){
    if(!r.stops.length){
      return emptyState('No stops to route','No works match those selections right now. Try another combination.','Clear selection','route-clear');
    }
    const labels = routeSelectionLabels(sel, selGalleries);
    return `
      <div class="section__head"><h2 class="display d-heading">Route overview</h2></div>
      <div class="routebar" aria-label="Route overview">
        <span class="badge">${esc(labels.join(' \u00b7 ')) || 'All interests'}</span>
        <span class="badge">${r.budget ? '~'+r.budget+' min budget' : 'No time limit'}</span>
        <span class="badge">${r.stops.length} ${r.stops.length===1?'stop':'stops'}</span>
        <span class="badge">${r.totalWorks} ${r.totalWorks===1?'work':'works'}</span>
        <span class="badge badge--accent">~${r.minutes} min</span>
      </div>
      ${r.trimmed ? `<p class="field__help" style="margin-bottom:var(--space-6)">Trimmed to fit your time &mdash; showing ${r.totalWorks} of ${r.availableWorks} matching works. Pick a longer visit time to see more.</p>` : ''}
      <div class="section__head" style="margin-top:var(--space-8)"><h2 class="display d-heading">Your route</h2></div>
      ${r.stops.map(s => `
        <section class="stop">
          <div class="stop__head">
            <span class="label muted">Stop ${String(s.order).padStart(2,'0')}</span>
            <div class="stop__name">${esc(s.name)}</div>
          </div>
          <div class="grid grid--auto">${s.works.map(artworkCard).join('')}</div>
        </section>`).join('')}
      <div style="margin-top:var(--space-8);display:flex;gap:var(--space-3);flex-wrap:wrap">
        <button class="btn btn--primary" id="route-navigate" type="button">Start directions</button>
        <a class="btn btn--secondary" href="#/map" data-nav>Open map</a>
      </div>`;
  }

  const TICKET_HOURS = [
    { value: '10:00 AM', label: '10:00 AM' },
    { value: '11:00 AM', label: '11:00 AM' },
    { value: '12:00 PM', label: '12:00 PM' },
    { value: '1:00 PM', label: '1:00 PM' },
    { value: '2:00 PM', label: '2:00 PM' },
    { value: '3:00 PM', label: '3:00 PM' },
    { value: '4:00 PM', label: '4:00 PM' }
  ];
  const ADULT_TICKET_PRICE = 10;
  const KID_TICKET_PRICE = 8;

  function visitorBreakdown(p){
    const parts = [];
    const adults = Number(p.adults) || 0;
    const kids = Number(p.kids) || 0;
    const kidsFree = Number(p.kidsFree) || 0;
    if(adults) parts.push(adults + ' adult' + (adults === 1 ? '' : 's'));
    if(kids) parts.push(kids + ' kid' + (kids === 1 ? '' : 's'));
    if(kidsFree) parts.push(kidsFree + ' under 2');
    if(!parts.length && p.visitors){
      const n = Number(p.visitors) || 0;
      if(n) parts.push(n + ' visitor' + (n === 1 ? '' : 's'));
    }
    return parts.join(' · ') || '—';
  }

  function ticketCountLabel(p){
    const total = (Number(p.adults) || 0) + (Number(p.kids) || 0) + (Number(p.kidsFree) || 0);
    if(total) return total + ' ticket' + (total === 1 ? '' : 's');
    const n = Number(p.visitors) || 0;
    return n ? n + ' ticket' + (n === 1 ? '' : 's') : '—';
  }

  function purchaseCard(p){
    const isPast = p.status === 'past';
    const code = p.confirmation || p.id;
    const tag = isPast ? 'article' : 'button';
    const attrs = isPast
      ? 'class="event-card purchase-card purchase-card--past"'
      : `type="button" class="event-card purchase-card purchase-card--active" data-open-ticket="${esc(p.id)}"`;
    return `<${tag} ${attrs}>
      <div class="event-card__media">${mediaImg(p)}</div>
      <div class="event-card__body">
        <span class="event-card__title">${esc(p.title)}</span>
        ${p.description ? `<p class="event-card__lead">${esc(p.description)}</p>` : ''}
        <span class="caption">${esc(ticketCountLabel(p))} · ${esc(visitorBreakdown(p))}</span>
        <span class="caption">${esc(p.dateLabel || p.date)}${p.time ? ` · ${esc(p.time)}` : ''}</span>
        <span class="caption">Confirmation ${esc(code)}</span>
        ${isPast ? '' : '<span class="caption purchase-card__hint">Tap to show pass</span>'}
      </div>
    </${tag}>`;
  }

  function ticketPassQrUrl(code){
    return 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=12&data=' + encodeURIComponent(String(code || ''));
  }

  const sessionPurchases = [];
  const AUTH_RETURN_KEY = 'museum:auth-return';
  const PENDING_PURCHASE_KEY = 'museum:pending-purchase';
  let authReturnHash = null;

  function setAuthReturn(hash){
    authReturnHash = hash || null;
    try {
      if(hash) sessionStorage.setItem(AUTH_RETURN_KEY, hash);
      else sessionStorage.removeItem(AUTH_RETURN_KEY);
    } catch(_){}
  }
  function getAuthReturn(){
    if(authReturnHash) return authReturnHash;
    try { return sessionStorage.getItem(AUTH_RETURN_KEY); }
    catch(_){ return null; }
  }
  function clearAuthReturn(){
    authReturnHash = null;
    try { sessionStorage.removeItem(AUTH_RETURN_KEY); } catch(_){}
  }
  function setPendingPurchase(payload){
    try {
      if(payload) sessionStorage.setItem(PENDING_PURCHASE_KEY, JSON.stringify(payload));
      else sessionStorage.removeItem(PENDING_PURCHASE_KEY);
    } catch(_){}
  }
  function getPendingPurchase(){
    try {
      const raw = sessionStorage.getItem(PENDING_PURCHASE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch(_){ return null; }
  }
  function clearPendingPurchase(){
    try { sessionStorage.removeItem(PENDING_PURCHASE_KEY); } catch(_){}
  }

  function goToSignIn(returnHash, pending){
    setAuthReturn(returnHash);
    if(pending) setPendingPurchase(pending);
    else clearPendingPurchase();
    closeModal();
    closeEventDrawer();
    location.hash = '#/profile';
  }

  function promptSignInForPurchase({ returnHash, pending, message }){
    openModal({
      title: 'Sign in required',
      body: `<p class="body-lg">${esc(message || 'Sign in to complete your purchase.')}</p>`,
      actions: [
        {
          label: 'Sign in',
          kind: 'primary',
          onClick: () => goToSignIn(returnHash, pending)
        },
        {
          label: 'Cancel',
          kind: 'secondary',
          onClick: () => closeModal()
        }
      ]
    });
  }

  function maybeShowTicketsLogin(path){
    if(path !== 'tickets') return;
    if(isSignedIn()) return;
    if(welcomeGateOpen) return;
    if(modal.dataset.open === 'true') return;
    const returnHash = location.hash && location.hash !== '#' ? location.hash : '#/tickets';
    openModal({
      title: 'Sign in required',
      body: '<p class="body-lg">Sign in to purchase tickets.</p>',
      onClose: () => {
        if(parseHash().path === 'tickets' && !isSignedIn()){
          location.hash = '#/home';
        }
      },
      actions: [
        {
          label: 'Sign in',
          kind: 'primary',
          onClick: () => {
            clearModalOnClose();
            goToSignIn(returnHash);
          }
        },
        {
          label: 'Cancel',
          kind: 'secondary',
          onClick: () => closeModal()
        }
      ]
    });
  }

  function requireAuthForPurchase({ returnHash, pending, message }){
    if(isSignedIn()) return true;
    promptSignInForPurchase({ returnHash, pending, message });
    return false;
  }

  function afterAuthRedirect(){
    const pending = getPendingPurchase();
    const dest = getAuthReturn() || '#/home';
    clearAuthReturn();
    const finish = () => {
      if(pending){
        clearPendingPurchase();
        resumePendingPurchase(pending);
      }
    };
    if(location.hash !== dest){
      const onHash = () => {
        window.removeEventListener('hashchange', onHash);
        setTimeout(finish, 0);
      };
      window.addEventListener('hashchange', onHash);
      location.hash = dest;
    } else {
      render();
      setTimeout(finish, 0);
    }
  }

  function confirmCode(){
    const n = String(Math.floor(10000 + Math.random() * 90000));
    return 'MAHS-' + new Date().getFullYear() + '-' + n;
  }

  function formatPurchaseDateLabel(iso){
    const d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
      .replace(/,/g, ' ·');
  }

  function addPurchase(p){
    sessionPurchases.unshift(p);
  }

  function allTicketPurchases(){
    return sessionPurchases.concat(TICKET_PURCHASES);
  }

  const TICKET_DRAFT_KEY = 'museum:ticket-draft';
  let ticketDraft = null;

  function setTicketDraft(draft){
    ticketDraft = draft || null;
    try {
      if(draft) sessionStorage.setItem(TICKET_DRAFT_KEY, JSON.stringify(draft));
      else sessionStorage.removeItem(TICKET_DRAFT_KEY);
    } catch(_){}
  }
  function getTicketDraft(){
    if(ticketDraft) return ticketDraft;
    try {
      const raw = sessionStorage.getItem(TICKET_DRAFT_KEY);
      ticketDraft = raw ? JSON.parse(raw) : null;
      return ticketDraft;
    } catch(_){ return null; }
  }
  function clearTicketDraft(){
    ticketDraft = null;
    try { sessionStorage.removeItem(TICKET_DRAFT_KEY); } catch(_){}
  }

  function parseEventPrice(priceStr){
    const text = String(priceStr || '');
    const m = text.match(/\$(\d+)/);
    if(m) return Number(m[1]);
    if(/included|free/i.test(text)) return 0;
    return 0;
  }

  function buildEventCheckoutDraft(eventId){
    const ev = byId(EVENTS, eventId);
    if(!ev) return null;
    return {
      kind: 'event',
      eventId: ev.id,
      title: ev.title,
      dateLabel: ev.date,
      time: ev.time,
      place: ev.place,
      priceLabel: ev.price || '',
      total: parseEventPrice(ev.price),
      adults: 1,
      kids: 0,
      kidsFree: 0,
      image: ev.image,
      tone: ev.tone || 'sand'
    };
  }

  function beginEventCheckout(eventId){
    const draft = buildEventCheckoutDraft(eventId);
    if(!draft) return;
    setTicketDraft(draft);
    closeEventDrawer();
    closeModal();
    if(location.hash !== '#/tickets/payment') location.hash = '#/tickets/payment';
    else render();
  }

  function ticketDraftTotal(draft){
    if(draft && draft.kind === 'event'){
      return Math.max(0, Number(draft.total) || 0);
    }
    const adults = Math.max(0, Number(draft && draft.adults) || 0);
    const kids = Math.max(0, Number(draft && draft.kids) || 0);
    return adults * ADULT_TICKET_PRICE + kids * KID_TICKET_PRICE;
  }

  function ticketSummaryAside(draft, opts){
    const live = !!(opts && opts.live);
    const btnLabel = (opts && opts.buttonLabel) || 'Confirm purchase';
    const formId = (opts && opts.formId) || 'reserve-form';
    if(draft && draft.kind === 'event'){
      const total = ticketDraftTotal(draft);
      return `<aside class="summary" aria-label="Purchase summary">
        <span class="badge">Event ticket</span>
        <h2 class="label" style="color:var(--text-secondary);margin:var(--space-3) 0 var(--space-5)">Summary</h2>
        <div class="pair"><span class="pair__label label">Event</span><span class="pair__value">${esc(draft.title || '—')}</span></div>
        <div class="pair"><span class="pair__label label">Date</span><span class="pair__value">${esc(draft.dateLabel || '—')}</span></div>
        <div class="pair"><span class="pair__label label">Time</span><span class="pair__value">${esc(draft.time || '—')}</span></div>
        <div class="pair"><span class="pair__label label">Place</span><span class="pair__value">${esc(draft.place || '—')}</span></div>
        <div class="pair"><span class="pair__label label">Price</span><span class="pair__value">${esc(draft.priceLabel || ('$' + total))}</span></div>
        <div class="summary__total"><span class="label">Total</span><span class="amount">$${total}</span></div>
        <div style="margin-top:var(--space-6)"><button class="btn btn--primary btn--block" type="submit" form="${esc(formId)}">${esc(btnLabel)}</button></div>
      </aside>`;
    }
    const adults = Math.max(0, Number(draft && draft.adults) || 0);
    const kids = Math.max(0, Number(draft && draft.kids) || 0);
    const kidsFree = Math.max(0, Number(draft && draft.kidsFree) || 0);
    const total = ticketDraftTotal(draft);
    const dateText = draft && draft.date ? formatPurchaseDateLabel(draft.date) : '—';
    const timeText = (draft && draft.time) || '—';
    return `<aside class="summary" aria-label="Purchase summary">
      <span class="badge">2026 Season</span>
      <h2 class="label" style="color:var(--text-secondary);margin:var(--space-3) 0 var(--space-5)">Summary</h2>
      <div class="pair"><span class="pair__label label">Date</span><span class="pair__value" ${live ? 'id="s-date"' : ''}>${live ? '—' : esc(dateText)}</span></div>
      <div class="pair"><span class="pair__label label">Time</span><span class="pair__value" ${live ? 'id="s-time"' : ''}>${live ? '10:00 AM' : esc(timeText)}</span></div>
      <div class="pair"><span class="pair__label label">Adults</span><span class="pair__value" ${live ? 'id="s-adults"' : ''}>${live ? '1 × $10' : esc(adults + ' × $' + ADULT_TICKET_PRICE)}</span></div>
      <div class="pair"><span class="pair__label label">Kids</span><span class="pair__value" ${live ? 'id="s-kids"' : ''}>${live ? '0 × $8' : esc(kids + ' × $' + KID_TICKET_PRICE)}</span></div>
      <div class="pair"><span class="pair__label label">Kids 2 &amp; under</span><span class="pair__value" ${live ? 'id="s-kids-free"' : ''}>${live ? '0 free' : esc(kidsFree + ' free')}</span></div>
      <div class="summary__total"><span class="label">Total</span><span class="amount" ${live ? 'id="s-total"' : ''}>$${live ? '10' : total}</span></div>
      <div style="margin-top:var(--space-6)"><button class="btn btn--primary btn--block" type="submit" form="${esc(formId)}">${esc(btnLabel)}</button></div>
    </aside>`;
  }

  function goHomeAfterClose(){
    if(location.hash !== '#/home') location.hash = '#/home';
  }

  function fireworksHtml(){
    const colors = ['#111111', '#ffffff', '#6e6e6e', '#000000', '#d0d0d0', '#3a3a3a'];
    const bursts = [
      { x: 50, y: 38, delay: 0, count: 28, radius: 120 },
      { x: 28, y: 48, delay: 180, count: 20, radius: 95 },
      { x: 72, y: 44, delay: 320, count: 20, radius: 100 }
    ];
    return `<div class="fireworks" aria-hidden="true">${bursts.map((burst, bi) => {
      const sparks = Array.from({ length: burst.count }, (_, i) => {
        const angle = (i / burst.count) * Math.PI * 2 + (bi * 0.2);
        const dist = burst.radius * (0.65 + (i % 5) * 0.08);
        const dx = Math.round(Math.cos(angle) * dist);
        const dy = Math.round(Math.sin(angle) * dist);
        const color = colors[(i + bi * 3) % colors.length];
        const size = 3 + (i % 4);
        return `<span class="firework__spark" style="--dx:${dx}px;--dy:${dy}px;--color:${color};--size:${size}px;--delay:${burst.delay + i * 6}ms"></span>`;
      }).join('');
      return `<div class="firework" style="--x:${burst.x}%;--y:${burst.y}%;--delay:${burst.delay}ms">
        <span class="firework__flash"></span>
        ${sparks}
      </div>`;
    }).join('')}</div>`;
  }

  function completeAdmissionPurchase(details){
    const today = new Date();
    const iso = (details && details.date) || today.toISOString().slice(0, 10);
    const time = (details && details.time) || '11:00 AM';
    const adults = Math.max(0, Number(details && details.adults) || 0);
    const kids = Math.max(0, Number(details && details.kids) || 0);
    const kidsFree = Math.max(0, Number(details && details.kidsFree) || 0);
    const code = confirmCode();
    const purchase = {
      id: 'session-' + code,
      kind: 'admission',
      title: 'General admission',
      description: 'Timed entry for the Museum of Alternate Realities.',
      date: iso,
      dateLabel: formatPurchaseDateLabel(iso),
      time,
      adults: adults || 1,
      kids,
      kidsFree,
      confirmation: code,
      status: 'upcoming',
      image: 'images/museum-facade.jpg',
      tone: 'sand'
    };
    addPurchase(purchase);
    clearTicketDraft();
    if(location.hash !== '#/tickets') location.hash = '#/tickets';
    else render();
    openModal({
      title: 'Thank you',
      centered: true,
      onClose: goHomeAfterClose,
      body: `<div class="thankyou">
        ${fireworksHtml()}
        <p class="body-lg">Thank you for your purchase. Your general admission ticket is ready.</p>
        <p class="thankyou__code">Confirmation <strong>${esc(code)}</strong></p>
        <p class="field__help">Show your QR pass at museum entry.</p>
      </div>`,
      actions: [
        {
          label: 'Show pass',
          kind: 'primary',
          onClick: () => {
            clearModalOnClose();
            closeModal();
            openTicketPass(purchase.id, { returnHome: true });
          }
        },
        { label: 'Done', kind: 'secondary', onClick: () => closeModal() }
      ]
    });
  }

  function completeEventPurchase(eventId){
    const ev = byId(EVENTS, eventId);
    if(!ev) return;
    const code = confirmCode();
    const purchase = {
      id: 'session-' + code,
      kind: 'event',
      eventId: ev.id,
      title: ev.title,
      description: (ev.kind || 'Event') + ' ticket · ' + (ev.place || 'Museum'),
      date: '',
      dateLabel: ev.date,
      time: ev.time,
      adults: 1,
      kids: 0,
      kidsFree: 0,
      confirmation: code,
      status: 'upcoming',
      image: ev.image,
      tone: ev.tone || 'sand'
    };
    addPurchase(purchase);
    clearTicketDraft();
    if(location.hash !== '#/events') location.hash = '#/events';
    else render();
    openModal({
      title: 'Thank you',
      centered: true,
      onClose: goHomeAfterClose,
      body: `<div class="thankyou">
        ${fireworksHtml()}
        <p class="body-lg">Thank you for your purchase. ${esc(ev.title)} ticket confirmed.</p>
        <p class="thankyou__code">Confirmation <strong>${esc(code)}</strong></p>
      </div>`,
      actions: [
        {
          label: 'Show pass',
          kind: 'primary',
          onClick: () => {
            clearModalOnClose();
            closeModal();
            openTicketPass(purchase.id, { returnHome: true });
          }
        },
        { label: 'Done', kind: 'secondary', onClick: () => closeModal() }
      ]
    });
  }

  function resumePendingPurchase(pending){
    if(!pending || !pending.kind) return;
    if(pending.kind === 'admission'){
      setTicketDraft(pending);
      if(location.hash !== '#/tickets/payment') location.hash = '#/tickets/payment';
      else render();
      return;
    }
    if(pending.kind === 'event' && pending.eventId){
      const draft = buildEventCheckoutDraft(pending.eventId) || pending;
      setTicketDraft(draft);
      if(location.hash !== '#/tickets/payment') location.hash = '#/tickets/payment';
      else render();
    }
  }

  function runPurchaseLoading(onDone){
    openModal({
      title: 'Processing',
      hideTitle: true,
      locked: true,
      body: `<div class="checkout-loading" role="status" aria-live="polite">
        <div class="checkout-progress" aria-hidden="true">
          <svg class="checkout-progress__svg" viewBox="0 0 56 56" width="56" height="56">
            <circle class="checkout-progress__track" cx="28" cy="28" r="24" fill="none" stroke-width="3"/>
            <circle class="checkout-progress__fill" cx="28" cy="28" r="24" fill="none" stroke-width="3"/>
          </svg>
        </div>
        <p class="body-lg" id="checkout-loading-label">Processing your purchase…</p>
      </div>`,
      actions: []
    });
    modalPanel.setAttribute('aria-labelledby', 'checkout-loading-label');
    setTimeout(() => {
      unlockModal();
      closeModal();
      onDone();
    }, 2000);
  }

  function startEventPurchase(eventId){
    const draft = buildEventCheckoutDraft(eventId);
    if(!draft) return;
    if(!requireAuthForPurchase({
      returnHash: '#/tickets/payment',
      pending: draft,
      message: 'Sign in to buy an event ticket.'
    })) {
      setTicketDraft(draft);
      return;
    }
    beginEventCheckout(eventId);
  }

  function openTicketPass(id, opts){
    const p = byId(allTicketPurchases(), id);
    if(!p || p.status === 'past') return;
    const code = p.confirmation || p.id;
    const returnHome = !!(opts && opts.returnHome);
    openModal({
      title: '',
      hideTitle: true,
      onClose: returnHome ? goHomeAfterClose : null,
      body: `
        <div class="ticket-pass">
          <h2 class="display ticket-pass__heading" id="ticket-pass-heading">Ticket</h2>
          <p class="ticket-pass__title">${esc(p.title)}</p>
          <p class="caption ticket-pass__meta">${esc(p.dateLabel || p.date)}${p.time ? ` · ${esc(p.time)}` : ''}</p>
          <p class="caption ticket-pass__meta">${esc(ticketCountLabel(p))} · ${esc(visitorBreakdown(p))}</p>
          <div class="ticket-pass__qr-wrap">
            <img class="ticket-pass__qr" src="${esc(ticketPassQrUrl(code))}" width="220" height="220" alt="QR code for confirmation ${esc(code)}">
          </div>
          <p class="label ticket-pass__code-label">Confirmation code</p>
          <p class="ticket-pass__code">${esc(code)}</p>
          <p class="field__help ticket-pass__help">Show this QR code or confirmation number at museum entry.</p>
        </div>`,
      actions: [
        { label: 'Close', kind: 'secondary', onClick: () => closeModal() }
      ]
    });
  }

  function ticketsView(step){
    if(step === 'payment') return ticketsPaymentView();
    return ticketsSelectView();
  }

  function ticketsSelectView(){
    const db = window.MuseumDB;
    const user = db && db.getUser && db.getUser();
    const profile = db && db.getProfile && db.getProfile();
    const draft = getTicketDraft() || {};
    const fullName = (profile && (profile.full_name || profile.display_name)) || '';
    const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
    const firstName = draft.firstName || nameParts[0] || '';
    const lastName = draft.lastName || nameParts.slice(1).join(' ') || '';
    const email = draft.email || (user && user.email) || (profile && profile.email) || '';
    return `
      <section class="section hero">
        <span class="slash label">/ Tickets</span>
        <h1 class="display d-hero">Purchase tickets</h1>
        <p class="hero__lead">Pick a date and time. Adults are $10, kids are $8, and children 2 and under enter free.</p>
      </section>
      <section class="section reserve">
        <form id="reserve-form" novalidate>
          <div class="field"><label class="label field__label" for="date">Date</label><input class="input" type="date" id="date" value="${esc(draft.date || '')}" required></div>
          <div class="field"><label class="label field__label" for="time">Time</label>
            <select class="select" id="time" required>
              ${TICKET_HOURS.map(h => `<option value="${esc(h.value)}"${(draft.time || '10:00 AM') === h.value ? ' selected' : ''}>${esc(h.label)}</option>`).join('')}
            </select></div>
          <div class="visitor-group">
            <span class="label field__label">Visitors</span>
            <div class="field-row">
              <div class="field">
                <label class="label field__label" for="adults">Adults <span class="muted">($10)</span></label>
                <input class="input" type="number" id="adults" min="0" max="10" value="${esc(String(draft.adults != null ? draft.adults : 1))}" required>
              </div>
              <div class="field">
                <label class="label field__label" for="kids">Kids <span class="muted">($8)</span></label>
                <input class="input" type="number" id="kids" min="0" max="10" value="${esc(String(draft.kids != null ? draft.kids : 0))}" required>
              </div>
            </div>
            <div class="field">
              <label class="label field__label" for="kids-free">Kids 2 &amp; under <span class="muted">(free)</span></label>
              <input class="input" type="number" id="kids-free" min="0" max="10" value="${esc(String(draft.kidsFree != null ? draft.kidsFree : 0))}">
              <span class="field__help">Children ages 2 and under get in free.</span>
            </div>
          </div>
          <div class="field-row">
            <div class="field"><label class="label field__label" for="first-name">First name</label><input class="input" type="text" id="first-name" autocomplete="given-name" placeholder="Ada" value="${esc(firstName)}" required></div>
            <div class="field"><label class="label field__label" for="last-name">Last name</label><input class="input" type="text" id="last-name" autocomplete="family-name" placeholder="Lovelace" value="${esc(lastName)}" required></div>
          </div>
          <div class="field" id="email-field"><label class="label field__label" for="email">Email</label>
            <input class="input" type="email" id="email" autocomplete="email" placeholder="you@example.com" value="${esc(email)}" required aria-describedby="email-help">
            <span class="field__help" id="email-help"></span></div>
        </form>
        ${ticketSummaryAside(draft, { live: true, formId: 'reserve-form', buttonLabel: 'Confirm purchase' })}
      </section>`;
  }

  function ticketsPaymentView(){
    const draft = getTicketDraft();
    const isEvent = !!(draft && draft.kind === 'event' && draft.eventId);
    const isAdmission = !!(draft && draft.kind !== 'event' && draft.date);
    if(!isEvent && !isAdmission){
      return `<section class="section">
        <span class="slash label">/ Tickets</span>
        <h1 class="display d-heading">Payment</h1>
        <p class="hero__lead">Choose your tickets first, then enter payment details.</p>
        <a class="btn btn--primary" href="#/tickets" data-nav>Choose tickets</a>
      </section>`;
    }
    const db = window.MuseumDB;
    const profile = db && db.getProfile && db.getProfile();
    const hasCard = profile && profile.card_last4;
    const backHref = isEvent ? '#/events' : '#/tickets';
    const backLabel = isEvent ? '&#8592; Back to events' : '&#8592; Back to tickets';
    return `
      <section class="section hero">
        <span class="slash label">/ Tickets</span>
        <h1 class="display d-hero">Payment</h1>
        <p class="hero__lead">${isEvent
          ? 'Enter your card and billing address to finish your event ticket purchase.'
          : 'Enter your card and billing address to finish your purchase.'}</p>
        <a class="linkarrow" href="${backHref}" data-nav>${backLabel}</a>
      </section>
      <section class="section reserve">
        <form id="payment-checkout-form" novalidate>
          <div class="section__head" style="margin-bottom:var(--space-5)"><h2 class="display d-heading">Card</h2></div>
          <div class="field">
            <label class="label field__label" for="pay-card-brand">Card type</label>
            <select class="select" id="pay-card-brand" autocomplete="cc-type" required>
              ${selectOptions(CARD_BRANDS, profileVal(profile,'card_brand'), 'Select card type')}
            </select>
          </div>
          <div class="field">
            <label class="label field__label" for="pay-card-name">Name on card</label>
            <input class="input" type="text" id="pay-card-name" value="${esc(profileVal(profile,'cardholder_name') || [draft.firstName, draft.lastName].filter(Boolean).join(' '))}" autocomplete="cc-name" maxlength="120" required>
          </div>
          <div class="field">
            <label class="label field__label" for="pay-card-number">Card number</label>
            <input class="input" type="text" id="pay-card-number" inputmode="numeric" autocomplete="cc-number" placeholder="${hasCard ? '•••• •••• •••• ' + esc(profile.card_last4) : '4242 4242 4242 4242'}" maxlength="23" ${hasCard ? '' : 'required'}>
          </div>
          <div class="field-row">
            <div class="field">
              <label class="label field__label" for="pay-card-exp-month">Exp. month</label>
              <input class="input" type="number" id="pay-card-exp-month" min="1" max="12" placeholder="MM" value="${profile && profile.card_exp_month ? esc(String(profile.card_exp_month)) : ''}" autocomplete="cc-exp-month" required>
            </div>
            <div class="field">
              <label class="label field__label" for="pay-card-exp-year">Exp. year</label>
              <input class="input" type="number" id="pay-card-exp-year" min="2024" max="2100" placeholder="YYYY" value="${profile && profile.card_exp_year ? esc(String(profile.card_exp_year)) : ''}" autocomplete="cc-exp-year" required>
            </div>
            <div class="field">
              <label class="label field__label" for="pay-card-cvv">CVV</label>
              <input class="input" type="password" id="pay-card-cvv" inputmode="numeric" autocomplete="cc-csc" placeholder="123" maxlength="4" required>
            </div>
          </div>
          <div class="section__head" style="margin:var(--space-8) 0 var(--space-5)"><h2 class="display d-heading">Billing address</h2></div>
          <div class="field">
            <label class="label field__label" for="pay-address1">Street address</label>
            <input class="input" type="text" id="pay-address1" value="${esc(profileVal(profile,'address_line1'))}" autocomplete="billing address-line1" maxlength="120" required>
          </div>
          <div class="field">
            <label class="label field__label" for="pay-address2">Apt, suite, etc.</label>
            <input class="input" type="text" id="pay-address2" value="${esc(profileVal(profile,'address_line2'))}" autocomplete="billing address-line2" maxlength="120">
          </div>
          <div class="field-row">
            <div class="field">
              <label class="label field__label" for="pay-city">City</label>
              <input class="input" type="text" id="pay-city" value="${esc(profileVal(profile,'city'))}" autocomplete="billing address-level2" maxlength="80" required>
            </div>
            <div class="field">
              <label class="label field__label" for="pay-region">State</label>
              <select class="select" id="pay-region" autocomplete="billing address-level1" required>
                ${selectOptions(US_STATES, profileVal(profile,'region'), 'Select state')}
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label class="label field__label" for="pay-postal">Postal code</label>
              <input class="input" type="text" id="pay-postal" value="${esc(profileVal(profile,'postal_code'))}" autocomplete="billing postal-code" maxlength="20" required>
            </div>
            <div class="field">
              <label class="label field__label" for="pay-country">Country</label>
              <select class="select" id="pay-country" autocomplete="billing country-name" required>
                ${selectOptions(COMMON_COUNTRIES, profileVal(profile,'country') || 'United States', 'Select country')}
              </select>
            </div>
          </div>
          <p class="field__help" id="pay-checkout-help" role="status"></p>
        </form>
        ${ticketSummaryAside(draft, { formId: 'payment-checkout-form', buttonLabel: 'Confirm purchase' })}
      </section>`;
  }

  const PROTECTED_ROUTES = new Set();

  function isSignedIn(){
    return !!(window.MuseumDB && MuseumDB.isSignedIn());
  }

  function promptRouteLogin(){
    if(isSignedIn()){
      if(location.hash !== '#/route') location.hash = '#/route';
      return;
    }
    if(modal.dataset.open === 'true') return;
    openModal({
      title: 'Sign in required',
      body: '<p class="body-lg">Sign in to plan a walking route through the galleries.</p>',
      actions: [
        {
          label: 'Go to login',
          kind: 'primary',
          onClick: () => {
            clearModalOnClose();
            goToSignIn('#/route');
          }
        },
        {
          label: 'Continue browsing',
          kind: 'secondary',
          onClick: () => closeModal()
        }
      ]
    });
  }

  function authFormHtml(){
    return `
        <div class="tabs" role="tablist" aria-label="Account mode" style="margin-bottom:var(--space-5)">
          <button type="button" class="tab" role="tab" aria-selected="true" data-auth-tab="signin">Sign in</button>
          <button type="button" class="tab" role="tab" aria-selected="false" data-auth-tab="signup">Create account</button>
        </div>
        <form id="auth-form" novalidate>
          <div class="field" id="auth-name-field" hidden>
            <label class="label field__label" for="auth-name">Name</label>
            <input class="input" type="text" id="auth-name" autocomplete="name" maxlength="80" placeholder="Your name">
          </div>
          <div class="field">
            <label class="label field__label" for="auth-email">Email</label>
            <input class="input" type="email" id="auth-email" autocomplete="email" required placeholder="you@example.com">
          </div>
          <div class="field">
            <label class="label field__label" for="auth-password">Password</label>
            <div id="signup-password-rules" hidden>
              <ul class="password-reqs" id="password-reqs">
                <li data-req="upper">One capital letter</li>
                <li data-req="number">One number</li>
                <li data-req="special">One special character</li>
              </ul>
            </div>
            <div class="password-input">
              <input class="input" type="password" id="auth-password" autocomplete="current-password" required placeholder="Password">
              <button type="button" class="password-toggle" data-password-toggle="auth-password" aria-label="Show password" aria-pressed="false" data-visible="false"></button>
            </div>
            <div class="password-meter" id="password-meter" hidden aria-live="polite">
              <div class="password-meter__track">
                <div class="password-meter__bar" id="password-meter-bar" data-strength=""></div>
              </div>
              <span class="password-meter__label" id="password-meter-label"></span>
            </div>
          </div>
          <div class="field" id="confirm-password-field" hidden>
            <label class="label field__label" for="auth-password-confirm">Confirm password</label>
            <div class="password-input">
              <input class="input" type="password" id="auth-password-confirm" autocomplete="new-password" placeholder="Password" disabled>
              <button type="button" class="password-toggle" data-password-toggle="auth-password-confirm" aria-label="Show password" aria-pressed="false" data-visible="false"></button>
            </div>
          </div>
          <p class="field__help" id="auth-help" role="status"></p>
          <button class="btn btn--primary" type="submit" id="auth-submit">Sign in</button>
        </form>`;
  }

  function authGateView(feature, returnPath){
    setAuthReturn(returnPath || '#/profile');
    const copy = {
      route: {
        slash: '/ Route',
        title: 'Sign in to plan a route',
        lead: 'Create a free account to generate walking routes through the galleries and save them to your visit.'
      },
      map: {
        slash: '/ Map',
        title: 'Sign in to open the map',
        lead: 'Member accounts unlock the floor map, gallery details, and turn-by-turn directions for your route.'
      },
      tickets: {
        slash: '/ Tickets',
        title: 'Sign in to buy tickets',
        lead: 'Sign in to purchase museum admission and event tickets.'
      }
    }[feature] || {
      slash: '/ Account',
      title: 'Sign in required',
      lead: 'Create an account to continue.'
    };
    return `
      <section class="section hero">
        <span class="slash label">${copy.slash}</span>
        <h1 class="display d-hero">${copy.title}</h1>
        <p class="hero__lead">${copy.lead}</p>
      </section>
      <section class="section profile-auth">
        ${authFormHtml()}
      </section>`;
  }

  function favoritesView(){
    const favs = getFavs();
    const arts = favs.filter(f => f.kind==='artwork').map(f => byId(COLLECTION, f.id)).filter(Boolean);
    const exhs = favs.filter(f => f.kind==='exhibition').map(f => byId(EXHIBITIONS, f.id)).filter(Boolean);
    if(!arts.length && !exhs.length){
      return `<section class="section">${emptyState('Nothing saved yet','Tap the heart on any artwork or exhibition to build your visit plan.','Explore collection','fav-explore')}</section>`;
    }
    const totalMins = arts.reduce((s,a)=>s+(a.viewMins||0),0);
    return `
      <section class="section">
        <span class="slash label">/ Saved</span>
        <h1 class="display d-heading">Your visit plan</h1>
        <div class="routebar" aria-label="Plan summary">
          <span class="badge">${exhs.length} ${exhs.length===1?'exhibition':'exhibitions'}</span>
          <span class="badge">${arts.length} ${arts.length===1?'exhibit':'exhibits'}</span>
          ${totalMins ? `<span class="badge">~${totalMins} min viewing</span>` : ''}
        </div>
      </section>
      ${exhs.length ? `<section class="section"><div class="section__head"><h2 class="display d-heading">Exhibitions</h2></div><div class="grid grid--2">${exhs.map(exhibitionCard).join('')}</div></section>`:''}
      ${arts.length ? `<section class="section"><div class="section__head"><h2 class="display d-heading">Artworks</h2></div><div class="grid grid--auto">${arts.map(artworkCard).join('')}</div></section>`:''}`;
  }

  function profileVal(profile, key){
    return (profile && profile[key]) || '';
  }

  function profileView(){
    const db = window.MuseumDB;
    if(!db){
      return `<section class="section">${emptyState('Unavailable','Supabase is not configured in this build.','Back to home','nf-home')}</section>`;
    }
    const user = db.getUser();
    const profile = db.getProfile();
    if(!user){
      if(!getAuthReturn()) setAuthReturn('#/profile');
      return `
        <section class="section hero">
          <span class="slash label">/ Account</span>
          <h1 class="display d-hero" id="auth-heading">Sign in</h1>
          <p class="hero__lead">Create an account to buy tickets, plan routes, and keep your profile across devices.</p>
        </section>
        <section class="section profile-auth">
          ${authFormHtml()}
        </section>`;
    }
    const emailLocal = user.email ? user.email.split('@')[0] : '';
    const rawDisplay = profileVal(profile, 'display_name');
    const name = (rawDisplay && rawDisplay.toLowerCase() !== String(emailLocal).toLowerCase()) ? rawDisplay : '';
    const avatarUrl = avatarDisplayUrl(profile);
    const hasCard = profile && profile.card_last4;
    const hasAddress = !!(profile && (
      profile.address_line1 ||
      profile.address_line2 ||
      profile.city ||
      profile.region ||
      profile.postal_code ||
      profile.country
    ));
    const cardSummary = hasCard
      ? `${esc(profile.card_brand || 'Card')} \u2022\u2022\u2022\u2022 ${esc(profile.card_last4)} · ${String(profile.card_exp_month).padStart(2,'0')}/${profile.card_exp_year}`
      : 'No card on file';
    return `
      <section class="section profile-panel">
        <div class="section__head"><h1 class="display d-heading">Profile</h1></div>
        <div class="profile-avatar-block">
          <div class="profile-avatar" id="profile-avatar-preview" style="background-image:url('${esc(avatarUrl)}')" aria-hidden="true"></div>
          <div>
            <label class="btn btn--secondary" for="avatar-file">Upload photo</label>
            <input type="file" id="avatar-file" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
            <p class="field__help" id="avatar-help">JPEG, PNG, WebP or GIF · max 2 MB</p>
          </div>
        </div>
        <form id="profile-form" novalidate>
          <div class="field">
            <label class="label field__label" for="profile-name">Display name</label>
            <input class="input" type="text" id="profile-name" value="${esc(name)}" maxlength="80" required placeholder="Your name">
          </div>
          <div class="field">
            <label class="label field__label" for="profile-full-name">Full name</label>
            <input class="input" type="text" id="profile-full-name" value="${esc(profileVal(profile,'full_name'))}" autocomplete="name" maxlength="120" placeholder="Ada Lovelace">
          </div>
          <div class="field">
            <label class="label field__label" for="profile-email">Email</label>
            <input class="input" type="email" id="profile-email" value="${esc(user.email || '')}" disabled>
          </div>
          <div class="section__head" style="margin-top:var(--space-8)"><h2 class="display d-heading">Address</h2></div>
          <div class="field">
            <label class="label field__label" for="profile-address1">Street address</label>
            <input class="input" type="text" id="profile-address1" value="${esc(profileVal(profile,'address_line1'))}" autocomplete="address-line1" maxlength="120">
          </div>
          <div class="field">
            <label class="label field__label" for="profile-address2">Apt, suite, etc.</label>
            <input class="input" type="text" id="profile-address2" value="${esc(profileVal(profile,'address_line2'))}" autocomplete="address-line2" maxlength="120">
          </div>
          <div class="field-row">
            <div class="field">
              <label class="label field__label" for="profile-city">City</label>
              <input class="input" type="text" id="profile-city" value="${esc(profileVal(profile,'city'))}" autocomplete="address-level2" maxlength="80">
            </div>
            <div class="field">
              <label class="label field__label" for="profile-region">State</label>
              <select class="select" id="profile-region" autocomplete="address-level1" required>
                ${selectOptions(US_STATES, profileVal(profile,'region'), 'Select state')}
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label class="label field__label" for="profile-postal">Postal code</label>
              <input class="input" type="text" id="profile-postal" value="${esc(profileVal(profile,'postal_code'))}" autocomplete="postal-code" maxlength="20">
            </div>
            <div class="field">
              <label class="label field__label" for="profile-country">Country</label>
              <select class="select" id="profile-country" autocomplete="country-name" required>
                ${selectOptions(COMMON_COUNTRIES, profileVal(profile,'country'), 'Select country')}
              </select>
            </div>
          </div>
          <p class="field__help" id="profile-help" role="status"></p>
          <div style="display:flex;gap:var(--space-3);flex-wrap:wrap">
            <button class="btn btn--primary" type="submit" id="profile-submit">${hasAddress ? 'Edit' : 'Save profile'}</button>
          </div>
        </form>
      </section>
      <section class="section profile-panel">
        <div class="section__head"><h2 class="display d-heading">Payment</h2></div>
        <p class="muted" style="margin-bottom:var(--space-5)">We store only the card brand, last four digits, and expiry — never the full number or CVV.</p>
        <p class="badge" style="margin-bottom:var(--space-5)">${cardSummary}</p>
        <form id="payment-form" novalidate>
          <div class="field">
            <label class="label field__label" for="card-brand">Card type</label>
            <select class="select" id="card-brand" autocomplete="cc-type" required>
              ${selectOptions(CARD_BRANDS, profileVal(profile,'card_brand'), 'Select card type')}
            </select>
          </div>
          <div class="field">
            <label class="label field__label" for="card-name">Name on card</label>
            <input class="input" type="text" id="card-name" value="${esc(profileVal(profile,'cardholder_name'))}" autocomplete="cc-name" maxlength="120">
          </div>
          <div class="field">
            <label class="label field__label" for="card-number">Card number</label>
            <input class="input" type="text" id="card-number" inputmode="numeric" autocomplete="cc-number" placeholder="${hasCard ? '•••• •••• •••• ' + esc(profile.card_last4) : '4242 4242 4242 4242'}" maxlength="23">
          </div>
          <div class="field-row">
            <div class="field">
              <label class="label field__label" for="card-exp-month">Exp. month</label>
              <input class="input" type="number" id="card-exp-month" min="1" max="12" placeholder="MM" value="${profile && profile.card_exp_month ? esc(String(profile.card_exp_month)) : ''}" autocomplete="cc-exp-month">
            </div>
            <div class="field">
              <label class="label field__label" for="card-exp-year">Exp. year</label>
              <input class="input" type="number" id="card-exp-year" min="2024" max="2100" placeholder="YYYY" value="${profile && profile.card_exp_year ? esc(String(profile.card_exp_year)) : ''}" autocomplete="cc-exp-year">
            </div>
          </div>
          <p class="field__help" id="payment-help" role="status"></p>
          <div style="display:flex;gap:var(--space-3);flex-wrap:wrap">
            <button class="btn btn--primary" type="submit" id="payment-submit">${hasCard ? 'Edit' : 'Save card'}</button>
            ${hasCard ? '<button class="btn btn--secondary" type="button" id="clear-card">Remove card</button>' : ''}
          </div>
        </form>
      </section>`;
  }

  function favToggleInline(id, kind, title){
    const on = isFav(id);
    const name = title ? ` ${title}` : '';
    const label = on ? `Remove${name} from saved` : `Save${name}`;
    return `<button class="btn btn--secondary" type="button" data-fav="${esc(id)}" data-favkind="${esc(kind)}" aria-pressed="${on}" aria-label="${esc(label)}">
      <span aria-hidden="true">${on?'&#9829;':'&#9825;'}</span> ${on?'Saved':'Save'}</button>`;
  }

  function emptyState(title, body, actionLabel, actionId){
    return `<div class="empty">
      <h2 class="display">${esc(title)}</h2>
      <p class="muted">${esc(body)}</p>
      <button class="btn btn--secondary" type="button" id="${esc(actionId)}">${esc(actionLabel)}</button>
    </div>`;
  }
  function notFound(){
    return `<section class="section">${emptyState('Not found','That page doesn&#8217;t exist.','Back to home','nf-home')}</section>`;
  }

  /* ================= ROUTER ================= */
  const collectionState = { q:'', type:'All', year:'All' };
  const mapState = { room:null, dirIndex:0, floor:null };
  const routeState = { interests:[], galleries:[], route:null, budget:null };

  function parseHash(){
    const h = location.hash.replace(/^#\/?/, '');
    const [path, param] = h.split('/');
    return { path: path || 'home', param };
  }

  let lastRenderedRoute = null;
  let previousPath = null;

  function resetMapSession(){
    routeState.route = null;
    mapState.dirIndex = 0;
    mapState.room = null;
    mapState.floor = null;
  }

  function render(){
    closeEventDrawer();
    const { path, param } = parseHash();
    const fromPath = previousPath;
    const wasMap = fromPath === 'map';
    const isMap = path === 'map';
    // Leaving the map (or re-opening it from another tab) starts a fresh map session
    if(wasMap && !isMap){
      resetMapSession();
    } else if(isMap && fromPath && fromPath !== 'map' && fromPath !== 'route'){
      resetMapSession();
    }
    previousPath = path;

    const routeKey = param ? `${path}/${param}` : path;
    const isSameRoute = routeKey === lastRenderedRoute;
    lastRenderedRoute = routeKey;
    let html, active = path;
    const needsAuth = PROTECTED_ROUTES.has(path) && !isSignedIn();

    if(needsAuth){
      const returnHash = param ? `#/${path}/${param}` : `#/${path}`;
      html = authGateView(path, returnHash);
      active = path;
    } else switch(path){
      case 'home': html = homeView(); break;
      case 'exhibitions': html = exhibitionsView(); break;
      case 'exhibition': html = exhibitionDetailView(param); active='exhibitions'; break;
      case 'interests': html = interestsView(); break;
      case 'interest': html = interestDetailView(param ? decodeURIComponent(param) : ''); active='interests'; break;
      case 'exhibits': case 'collection': html = exhibitionsView(); active='exhibitions'; break;
      case 'exhibit': case 'artwork': html = artworkDetailView(param, fromPath); active='exhibits'; break;
      case 'map':
        if(!isSameRoute){
          const stayingOnMap = document.body.dataset.route === 'map';
          mapState.room = (param && typeof ROOMS !== 'undefined' && ROOMS[param]) ? param : null;
          if(!stayingOnMap) mapState.floor = null;
        }
        html = mapView(mapState); break;
      case 'route':
        if(!isSignedIn()){
          const fallback = (fromPath && fromPath !== 'route') ? `#/${fromPath}` : '#/map';
          location.replace(fallback);
          setTimeout(promptRouteLogin, 0);
          return;
        }
        if(param){
          const picks = decodeURIComponent(param).split(',').filter(i => INTERESTS.includes(i));
          if(picks.length){
            routeState.interests = picks.filter(i => INTERESTS.includes(i));
            routeState.galleries = picks.filter(i => ROOMS[i] && ROOMS[i].order > 0);
            routeState.route = buildRoute(routeState.interests, routeState.galleries, routeState.budget);
          }
        }
        html = routeView(routeState);
        break;
      case 'navigate': location.hash = '#/map'; return; // retired: directions now live in Map
      case 'events': html = eventsView(); break;
      case 'event':
        // Legacy deep links open the events list, then the side drawer
        location.replace('#/events');
        setTimeout(() => openEventDrawer(param), 0);
        return;
      case 'tickets': html = ticketsView(param); break;
      case 'favorites': html = favoritesView(); break;
      case 'profile': html = profileView(); break;
      default: html = notFound(); active='';
    }
    stopSpeech();
    document.querySelectorAll('body > .now-open').forEach(el => el.remove());
    view.innerHTML = html;
    const nowOpen = view.querySelector('.now-open');
    if(nowOpen) document.body.appendChild(nowOpen);
    view.classList.toggle('view--home', path === 'home');
    document.body.dataset.route = active || path || '';
    setActiveNav(active);
    setDocumentTitle(path, param, needsAuth);
    wire(path, needsAuth);
    if(!isSameRoute){
      window.scrollTo(0,0);
      view.focus({ preventScroll:true });
    }
    maybeShowWelcomeGate(path);
    maybeShowTicketsLogin(path);
  }

  function setDocumentTitle(path, param, needsAuth){
    const brand = 'Museum of Alternate Realities';
    let page = 'Home';
    if(needsAuth){
      page = 'Sign in required';
    } else switch(path){
      case 'home': page = 'Home'; break;
      case 'exhibitions': page = 'Realities'; break;
      case 'exhibition': {
        const e = byId(EXHIBITIONS, param);
        page = e ? e.title : 'Reality';
        break;
      }
      case 'interests': page = 'Interests'; break;
      case 'interest': page = param ? decodeURIComponent(param) : 'Interest'; break;
      case 'exhibit': case 'artwork': {
        const a = byId(COLLECTION, param);
        page = a ? a.title : 'Artwork';
        break;
      }
      case 'map': {
        const room = param && ROOMS[param] ? ROOMS[param].name : null;
        page = room ? `Map · ${room}` : 'Map';
        break;
      }
      case 'route': page = 'Plan a route'; break;
      case 'events': page = 'Events'; break;
      case 'tickets': page = 'Tickets'; break;
      case 'favorites': page = 'Favorites'; break;
      case 'profile': page = 'Account'; break;
      default: page = 'Not found';
    }
    document.title = `${page} · ${brand}`;
  }

  function setActiveNav(active){
    document.querySelectorAll('.topnav__link').forEach(l => {
      const r = l.getAttribute('href').replace('#/','');
      l.toggleAttribute('aria-current', r===active);
      if(r===active) l.setAttribute('aria-current','page'); else l.removeAttribute('aria-current');
    });
    document.querySelectorAll('.tabbar__item').forEach(l => {
      const r = l.getAttribute('data-route');
      if(r===active) l.setAttribute('aria-current','page'); else l.removeAttribute('aria-current');
    });
  }

  /* ================= WIRING (per view) ================= */
  function wire(path, authGated){
    // favorites toggles (any view)
    view.querySelectorAll('[data-fav]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        const id = btn.getAttribute('data-fav');
        const kind = btn.getAttribute('data-favkind');
        const nowOn = toggleFav(id, kind);
        btn.setAttribute('aria-pressed', String(nowOn));
        const currentLabel = btn.getAttribute('aria-label') || '';
        if(currentLabel){
          const bare = currentLabel.replace(/^Save\s+/,'').replace(/^Remove\s+/,'').replace(/\s+from saved$/,'');
          btn.setAttribute('aria-label', nowOn ? `Remove ${bare} from saved` : `Save ${bare}`.trim());
        }
        if(btn.classList.contains('btn')){
          btn.innerHTML = `<span aria-hidden="true">${nowOn?'&#9829;':'&#9825;'}</span> ${nowOn?'Saved':'Save'}`;
        } else {
          btn.innerHTML = nowOn?'&#9829;':'&#9825;';
        }
        const slot = btn.parentElement && btn.parentElement.querySelector('.plan-link-slot');
        if(slot){
          if(nowOn){ slot.hidden = false; }
          else { slot.hidden = true; }
        } else if(nowOn && btn.classList.contains('btn')){
          const existing = btn.parentElement && btn.parentElement.querySelector('a[href="#/favorites"]');
          if(!existing && btn.parentElement){
            const wrap = document.createElement('span');
            wrap.innerHTML = planLink();
            btn.parentElement.appendChild(wrap.firstElementChild);
          }
        }
        if(path==='favorites') render();
      });
    });

    if(authGated || path==='profile'){
      wireProfile();
      return;
    }

    if(path==='exhibits' || path==='collection') wireCollection();
    if(path==='exhibit' || path==='artwork') wireAudio();
    if(path==='map') wireMap();
    if(path==='route') wireRoute();
    if(path==='tickets') wireTickets(parseHash().param);
    if(path==='home') wireHomeScrollers();
    if(path==='home' || path==='events') wireEventCards();

    const clear = view.querySelector('#c-clear');
    if(clear) clear.addEventListener('click', ()=>{
      collectionState.q='';
      collectionState.type='All';
      collectionState.year='All';
      render();
    });
    const nf = view.querySelector('#nf-home'); if(nf) nf.addEventListener('click',()=>location.hash='#/home');
    const fx = view.querySelector('#fav-explore'); if(fx) fx.addEventListener('click',()=>location.hash='#/exhibits');
  }

  const PENDING_SIGNUP_NAME_KEY = 'museum_pending_display_name';

  function emailLocalPart(email){
    const value = String(email || '').trim();
    if(!value || !value.includes('@')) return '';
    return value.split('@')[0];
  }

  function isAutoFilledName(name, email){
    const display = String(name || '').trim();
    if(!display) return true;
    const local = emailLocalPart(email);
    return !!(local && display.toLowerCase() === local.toLowerCase());
  }

  function stashSignupName(email, name){
    const cleaned = String(name || '').trim();
    const addr = String(email || '').trim().toLowerCase();
    if(!cleaned || !addr) return;
    try {
      localStorage.setItem(PENDING_SIGNUP_NAME_KEY, JSON.stringify({ email: addr, name: cleaned }));
    } catch(_){}
  }

  function peekPendingSignupName(email){
    try {
      const raw = localStorage.getItem(PENDING_SIGNUP_NAME_KEY);
      if(!raw) return '';
      const data = JSON.parse(raw);
      const cleaned = data && String(data.name || '').trim();
      if(!cleaned) return '';
      const addr = String(email || '').trim().toLowerCase();
      if(addr && data.email && data.email !== addr) return '';
      return cleaned;
    } catch(_){
      return '';
    }
  }

  function clearPendingSignupName(){
    try { localStorage.removeItem(PENDING_SIGNUP_NAME_KEY); } catch(_){}
  }

  function signupNameFromUser(user){
    if(!user) return '';
    const meta = user.user_metadata || {};
    return String(meta.display_name || meta.name || meta.full_name || '').trim();
  }

  function accountDisplayName(profile, fallback, user){
    const email = (profile && profile.email) || (user && user.email) || '';
    const candidates = [
      peekPendingSignupName(email),
      profile && profile.display_name,
      signupNameFromUser(user),
      profile && profile.full_name
    ];
    for(const candidate of candidates){
      const name = String(candidate || '').trim();
      if(name && !isAutoFilledName(name, email)) return name;
    }
    return fallback || '';
  }

  async function syncDisplayNameFromSignup(){
    const db = window.MuseumDB;
    if(!db || !db.isSignedIn()) return;
    const user = db.getUser();
    const profile = db.getProfile();
    const email = (user && user.email) || (profile && profile.email) || '';
    const chosen = peekPendingSignupName(email) || signupNameFromUser(user);
    if(!chosen || isAutoFilledName(chosen, email)) return;
    const current = profile && String(profile.display_name || '').trim();
    if(current === chosen){
      clearPendingSignupName();
      return;
    }
    try {
      await db.updateProfile({ displayName: chosen });
      clearPendingSignupName();
    } catch(err){
      console.error('sync display name', err);
    }
  }

  function updateAccountChrome(){
    const greeting = document.getElementById('topbar-greeting');
    const signin = document.getElementById('topbar-signin');
    const signup = document.getElementById('topbar-signup');
    const menu = document.getElementById('topbar-menu');
    if(!greeting || !signin || !signup || !menu) return;
    const db = window.MuseumDB;
    if(!db || !db.isSignedIn()){
      greeting.hidden = true;
      greeting.textContent = 'Hello';
      signin.hidden = false;
      signup.hidden = false;
      menu.hidden = true;
      menu.setAttribute('aria-expanded', 'false');
      closeAccountDrawer();
      return;
    }
    const profile = db.getProfile();
    const user = db.getUser();
    const name = accountDisplayName(profile, '', user);
    greeting.textContent = name ? `Hello, ${name}` : 'Hello';
    greeting.hidden = false;
    signin.hidden = true;
    signup.hidden = true;
    menu.hidden = false;
  }

  function accountDrawerHtml(){
    const db = window.MuseumDB;
    if(!db || !db.isSignedIn()){
      return `
        <h2 class="display d-heading" id="account-drawer-title">Account</h2>
        <p class="drawer__lead">Sign in to manage your profile, tickets, and visit plan.</p>
        <div class="account-drawer__actions">
          <a class="btn btn--primary" href="#/profile" data-nav data-account-nav>Sign in</a>
        </div>`;
    }
    const profile = db.getProfile();
    const user = db.getUser();
    const name = accountDisplayName(profile, 'Member', user);
    const email = (user && user.email) || '';
    const avatarUrl = avatarDisplayUrl(profile);
    return `
      <div class="account-drawer__identity">
        <div class="account-drawer__avatar" style="background-image:url('${esc(avatarUrl)}')" aria-hidden="true"></div>
        <div>
          <h2 class="account-drawer__name" id="account-drawer-title">${esc(name)}</h2>
          ${email ? `<p class="account-drawer__email">${esc(email)}</p>` : ''}
        </div>
      </div>
      <nav class="account-drawer__nav" aria-label="Account">
        <a class="account-drawer__link" href="#/profile" data-nav data-account-nav>Account settings</a>
        <a class="account-drawer__link" href="#/tickets" data-nav data-account-nav>Tickets</a>
        <a class="account-drawer__link" href="#/route" data-nav data-account-nav>Plan a route</a>
        <a class="account-drawer__link" href="#/map" data-nav data-account-nav>Map</a>
      </nav>
      <div class="account-drawer__actions">
        <button class="btn btn--secondary" type="button" id="account-drawer-logout">Log out</button>
      </div>`;
  }

  function overlayChrome(){
    return [
      document.getElementById('site-header'),
      document.getElementById('view'),
      document.getElementById('site-footer'),
      document.getElementById('site-tabbar'),
      document.querySelector('.now-open')
    ].filter(Boolean);
  }

  function setOverlayOpen(el, open){
    if(!el) return;
    el.dataset.open = open ? 'true' : 'false';
    el.setAttribute('aria-hidden', open ? 'false' : 'true');
  }

  function syncBackgroundInert(){
    const modalOpen = modal && modal.dataset.open === 'true';
    const eventOpen = (() => {
      const d = document.getElementById('event-drawer');
      return d && d.dataset.open === 'true';
    })();
    const accountOpen = (() => {
      const d = document.getElementById('account-drawer');
      return d && d.dataset.open === 'true';
    })();
    const block = modalOpen || eventOpen || accountOpen;
    overlayChrome().forEach(node => {
      if(block) node.setAttribute('inert', '');
      else node.removeAttribute('inert');
    });
  }

  function focusableIn(container){
    if(!container) return [];
    return Array.from(container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.offsetParent !== null || el === document.activeElement);
  }

  function trapFocus(e, container){
    if(e.key !== 'Tab' || !container) return;
    const nodes = focusableIn(container);
    if(!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if(e.shiftKey && document.activeElement === first){
      e.preventDefault(); last.focus();
    } else if(!e.shiftKey && document.activeElement === last){
      e.preventDefault(); first.focus();
    }
  }

  function syncDrawerBodyLock(){
    const eventDrawer = document.getElementById('event-drawer');
    const accountDrawer = document.getElementById('account-drawer');
    const open = (eventDrawer && eventDrawer.dataset.open === 'true')
      || (accountDrawer && accountDrawer.dataset.open === 'true');
    document.body.classList.toggle('drawer-open', !!open);
    syncBackgroundInert();
  }

  function openAccountDrawer(){
    const drawer = document.getElementById('account-drawer');
    const body = document.getElementById('account-drawer-body');
    const panel = document.getElementById('account-drawer-panel');
    const menu = document.getElementById('topbar-menu');
    if(!drawer || !body) return;
    lastFocus = document.activeElement;
    closeEventDrawer();
    body.innerHTML = accountDrawerHtml();
    setOverlayOpen(drawer, true);
    if(menu){
      menu.setAttribute('aria-expanded', 'true');
      menu.setAttribute('aria-label', 'Close account menu');
    }
    syncDrawerBodyLock();

    body.querySelectorAll('[data-account-nav]').forEach(link => {
      link.addEventListener('click', () => closeAccountDrawer());
    });
    const logout = body.querySelector('#account-drawer-logout');
    if(logout){
      logout.addEventListener('click', async () => {
        const db = window.MuseumDB;
        if(!db) return;
        try {
          await db.signOut();
          closeAccountDrawer();
          updateAccountChrome();
          location.hash = '#/home';
          render();
        } catch(err){
          console.error('sign out', err);
        }
      });
    }
    const focusTarget = body.querySelector('button, [href], [tabindex]:not([tabindex="-1"])') || panel;
    if(focusTarget) focusTarget.focus({ preventScroll:true });
  }

  function closeAccountDrawer(){
    const drawer = document.getElementById('account-drawer');
    const menu = document.getElementById('topbar-menu');
    setOverlayOpen(drawer, false);
    if(menu){
      menu.setAttribute('aria-expanded', 'false');
      menu.setAttribute('aria-label', 'Open account menu');
    }
    syncDrawerBodyLock();
    if(menu && !menu.hidden) menu.focus({ preventScroll:true });
  }

  function wireAccountMenu(){
    const menu = document.getElementById('topbar-menu');
    const drawer = document.getElementById('account-drawer');
    const closeBtn = document.getElementById('account-drawer-close');
    if(menu && menu.dataset.wired !== 'true'){
      menu.dataset.wired = 'true';
      menu.addEventListener('click', () => {
        const open = drawer && drawer.dataset.open === 'true';
        if(open) closeAccountDrawer();
        else openAccountDrawer();
      });
    }
    if(closeBtn && closeBtn.dataset.wired !== 'true'){
      closeBtn.dataset.wired = 'true';
      closeBtn.addEventListener('click', closeAccountDrawer);
    }
    if(drawer && drawer.dataset.wired !== 'true'){
      drawer.dataset.wired = 'true';
      drawer.addEventListener('click', (e) => {
        if(e.target === drawer) closeAccountDrawer();
      });
    }
  }

  function wirePasswordToggles(root){
    (root || document).querySelectorAll('[data-password-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-password-toggle');
        const input = document.getElementById(id);
        if(!input) return;
        const showing = btn.getAttribute('data-visible') === 'true';
        const nextVisible = !showing;
        input.type = nextVisible ? 'text' : 'password';
        btn.setAttribute('data-visible', String(nextVisible));
        btn.setAttribute('aria-pressed', String(nextVisible));
        btn.setAttribute('aria-label', nextVisible ? 'Hide password' : 'Show password');
      });
    });
  }

  function wireProfile(){
    const db = window.MuseumDB;
    if(!db) return;

    const authForm = view.querySelector('#auth-form');
    if(authForm){
      wirePasswordToggles(authForm);
      let mode = 'signin';
      const tabs = Array.from(view.querySelectorAll('[data-auth-tab]'));
      const submit = view.querySelector('#auth-submit');
      const help = view.querySelector('#auth-help');
      const password = view.querySelector('#auth-password');
      const confirmField = view.querySelector('#confirm-password-field');
      const confirmPassword = view.querySelector('#auth-password-confirm');
      const nameField = view.querySelector('#auth-name-field');
      const nameInput = view.querySelector('#auth-name');
      const reqs = view.querySelector('#password-reqs');
      const signupRules = view.querySelector('#signup-password-rules');
      const meter = view.querySelector('#password-meter');
      const meterBar = view.querySelector('#password-meter-bar');
      const meterLabel = view.querySelector('#password-meter-label');

      function passwordChecks(pass){
        return {
          upper: /[A-Z]/.test(pass),
          number: /[0-9]/.test(pass),
          special: /[^A-Za-z0-9]/.test(pass)
        };
      }

      function requirementsMet(checks){
        return !!(checks.upper && checks.number && checks.special);
      }

      function passwordStrength(pass){
        const len = pass.length;
        const checks = passwordChecks(pass);
        const met = requirementsMet(checks);
        if(!len) return { level: '', label: '', width: '0%', met };
        if(len <= 5) return { level: 'weak', label: 'Weak', width: '33%', met };
        if(len <= 8 || !met) return { level: 'medium', label: met ? 'Medium' : 'Medium — add required characters', width: '66%', met };
        return { level: 'strong', label: 'Strong', width: '100%', met };
      }

      function resetMeter(){
        if(meterBar){
          meterBar.style.width = '0%';
          meterBar.dataset.strength = '';
        }
        if(meterLabel) meterLabel.textContent = '';
        if(reqs) reqs.querySelectorAll('[data-req]').forEach(li => li.classList.remove('is-met'));
      }

      function updatePasswordUI(){
        if(mode !== 'signup'){
          resetMeter();
          if(confirmPassword){
            confirmPassword.disabled = true;
            confirmPassword.required = false;
            confirmPassword.value = '';
          }
          return;
        }
        const pass = password ? password.value : '';
        const strength = passwordStrength(pass);
        const checks = passwordChecks(pass);
        if(reqs){
          reqs.querySelectorAll('[data-req]').forEach(li => {
            const key = li.getAttribute('data-req');
            li.classList.toggle('is-met', !!checks[key]);
          });
        }
        if(meterBar){
          meterBar.style.width = strength.width;
          meterBar.dataset.strength = strength.level;
        }
        if(meterLabel) meterLabel.textContent = strength.label;
        if(confirmPassword){
          const canConfirm = strength.met;
          confirmPassword.disabled = !canConfirm;
          confirmPassword.required = canConfirm;
          if(!canConfirm){
            confirmPassword.value = '';
            confirmPassword.placeholder = 'Password';
          } else {
            confirmPassword.placeholder = 'Password';
          }
        }
      }

      function clearAuthFields(){
        authForm.reset();
        const emailInput = view.querySelector('#auth-email');
        if(emailInput) emailInput.value = '';
        if(nameInput) nameInput.value = '';
        if(password) password.value = '';
        if(confirmPassword) confirmPassword.value = '';
        if(help) help.textContent = '';
        resetMeter();
        updatePasswordUI();
      }

      function setMode(next){
        const switching = next !== mode;
        mode = next;
        const isSignup = mode === 'signup';
        tabs.forEach(t => t.setAttribute('aria-selected', String(t.getAttribute('data-auth-tab') === mode)));
        if(password){
          password.autocomplete = isSignup ? 'new-password' : 'current-password';
          if(isSignup) password.setAttribute('minlength', '6');
          else password.removeAttribute('minlength');
        }
        if(nameField) nameField.hidden = !isSignup;
        if(nameInput) nameInput.required = isSignup;
        if(signupRules) signupRules.hidden = !isSignup;
        if(meter) meter.hidden = !isSignup;
        if(confirmField) confirmField.hidden = !isSignup;
        if(confirmPassword){
          confirmPassword.required = false;
          confirmPassword.disabled = true;
          if(!isSignup) confirmPassword.value = '';
        }
        if(submit) submit.textContent = isSignup ? 'Create account' : 'Sign in';
        const heading = view.querySelector('#auth-heading');
        if(heading) heading.textContent = isSignup ? 'Sign up' : 'Sign in';
        if(switching) clearAuthFields();
        else if(help) help.textContent = '';
        updatePasswordUI();
      }
      tabs.forEach(tab => tab.addEventListener('click', () => setMode(tab.getAttribute('data-auth-tab'))));
      if(password) password.addEventListener('input', updatePasswordUI);
      let startMode = 'signin';
      try {
        if(sessionStorage.getItem('museum:auth-intent') === 'signup') startMode = 'signup';
        sessionStorage.removeItem('museum:auth-intent');
      } catch(_){}
      setMode(startMode);

      authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if(help) help.textContent = '';
        const email = view.querySelector('#auth-email').value.trim();
        const pass = view.querySelector('#auth-password').value;
        const displayName = nameInput ? nameInput.value.trim() : '';
        if(!email || !pass){
          if(help) help.textContent = 'Email and password are required.';
          return;
        }
        if(mode === 'signup'){
          if(!displayName){
            if(help) help.textContent = 'Please enter your name.';
            return;
          }
          const checks = passwordChecks(pass);
          if(!requirementsMet(checks)){
            if(help) help.textContent = 'Password needs a capital letter, a number, and a special character.';
            return;
          }
          if(pass.length < 6){
            if(help) help.textContent = 'Password must be at least 6 characters.';
            return;
          }
          if(confirmPassword && confirmPassword.disabled){
            if(help) help.textContent = 'Meet the password requirements before confirming.';
            return;
          }
          const confirm = confirmPassword ? confirmPassword.value : '';
          if(!confirm){
            if(help) help.textContent = 'Please confirm your password.';
            return;
          }
          if(pass !== confirm){
            if(help) help.textContent = 'Passwords do not match.';
            return;
          }
        }
        if(submit) submit.disabled = true;
        try {
          if(mode === 'signup'){
            await withTopLoader(async () => {
              await db.signUp({ email, password: pass, displayName });
              stashSignupName(email, displayName);
              await syncDisplayNameFromSignup();
            });
            updateAccountChrome();
            if(db.isSignedIn()){
              if(help) help.textContent = 'Account created. You are signed in.';
              afterAuthRedirect();
            } else {
              if(help) help.textContent = 'Account created. Check your email if confirmation is required, then sign in.';
              setMode('signin');
            }
          } else {
            await withTopLoader(async () => {
              await db.signIn({ email, password: pass });
              await hydrateFavoritesFromCloud();
              await syncDisplayNameFromSignup();
            });
            updateAccountChrome();
            afterAuthRedirect();
          }
        } catch(err){
          if(help){
            const raw = String((err && (err.message || err.error_description || err.code)) || '').toLowerCase();
            const status = err && (err.status || err.statusCode);
            const invalidCreds = mode !== 'signup' && (
              status === 400 ||
              /invalid login credentials|invalid credentials|email not confirmed|user not found|wrong password|incorrect/.test(raw)
            );
            if(invalidCreds){
              help.textContent = 'Wrong email or password.';
            } else {
              help.textContent = (err && err.message) || 'Something went wrong.';
            }
          }
        } finally {
          if(submit) submit.disabled = false;
        }
      });
      return;
    }

    const profileForm = view.querySelector('#profile-form');
    if(profileForm){
      const help = view.querySelector('#profile-help');
      const submit = view.querySelector('#profile-submit');
      profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const displayName = view.querySelector('#profile-name').value.trim();
        if(!displayName){
          if(help) help.textContent = 'Display name is required.';
          return;
        }
        try {
          await db.updateProfile({
            displayName,
            fullName: view.querySelector('#profile-full-name').value.trim() || null,
            addressLine1: view.querySelector('#profile-address1').value.trim() || null,
            addressLine2: view.querySelector('#profile-address2').value.trim() || null,
            city: view.querySelector('#profile-city').value.trim() || null,
            region: view.querySelector('#profile-region').value.trim() || null,
            postalCode: view.querySelector('#profile-postal').value.trim() || null,
            country: view.querySelector('#profile-country').value.trim() || null
          });
          if(help) help.textContent = 'Profile saved.';
          if(submit) submit.textContent = 'Edit';
          updateAccountChrome();
        } catch(err){
          if(help) help.textContent = err.message || 'Could not save profile.';
        }
      });

      const fileInput = view.querySelector('#avatar-file');
      const avatarHelp = view.querySelector('#avatar-help');
      const preview = view.querySelector('#profile-avatar-preview');
      if(fileInput) fileInput.addEventListener('change', async () => {
        const file = fileInput.files && fileInput.files[0];
        if(!file) return;
        if(avatarHelp) avatarHelp.textContent = 'Uploading…';
        try {
          const profile = await db.uploadAvatar(file);
          if(preview){
            preview.style.backgroundImage = `url('${avatarDisplayUrl(profile)}')`;
          }
          if(avatarHelp) avatarHelp.textContent = 'Photo updated.';
          updateAccountChrome();
        } catch(err){
          if(avatarHelp) avatarHelp.textContent = err.message || 'Upload failed.';
        } finally {
          fileInput.value = '';
        }
      });
    }

    const paymentForm = view.querySelector('#payment-form');
    if(paymentForm){
      const help = view.querySelector('#payment-help');
      const submit = view.querySelector('#payment-submit');
      paymentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if(help) help.textContent = '';
        const cardNumber = view.querySelector('#card-number').value;
        try {
          await db.updatePaymentMethod({
            cardBrand: view.querySelector('#card-brand').value,
            cardholderName: view.querySelector('#card-name').value.trim(),
            cardNumber,
            expMonth: view.querySelector('#card-exp-month').value,
            expYear: view.querySelector('#card-exp-year').value
          });
          if(help) help.textContent = 'Card details saved.';
          if(submit) submit.textContent = 'Edit';
          render();
        } catch(err){
          if(help) help.textContent = err.message || 'Could not save card.';
        }
      });

      const clearBtn = view.querySelector('#clear-card');
      if(clearBtn) clearBtn.addEventListener('click', async () => {
        try {
          await db.updatePaymentMethod({ clear: true });
          if(help) help.textContent = 'Card removed.';
          render();
        } catch(err){
          if(help) help.textContent = err.message || 'Could not remove card.';
        }
      });
    }
  }

  function applyCollectionFilter(value){
    if(!value || value === 'all'){
      collectionState.year = 'All';
      collectionState.type = 'All';
      return;
    }
    const [kind, ...rest] = value.split(':');
    const name = rest.join(':');
    if(kind === 'year'){
      collectionState.year = name;
      collectionState.type = 'All';
    } else if(kind === 'type'){
      collectionState.type = name;
      collectionState.year = 'All';
    }
  }

  function wireCollection(){
    const search = view.querySelector('#c-search');
    if(search){
      search.addEventListener('input', () => {
        collectionState.q = search.value;
        updateCollectionResults();
      });
    }
    const filter = view.querySelector('#c-filter');
    if(filter){
      filter.addEventListener('change', () => {
        applyCollectionFilter(filter.value);
        updateCollectionResults();
      });
    }
  }
  function updateCollectionResults(){
    const items = filterCollection(collectionState);
    const box = view.querySelector('#c-results');
    box.innerHTML = collectionResultsHtml(items);
    box.querySelectorAll('[data-fav]').forEach(btn => btn.addEventListener('click',(e)=>{
      e.preventDefault(); e.stopPropagation();
      const nowOn = toggleFav(btn.getAttribute('data-fav'), btn.getAttribute('data-favkind'));
      btn.setAttribute('aria-pressed',String(nowOn)); btn.innerHTML = nowOn?'&#9829;':'&#9825;';
    }));
    const clear = box.querySelector('#c-clear');
    if(clear) clear.addEventListener('click', ()=>{
      collectionState.q='';
      collectionState.type='All';
      collectionState.year='All';
      render();
    });
  }

  function openEventDrawer(id){
    const ev = byId(EVENTS, id);
    const drawer = document.getElementById('event-drawer');
    const body = document.getElementById('event-drawer-body');
    const panel = document.getElementById('event-drawer-panel');
    if(!ev || !drawer || !body) return;
    closeAccountDrawer();
    lastFocus = document.activeElement;
    body.innerHTML = eventDrawerHtml(ev);
    setOverlayOpen(drawer, true);
    syncDrawerBodyLock();
    const buy = body.querySelector('#event-buy-ticket');
    if(buy){
      buy.addEventListener('click', () => {
        closeEventDrawer();
        startEventPurchase(buy.getAttribute('data-event-id'));
      });
    }
    const focusTarget = document.getElementById('event-drawer-close') || panel;
    if(focusTarget) focusTarget.focus({ preventScroll:true });
  }

  function closeEventDrawer(){
    const drawer = document.getElementById('event-drawer');
    if(!drawer || drawer.dataset.open !== 'true') return;
    setOverlayOpen(drawer, false);
    syncDrawerBodyLock();
    if(lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll:true });
  }

  function wireHomeScrollers(){
    view.querySelectorAll('.hscroll').forEach(wrap => {
      const track = wrap.querySelector('[data-hscroll-track]');
      const prev = wrap.querySelector('[data-hscroll-prev]');
      const next = wrap.querySelector('[data-hscroll-next]');
      if(!track) return;
      const items = Array.from(track.children);
      if(!items.length) return;
      let index = 0;

      function goTo(i){
        index = Math.max(0, Math.min(items.length - 1, i));
        const target = items[index];
        if(!target) return;
        const trackLeft = track.getBoundingClientRect().left;
        const itemLeft = target.getBoundingClientRect().left;
        track.scrollLeft += itemLeft - trackLeft;
        if(prev) prev.disabled = index <= 0;
        if(next) next.disabled = index >= items.length - 1;
      }

      if(prev) prev.addEventListener('click', () => goTo(index - 1));
      if(next) next.addEventListener('click', () => goTo(index + 1));
      track.addEventListener('keydown', (e) => {
        if(e.key === 'ArrowRight'){ e.preventDefault(); goTo(index + 1); }
        else if(e.key === 'ArrowLeft'){ e.preventDefault(); goTo(index - 1); }
        else if(e.key === 'Home'){ e.preventDefault(); goTo(0); }
        else if(e.key === 'End'){ e.preventDefault(); goTo(items.length - 1); }
      });
      goTo(0);
    });
  }

  function wireEventCards(){
    view.querySelectorAll('[data-open-event]').forEach(btn => {
      btn.addEventListener('click', () => openEventDrawer(btn.getAttribute('data-open-event')));
    });
  }

  function wireMap(){
    view.querySelectorAll('[data-floor]').forEach(btn => {
      btn.addEventListener('click', () => {
        const floor = Number(btn.getAttribute('data-floor'));
        mapState.floor = mapState.floor === floor ? null : floor;
        mapState.room = null;
        if(location.hash !== '#/map') location.hash = '#/map';
        else render();
      });
    });
    view.querySelectorAll('.room').forEach(r => {
      const selectRoom = () => {
        const id = r.getAttribute('data-room');
        const next = mapState.room === id ? null : id;
        mapState.room = next;
        const target = next ? `#/map/${next}` : '#/map';
        if(location.hash !== target) location.hash = target;
        else render();
      };
      r.addEventListener('click', selectRoom);
      r.addEventListener('keydown', (e) => {
        if(e.key === 'Enter' || e.key === ' '){
          e.preventDefault();
          selectRoom();
        }
      });
    });
    const prev = view.querySelector('#dir-prev');
    if(prev) prev.addEventListener('click', () => {
      mapState.dirIndex = Math.max(0, (mapState.dirIndex||0) - 1);
      mapState.room = null; render();
    });
    const next = view.querySelector('#dir-next');
    if(next) next.addEventListener('click', () => {
      const n = routeState.route ? routeState.route.stops.length : 0;
      mapState.dirIndex = Math.min(n-1, (mapState.dirIndex||0) + 1);
      mapState.room = null; render();
    });
    const finish = view.querySelector('#dir-finish');
    if(finish) finish.addEventListener('click', openVisitRatingModal);
  }

  function openVisitRatingModal(){
    let selected = 0;
    openModal({
      title:'Thank you',
      body:`<p class="body-lg">Thank you for visiting the Museum of Alternate Realities. We hope the other worlds stayed with you.</p>
        <div class="rating" id="visit-rating" role="radiogroup" aria-label="Rate your visit" aria-describedby="rating-hint">
          ${[1,2,3,4,5].map(n => `<button type="button" class="rating__star" role="radio" data-rating="${n}" aria-label="${n} star${n>1?'s':''}" aria-checked="false">&#9733;</button>`).join('')}
        </div>
        <p class="field__help" id="rating-hint">Choose a star rating for your visit.</p>`,
      actions:[{
        label:'Submit',
        kind:'primary',
        onClick: async () => {
          if(!selected){
            const hint = document.getElementById('rating-hint');
            if(hint) hint.textContent = 'Please select a rating before submitting.';
            return;
          }
          try { localStorage.setItem(RATING_KEY, String(selected)); } catch(e){}
          if(window.MuseumDB){
            try { await MuseumDB.saveVisitRating(selected); }
            catch(err){ console.error('rating save', err); }
          }
          closeModal();
          location.hash = '#/home';
        }
      }]
    });
    modalBody.querySelectorAll('.rating__star').forEach(star => {
      star.addEventListener('click', () => {
        selected = Number(star.getAttribute('data-rating'));
        modalBody.querySelectorAll('.rating__star').forEach(s => {
          const r = Number(s.getAttribute('data-rating'));
          const checked = r === selected;
          s.setAttribute('aria-checked', String(checked));
          s.classList.toggle('is-active', r <= selected);
          s.tabIndex = checked ? 0 : -1;
        });
        const hint = document.getElementById('rating-hint');
        if(hint) hint.textContent = `You selected ${selected} star${selected > 1 ? 's' : ''}.`;
      });
      star.addEventListener('keydown', (e) => {
        const stars = Array.from(modalBody.querySelectorAll('.rating__star'));
        const idx = stars.indexOf(star);
        let next = idx;
        if(e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(stars.length - 1, idx + 1);
        else if(e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(0, idx - 1);
        else if(e.key === 'Home') next = 0;
        else if(e.key === 'End') next = stars.length - 1;
        else return;
        e.preventDefault();
        stars[next].click();
        stars[next].focus();
      });
    });
    const firstStar = modalBody.querySelector('.rating__star');
    if(firstStar) firstStar.tabIndex = 0;
  }

  function syncRouteSelectionUI(){
    const galleries = GALLERY_CATEGORIES();
    const allOn = INTERESTS.every(i => routeState.interests.includes(i))
      && galleries.every(g => routeState.galleries.includes(g.id));
    const allBtn = view.querySelector('#route-select-all');
    if(allBtn) allBtn.setAttribute('aria-pressed', String(allOn));
    view.querySelectorAll('[data-interest]').forEach(tab => {
      tab.setAttribute('aria-pressed', String(routeState.interests.includes(tab.getAttribute('data-interest'))));
    });
    view.querySelectorAll('[data-gallery]').forEach(tab => {
      tab.setAttribute('aria-pressed', String(routeState.galleries.includes(tab.getAttribute('data-gallery'))));
    });
  }

  function wireRoute(){
    view.querySelectorAll('[data-interest]').forEach(tab => {
      tab.addEventListener('click', () => {
        const val = tab.getAttribute('data-interest');
        const i = routeState.interests.indexOf(val);
        if(i >= 0) routeState.interests.splice(i,1); else routeState.interests.push(val);
        const hint = view.querySelector('#route-hint'); if(hint) hint.textContent = '';
        syncRouteSelectionUI();
      });
    });
    view.querySelectorAll('[data-gallery]').forEach(tab => {
      tab.addEventListener('click', () => {
        const val = tab.getAttribute('data-gallery');
        const i = routeState.galleries.indexOf(val);
        if(i >= 0) routeState.galleries.splice(i,1); else routeState.galleries.push(val);
        const hint = view.querySelector('#route-hint'); if(hint) hint.textContent = '';
        syncRouteSelectionUI();
      });
    });
    const allBtn = view.querySelector('#route-select-all');
    if(allBtn) allBtn.addEventListener('click', () => {
      const galleries = GALLERY_CATEGORIES();
      const allOn = INTERESTS.every(i => routeState.interests.includes(i))
        && galleries.every(g => routeState.galleries.includes(g.id));
      if(allOn){
        routeState.interests = [];
        routeState.galleries = [];
      } else {
        routeState.interests = INTERESTS.slice();
        routeState.galleries = galleries.map(g => g.id);
      }
      const hint = view.querySelector('#route-hint'); if(hint) hint.textContent = '';
      syncRouteSelectionUI();
    });
    view.querySelectorAll('[data-budget]').forEach(tab => {
      tab.addEventListener('click', () => {
        const raw = tab.getAttribute('data-budget');
        routeState.budget = raw ? Number(raw) : null;
        view.querySelectorAll('[data-budget]').forEach(t => t.setAttribute('aria-pressed', String(t===tab)));
      });
    });
    const gen = view.querySelector('#gen-route');
    if(gen) gen.addEventListener('click', () => {
      if(!routeState.interests.length && !routeState.galleries.length){
        const hint = view.querySelector('#route-hint');
        if(hint) hint.textContent = 'Select at least one special interest or gallery.';
        return;
      }
      routeState.route = buildRoute(routeState.interests, routeState.galleries, routeState.budget);
      render();
      const res = view.querySelector('#route-result');
      if(res) res.scrollIntoView({ behavior:'smooth', block:'start' });
    });
    const nav = view.querySelector('#route-navigate');
    if(nav) nav.addEventListener('click', () => { mapState.dirIndex = 0; mapState.room = null; location.hash = '#/map'; });
    const clear = view.querySelector('#route-clear');
    if(clear) clear.addEventListener('click', () => { routeState.interests=[]; routeState.galleries=[]; routeState.route=null; render(); });
  }

  function wireTickets(step){
    if(step === 'payment'){
      wireTicketsPayment();
      return;
    }
    const form = view.querySelector('#reserve-form');
    if(!form) return;
    const q = sel => view.querySelector(sel);

    function countVal(id){
      const n = parseInt((q(id) && q(id).value) || '0', 10);
      return Number.isFinite(n) && n > 0 ? n : 0;
    }
    function fmtDate(v){
      if(!v) return '\u2014';
      const d = new Date(v + 'T00:00');
      return d.toLocaleDateString(undefined, { weekday:'short', month:'short', day:'numeric', year:'numeric' });
    }
    function renderSummary(){
      const adults = countVal('#adults');
      const kids = countVal('#kids');
      const kidsFree = countVal('#kids-free');
      const total = adults * ADULT_TICKET_PRICE + kids * KID_TICKET_PRICE;
      q('#s-date').textContent = fmtDate(q('#date').value);
      q('#s-time').textContent = q('#time').value;
      q('#s-adults').textContent = adults + ' \u00d7 $' + ADULT_TICKET_PRICE;
      q('#s-kids').textContent = kids + ' \u00d7 $' + KID_TICKET_PRICE;
      q('#s-kids-free').textContent = kidsFree + ' free';
      q('#s-total').textContent = '$' + total;
    }
    ['input','change'].forEach(evt => form.addEventListener(evt, renderSummary));
    renderSummary();

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = q('#email');
      const field = q('#email-field');
      if(!email.value.trim() || !email.checkValidity()){
        field.classList.add('field--error');
        q('#email-help').textContent = 'Enter a valid email address.';
        email.focus();
        return;
      }
      field.classList.remove('field--error');
      q('#email-help').textContent = '';

      const adults = countVal('#adults');
      const kids = countVal('#kids');
      const kidsFree = countVal('#kids-free');
      const visitors = adults + kids + kidsFree;
      if(visitors < 1){
        q('#email-help').textContent = 'Add at least one visitor.';
        field.classList.add('field--error');
        q('#adults').focus();
        return;
      }
      if(!form.reportValidity()) return;

      const details = {
        kind: 'admission',
        date: q('#date').value,
        time: q('#time').value,
        adults,
        kids,
        kidsFree,
        firstName: q('#first-name').value.trim(),
        lastName: q('#last-name').value.trim(),
        email: email.value.trim()
      };

      if(!requireAuthForPurchase({
        returnHash: '#/tickets/payment',
        pending: details,
        message: 'Sign in to buy museum admission tickets.'
      })) {
        setTicketDraft(details);
        return;
      }

      setTicketDraft(details);
      location.hash = '#/tickets/payment';
    });
  }

  function wireTicketsPayment(){
    const form = view.querySelector('#payment-checkout-form');
    if(!form) return;
    const help = view.querySelector('#pay-checkout-help');
    const q = sel => view.querySelector(sel);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const draft = getTicketDraft();
      const isEvent = !!(draft && draft.kind === 'event' && draft.eventId);
      const isAdmission = !!(draft && draft.kind !== 'event' && draft.date);
      if(!isEvent && !isAdmission){
        location.hash = '#/tickets';
        return;
      }
      if(!requireAuthForPurchase({
        returnHash: '#/tickets/payment',
        pending: draft,
        message: 'Sign in to complete your ticket purchase.'
      })) return;

      if(!form.reportValidity()) return;

      const cardNumber = String(q('#pay-card-number').value || '').replace(/\s+/g, '');
      const hasCardOnFile = !!(window.MuseumDB && MuseumDB.getProfile && MuseumDB.getProfile() && MuseumDB.getProfile().card_last4);
      if(!hasCardOnFile && cardNumber.length < 12){
        if(help) help.textContent = 'Enter a valid card number.';
        q('#pay-card-number').focus();
        return;
      }
      if(help) help.textContent = '';

      if(isAdmission && window.MuseumDB && MuseumDB.saveReservation){
        const visitors = (Number(draft.adults) || 0) + (Number(draft.kids) || 0) + (Number(draft.kidsFree) || 0);
        const totalCents = ticketDraftTotal(draft) * 100;
        const fullName = [draft.firstName, draft.lastName].filter(Boolean).join(' ');
        try {
          await MuseumDB.saveReservation({
            fullName,
            email: draft.email,
            ticketType: 'general',
            visitDate: draft.date,
            visitTime: draft.time,
            visitors,
            totalCents
          });
        } catch(err){
          console.error('reservation save', err);
          if(help) help.textContent = err.message || 'Could not complete purchase. Please try again.';
          return;
        }
      }

      runPurchaseLoading(() => {
        if(isEvent) completeEventPurchase(draft.eventId);
        else completeAdmissionPurchase(draft);
      });
    });
  }

  /* ---------- audio guide via speech synthesis ---------- */
  let utter = null;
  function stopSpeech(){ if('speechSynthesis' in window) window.speechSynthesis.cancel(); utter=null; }
  function wireAudio(){
    const btn = view.querySelector('#ag-toggle');
    const fill = view.querySelector('#ag-fill');
    if(!btn || !('speechSynthesis' in window)) return;
    const text = (view.querySelector('.prose p')||{}).textContent || '';
    btn.addEventListener('click', () => {
      if(window.speechSynthesis.speaking){
        stopSpeech(); btn.textContent='Play audio guide'; btn.setAttribute('aria-pressed','false');
        if(fill) fill.style.right='100%';
        return;
      }
      utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.98; utter.pitch = 1;
      utter.onboundary = (ev) => { if(fill && text.length) fill.style.right = (100 - (ev.charIndex/text.length*100)) + '%'; };
      utter.onend = () => { btn.textContent='Play audio guide'; btn.setAttribute('aria-pressed','false'); if(fill) fill.style.right='0%'; };
      window.speechSynthesis.speak(utter);
      btn.textContent='Stop'; btn.setAttribute('aria-pressed','true');
    });
  }

  /* ================= MODAL ================= */
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalActions = document.getElementById('modal-actions');
  const modalPanel = document.getElementById('modal-panel');
  const WELCOME_KEY = 'museum:welcome-seen';
  let lastFocus = null;
  let welcomeGateOpen = false;
  let modalLocked = false;
  let modalOnClose = null;

  function unlockModal(){
    modalLocked = false;
    const closeBtn = document.getElementById('modal-close');
    if(closeBtn) closeBtn.hidden = false;
  }

  function clearModalOnClose(){
    modalOnClose = null;
  }

  function markWelcomeSeen(){
    try { sessionStorage.setItem(WELCOME_KEY, '1'); } catch(e) {}
  }

  function hasSeenWelcome(){
    try { return sessionStorage.getItem(WELCOME_KEY) === '1'; }
    catch(e){ return false; }
  }

  function maybeShowWelcomeGate(path){
    if(path !== 'home') return;
    if(isSignedIn() || hasSeenWelcome() || welcomeGateOpen) return;
    if(modal.dataset.open === 'true') return;
    welcomeGateOpen = true;
    openModal({
      title:'Welcome',
      body:`<p class="body-lg">Sign in to buy tickets, join events, and save your visit plan — or continue browsing the museum.</p>`,
      actions:[
        {
          label:'Sign in',
          kind:'primary',
          onClick:() => {
            markWelcomeSeen();
            welcomeGateOpen = false;
            closeModal();
            goToSignIn('#/home');
          }
        },
        {
          label:'Continue browsing',
          kind:'secondary',
          onClick:() => {
            markWelcomeSeen();
            welcomeGateOpen = false;
            closeModal();
          }
        }
      ]
    });
  }

  function focusableInModal(){
    return Array.from(modalPanel.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.offsetParent !== null || el === document.activeElement);
  }

  function openModal({title, body, actions, hideTitle, locked, centered, onClose}){
    lastFocus = document.activeElement;
    modalLocked = !!locked;
    modalOnClose = typeof onClose === 'function' ? onClose : null;
    modalTitle.textContent = title || '';
    modalTitle.hidden = !!hideTitle;
    modalPanel.classList.toggle('modal--ticket', !!hideTitle);
    modalPanel.classList.toggle('modal--loading', !!locked);
    modalPanel.classList.toggle('modal--centered', !!centered);
    const closeBtn = document.getElementById('modal-close');
    if(closeBtn) closeBtn.hidden = !!locked;
    if(hideTitle){
      modalPanel.setAttribute('aria-labelledby', 'ticket-pass-heading');
    } else {
      modalPanel.setAttribute('aria-labelledby', 'modal-title');
    }
    modalBody.innerHTML = body || '';
    modalActions.innerHTML = '';
    (actions||[]).forEach(a => {
      const b = document.createElement('button');
      b.className = 'btn btn--' + (a.kind||'secondary');
      b.type = 'button'; b.textContent = a.label;
      b.addEventListener('click', a.onClick);
      modalActions.appendChild(b);
    });
    setOverlayOpen(modal, true);
    syncBackgroundInert();
    if(!locked && closeBtn) closeBtn.focus();
    else if(locked && modalPanel) modalPanel.focus({ preventScroll:true });
  }
  function closeModal(){
    if(modalLocked) return;
    const afterClose = modalOnClose;
    modalOnClose = null;
    setOverlayOpen(modal, false);
    syncBackgroundInert();
    modalTitle.hidden = false;
    modalTitle.classList.remove('modal__title--center');
    modalPanel.classList.remove('modal--ticket');
    modalPanel.classList.remove('modal--loading');
    modalPanel.classList.remove('modal--centered');
    const closeBtn = document.getElementById('modal-close');
    if(closeBtn) closeBtn.hidden = false;
    modalPanel.setAttribute('aria-labelledby', 'modal-title');
    if(welcomeGateOpen){
      markWelcomeSeen();
      welcomeGateOpen = false;
    }
    if(lastFocus && lastFocus.focus) lastFocus.focus();
    if(afterClose) afterClose();
  }
  document.getElementById('modal-close').addEventListener('click', closeModal);
  modal.addEventListener('click', (e)=>{ if(e.target===modal) closeModal(); });

  const eventDrawer = document.getElementById('event-drawer');
  const eventDrawerClose = document.getElementById('event-drawer-close');
  if(eventDrawerClose) eventDrawerClose.addEventListener('click', closeEventDrawer);
  if(eventDrawer) eventDrawer.addEventListener('click', (e)=>{ if(e.target===eventDrawer) closeEventDrawer(); });

  document.addEventListener('keydown', (e)=>{
    const accountDrawerEl = document.getElementById('account-drawer');
    const accountPanel = document.getElementById('account-drawer-panel');
    if(accountDrawerEl && accountDrawerEl.dataset.open === 'true'){
      if(e.key === 'Escape'){ closeAccountDrawer(); return; }
      trapFocus(e, accountPanel);
      return;
    }
    if(eventDrawer && eventDrawer.dataset.open === 'true'){
      if(e.key === 'Escape'){ closeEventDrawer(); return; }
      trapFocus(e, document.getElementById('event-drawer-panel'));
      return;
    }
    if(modal.dataset.open !== 'true') return;
    if(e.key === 'Escape'){ closeModal(); return; }
    trapFocus(e, modalPanel);
  });

  /* ================= INIT ================= */
  const signupLink = document.getElementById('topbar-signup');
  if(signupLink){
    signupLink.addEventListener('click', () => {
      try { sessionStorage.setItem('museum:auth-intent', 'signup'); } catch(_){}
    });
  }
  const signinLink = document.getElementById('topbar-signin');
  if(signinLink){
    signinLink.addEventListener('click', () => {
      try { sessionStorage.removeItem('museum:auth-intent'); } catch(_){}
    });
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href="#/route"], a[href^="#/route/"]');
    if(!link) return;
    if(isSignedIn()) return;
    e.preventDefault();
    e.stopPropagation();
    promptRouteLogin();
  }, true);

  const skipLink = document.querySelector('.skip-link');
  if(skipLink){
    skipLink.addEventListener('click', (e) => {
      e.preventDefault();
      const main = document.getElementById('view');
      if(!main) return;
      main.focus({ preventScroll:false });
      main.scrollIntoView({ block:'start' });
    });
  }

  window.addEventListener('hashchange', render);
  // Hash routers need #/home — empty or bare "#" would leave the view blank / unknown
  if(!location.hash || location.hash === '#' || location.hash === '#/'){
    location.replace('#/home');
  }

  async function boot(){
    if(window.MuseumDB){
      await MuseumDB.init();
      MuseumDB.onAuthChange(() => {
        syncDisplayNameFromSignup().finally(() => {
          updateAccountChrome();
          const path = parseHash().path;
          if(path === 'profile' || PROTECTED_ROUTES.has(path)) render();
        });
      });
      await hydrateFavoritesFromCloud();
    }
    updateAccountChrome();
    wireAccountMenu();
    render();
  }
  boot();
})();
