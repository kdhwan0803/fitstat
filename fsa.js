/* FITSTAT visit statistics (browser side). Written to /fsa.js by analytics.mjs and loaded on every page.
   Sent: a page address rebuilt from a fixed list of path shapes, the referring site's domain, a product number,
         the event names listed in MAP below with their fixed words (which filter, which sort, shipping on or off), and for a
         store button what the button itself carries: product number, name, brand, category, material, the price and unit
         price and rank shown at that moment, the store host name, whether the link is an affiliate link, and where it was.
   Never sent: answers or typed values of any form, weight, health or allergy answers, what a recommendation showed,
         search words, target prices, budgets and daily amounts, which items were avoided or which sugar limit was picked,
         the part of the address after "?" or "#", shared links.
   Opt-in: until the visitor allows statistics in this browser (the question at the bottom of the page, or the button on
   /privacy/), nothing is loaded from Google, nothing is sent and no cookie is made. Events that happen before that are dropped.
   Also nothing on any host other than HOST, when the browser sends Global Privacy Control or Do Not Track, or after the
   visitor refused. On other hosts, after allowing, the events are only kept in memory (fitstatStats.log). */
(function () {
  'use strict';
  var w = window, d = document, loc = w.location;
  if (w.fitstatStats) return;
  var ID = 'G-G7JJ1NJSBP', HOST = 'fitstat.kr', ORIGIN = 'https://' + HOST, DAYS = +'395', NOTFOUND = '페이지를 찾을 수 없습니다 | FITSTAT';
  var SHAPE = /^\/(?:(?:brand|compare|creatine|guide|privacy|product|protein|recommend)\/(?:[a-z0-9-]{1,40}\/)?)?$/;
  // 'yes2' = allowed in this browser under the wording of 2026-12-31 (store clicks with product details, feature use). 'no' = refused.
  // With the price alerts on, and again with the home hero on, the build writes a later version here (see analytics.mjs), because events were added to the list.
  // Nothing saved, or the older 'yes' that was given for a shorter list = not answered yet: the question is shown again and nothing is sent meanwhile.
  var KEY = 'fitstat2.stats', YES = 'yes5';
  var FILTERS = ['type', 'brand', 'size2kg', 'sugar', 'avoid', 'search'], PLACES = ['home_rank', 'home_detail', 'home_compare', 'home_stack', 'product_page', 'recommend'], HERO = ['matcha', 'choco', 'berry', 'vanilla', 'creatine'];
  var VIEWS = {
    home: ['/', 'FITSTAT 홈'], protein: ['/app/protein', 'FITSTAT 앱 · 프로틴 랭킹'], creatine: ['/app/creatine', 'FITSTAT 앱 · 크레아틴 랭킹'],
    'compare-protein': ['/app/compare-protein', 'FITSTAT 앱 · 프로틴 가격 비교'], 'compare-creatine': ['/app/compare-creatine', 'FITSTAT 앱 · 크레아틴 가격 비교'],
    sns: ['/app/sns', 'FITSTAT 앱 · SNS용 이미지'], compare: ['/app/compare', 'FITSTAT 앱 · 가격 비교']
  };
  var on = false, loaded = false, ready = false, pending = [], mem = '', log = [], page = { path: null, url: '', title: '' }, first = true, lastItem = null, openItem = null, once = {}, lastFilter = '', ran = {}, seen = {};

  // mem holds the answer for this page only, when the browser would not save it.
  function choice() { if (mem) return mem; try { var v = w.localStorage.getItem(KEY); return v === YES ? 'yes' : v === 'no' ? 'no' : ''; } catch (e) { return ''; } }
  // '' = statistics are sent. Any other value = nothing leaves this browser. 'ask' = the visitor has not answered yet.
  function why() {
    if (navigator.globalPrivacyControl === true) return 'gpc';
    if (navigator.doNotTrack === '1' || w.doNotTrack === '1') return 'dnt';
    var c = choice();
    if (c === 'no') return 'visitor-off';
    if (c !== 'yes') return 'ask';
    if (loc.hostname !== HOST) return 'other-host';
    return '';
  }
  function counting() { var r = why(); return r === '' || r === 'other-host'; }

  // ---- what may leave the page
  function cleanPath(p) { p = String(p || '/').replace(/index\.html$/, ''); return SHAPE.test(p) ? p : '/other'; }
  function staticPath() { return d.title === NOTFOUND ? '/404' : cleanPath(loc.pathname); }
  function referrer() {
    try {
      if (!d.referrer) return '';
      var u = new URL(d.referrer);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
      return u.hostname === loc.hostname ? ORIGIN + cleanPath(u.pathname) : u.protocol + '//' + u.hostname + '/';
    } catch (e) { return ''; }
  }
  // Campaign tags are the only part of the query that is kept, and only in this strict form.
  function campaign() {
    var out = [], q;
    try { q = new URLSearchParams(loc.search); } catch (e) { return ''; }
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { var v = q.get(k); if (v && /^[A-Za-z0-9_.-]{1,40}$/.test(v)) out.push(k + '=' + v); });
    return out.length ? '?' + out.join('&') : '';
  }
  function itemId(v) { v = String(v); return /^\d{1,5}$/.test(v) ? v : null; }
  // Only fixed words and product facts written by the site pass these. Nothing a visitor typed goes through them.
  function cat2(v) { return v === 'protein' || v === 'creatine' ? v : undefined; }
  function pathCat() { var m = /^\/(?:app\/)?(protein|creatine)(?:\/|$)/.exec(page.path || ''); return m ? m[1] : undefined; }
  function word(v) { v = String(v == null ? '' : v); return /^[0-9A-Za-z\uAC00-\uD7A3 .%+-]{1,24}$/.test(v) ? v : undefined; }
  function text(v, n) { v = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return v ? v.slice(0, n) : undefined; }
  function whole(v) { return /^\d{1,9}$/.test(String(v)) ? +v : undefined; }

  function send(name, params) {
    if (!counting()) return;
    var p = { page_location: page.url }, k;
    for (k in params || {}) if (params[k] != null && params[k] !== '') p[k] = params[k];
    log.push({ name: name, params: p }); if (log.length > 80) log.shift();
    emit(['event', name, p]);
  }
  // Calls reach the tag only after it has finished starting (see start). Until then they wait here, in order.
  function emit(args) {
    if (!on) return;
    if (ready) w.gtag.apply(null, args); else if (pending.length < 60) pending.push(args);
  }
  function pageView(path, title) {
    if (path === page.path || !counting()) return;
    var ref = first ? referrer() : page.url;
    page = { path: path, url: ORIGIN + path, title: String(title || '').slice(0, 120) };
    lastItem = null; lastFilter = ''; ran = {};
    emit(['set', { page_location: page.url, page_title: page.title, page_referrer: ref }]);
    send('page_view', { page_location: page.url + (first ? campaign() : ''), page_title: page.title, page_referrer: ref });
    first = false;
  }
  function viewItem(id, name) {
    id = itemId(id); if (!id) return;
    openItem = id;
    if (lastItem === id) return;
    lastItem = id;
    var it = { item_id: id }; if (name) it.item_name = String(name).slice(0, 100);
    send('view_item', { items: [it] });
  }
  function appName(id) { try { return products[+id].name; } catch (e) { return ''; } }

  // ---- start and stop
  function start() {
    if (on || why() !== '') return;
    on = true;
    if (loaded) { w['ga-disable-' + ID] = !ready; return; }   // switched off and on again in the same page: the tag is already there
    loaded = true;
    // The Google tag sends a page view of its own while it starts, with the raw address (query string included), and
    // send_page_view:false does not stop it. So sending stays blocked until the tag reports that it has started;
    // that first page view is dropped, and the rebuilt one below is the only one that leaves.
    w['ga-disable-' + ID] = true;
    w.dataLayer = w.dataLayer || [];
    w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
    w.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    w.gtag('js', new Date());
    w.gtag('config', ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, cookie_expires: DAYS * 86400, cookie_flags: 'SameSite=Lax;Secure' });
    // The tag answers this callback once it has gone through everything before it, its own first page view included.
    w.gtag('event', 'fsa_started', { event_callback: release });
    var s = d.createElement('script'); s.async = true;
    s.onload = function () { setTimeout(release, 3000); };   // in case the callback never comes
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID; d.head.appendChild(s);
  }
  function release() {
    if (ready) return;
    ready = true;
    if (!on) return;
    w['ga-disable-' + ID] = false;
    var q = pending; pending = [];
    q.forEach(function (a) { w.gtag.apply(null, a); });
  }
  function dropCookies() {
    var names = ['_ga', '_ga_' + ID.replace(/^G-/, '')], doms = ['', '; domain=' + loc.hostname, '; domain=.' + loc.hostname];
    names.forEach(function (n) { doms.forEach(function (dm) { try { d.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + dm; } catch (e) {} }); });
  }
  // choose(true) allows statistics in this browser and counts from the page that is open now. choose(false) refuses or
  // withdraws: sending stops, what was waiting is thrown away and the cookies are removed. Returns false when the answer could not be saved.
  function choose(yes) {
    var saved = true, v = yes ? 'yes' : 'no';
    try { w.localStorage.setItem(KEY, yes ? YES : 'no'); mem = ''; } catch (e) { saved = false; mem = v; }
    unask();
    if (yes) { start(); begin(); }
    else { on = false; pending = []; w['ga-disable-' + ID] = true; dropCookies(); }
    return saved;
  }
  // The page that is open now: one page view, and the product when it is a product page or an opened product on the home app.
  function begin() {
    if (!counting()) return;
    var np = nowPath(), m, h1, pop = d.getElementById('pop');
    page.path = null; lastItem = null;
    pageView(np[0], np[1]);
    askPush();
    if ((m = /^\/product\/(\d{1,5})\/$/.exec(page.path || ''))) { h1 = d.querySelector('h1'); viewItem(m[1], h1 ? h1.textContent : ''); }
    if (pop && pop.open && (m = /^#item-(\d{1,5})$/.exec(loc.hash))) viewItem(m[1], appName(m[1]));   // a product opened by its own link before this file ran
  }

  // ---- arrived by pressing a price alert. The address alone (?src=push) proves nothing: a reload, a bookmark or a shared link carries it too.
  // So the service worker is asked. It remembers for one minute, in memory, that an alert was pressed, and confirms it once.
  function askPush() {
    if (once.po || !counting() || !/(?:^|[?&])src=push(?:&|$)/.test(loc.search)) return;
    try {
      if (!('serviceWorker' in navigator) || !w.MessageChannel) return;
      once.po = 1;
      navigator.serviceWorker.ready.then(function (reg) {
        if (!reg || !reg.active) return;
        var ch = new w.MessageChannel();
        ch.port1.onmessage = function (e) { var m = e.data; if (m && m.fitstat === 'opened' && m.ok === true) send('alert_open'); };
        reg.active.postMessage({ fitstat: 'opened?' }, [ch.port2]);
      }).catch(function () {});
    } catch (e) {}
  }
  // A page that was already open and is brought forward by an alert is told so by the service worker.
  function listenPush() {
    try { if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { var m = e.data; if (m && m.fitstat === 'opened' && m.ok === true && m.front === 1) send('alert_open'); }); } catch (e) {}
  }

  // ---- pages
  function nowPath() {
    var p = staticPath(), v = d.body && d.body.dataset ? d.body.dataset.view : '';
    if (p === '/' && v === 'compare') { try { v = cat === 'creatine' || cat === 'protein' ? 'compare-' + cat : v; } catch (e) {} }   // the app keeps the category beside the view
    if (p === '/' && v) return VIEWS[v] || ['/app/other', 'FITSTAT 앱'];
    return [p, p === '/404' ? 'FITSTAT 404' : d.title];
  }

  // ---- events from the pages. The home app and the recommend page call window.fitstatTrack(name, data).
  var MAP = {
    view: function (x) { if (staticPath() !== '/') return; var v = VIEWS[x && x.view] || ['/app/other', 'FITSTAT 앱']; pageView(v[0], v[1]); },
    detail: function (x) { viewItem(x && x.id, appName(x && x.id)); },
    fav: function (x) { var id = itemId(x && x.id); if (id && x.on === true) send('add_to_wishlist', { items: [{ item_id: id }] }); },
    goal: function (x) { var id = itemId(x && x.id); if (id) send('goal_save', { item_id: id }); },   // the amount is never passed in
    rec_start: function () { if (!once.rs && counting()) { once.rs = 1; send('recommend_start'); } },
    rec_done: function () { if (!once.rd && counting()) { once.rd = 1; send('recommend_complete'); } },
    // Feature use. A filter is reported by its kind; a chosen word goes along only for material, brand and the 2 kg box.
    // What was avoided, the sugar limit and the search words are never passed in. Typing in the search box counts once until another filter is used.
    filter: function (x) {
      var k = FILTERS.indexOf(x && x.k) >= 0 ? x.k : null, p, key;
      if (!k) return;
      p = { filter: k, item_category: cat2(x.c) || pathCat() };
      if (k === 'type' || k === 'brand' || k === 'size2kg') p.filter_choice = word(x.v);
      key = k + '|' + (p.filter_choice || '');
      if (key === lastFilter) return;
      lastFilter = key; send('filter_use', p);
    },
    sort: function (x) { var v = x && (x.v === 'pay' || x.v === 'unit') ? x.v : null; if (v) send('sort_change', { sort: v, item_category: cat2(x.c) || pathCat() }); },
    ship: function (x) { if (x && typeof x.on === 'boolean') send('shipping_toggle', { shipping: x.on ? 'included' : 'excluded' }); },
    // Once for each time the tool is opened. The amounts, daily use and chosen products are never passed in.
    budget_run: function (x) { var c = cat2(x && x.c), k = 'b' + c; if (!c || ran[k]) return; ran[k] = 1; send('budget_recommend', { item_category: c }); },
    stack_run: function () { if (ran.s) return; ran.s = 1; send('stack_calculate'); },
    // Price-fall push: the product number and which kind of rule. The target amount and the push address are never passed in.
    // push_seen: the request button of a product that can be asked for was at least half on screen (once for a product in one page).
    // push_try: the button was pressed. push_no: the browser did not give the permission.
    // push_on: the server accepted it. alert_subscribe = a product this browser did not have; alert_subscribe_update = its rule was replaced.
    push_seen: function (x) { var id = itemId(x && x.id); if (id && !seen[id] && counting()) { seen[id] = 1; send('alert_offer_view', { item_id: id }); } },
    push_try: function (x) { var id = itemId(x && x.id), m = x && (x.mode === 'target' || x.mode === 'pct5' || x.mode === 'pct10') ? x.mode : null; if (id && m) send('alert_subscribe_click', { item_id: id, alert_rule: m }); },
    push_no: function (x) { var id = itemId(x && x.id); if (id) send('alert_subscribe_blocked', { item_id: id }); },
    push_on: function (x) { var id = itemId(x && x.id), m = x && (x.mode === 'target' || x.mode === 'pct5' || x.mode === 'pct10') ? x.mode : null; if (id && m) send(x.fresh === false ? 'alert_subscribe_update' : 'alert_subscribe', { item_id: id, alert_rule: m }); },
    push_off: function (x) { var id = itemId(x && x.id); if (id) send('alert_unsubscribe', { item_id: id }); },
    // Home first screen. hero_cta: one of its two buttons was pressed. hero_theme: the visitor picked a background theme by hand
    // (theme button, swipe or arrow key). The change that runs by itself every few seconds is never passed in.
    hero_cta: function (x) { var to = x && (x.to === 'recommend' || x.to === 'compare') ? x.to : null; if (to) send('hero_cta_click', { hero_cta: to, hero_theme: HERO.indexOf(x.v) >= 0 ? x.v : undefined }); },
    hero_theme: function (x) { var v = x && HERO.indexOf(x.v) >= 0 ? x.v : null, by = x && (x.by === 'button' || x.by === 'swipe' || x.by === 'key') ? x.by : undefined; if (v) send('hero_theme_select', { hero_theme: v, method: by }); }
  };
  w.fitstatTrack = function (name, data) { try { if (MAP.hasOwnProperty(name)) MAP[name](data || {}); } catch (e) {} };

  // ---- store buttons. A store button is a link that carries data-fsid (written by the pages) or a Coupang Partners link.
  // Sent: the store's host name and the product facts on the button. Never the link itself.
  function clickItem(a) {
    var m, c, b;
    if ((m = /^\/product\/(\d{1,5})\/$/.exec(page.path || ''))) return m[1];
    if (a.closest('#pop')) return openItem;
    if ((c = a.closest('.rcard')) && (b = c.querySelector('h3 a')) && (m = /\/product\/(\d{1,5})\/$/.exec(b.getAttribute('href') || ''))) return m[1];
    if ((c = a.closest('[data-id]'))) return itemId(c.getAttribute('data-id'));
    if (a.parentElement && (b = a.parentElement.querySelector('button[onclick^="detail("]')) && (m = /^detail\((\d{1,5})\)/.exec(b.getAttribute('onclick')))) return m[1];
    return null;
  }
  function onClick(ev) {
    try {
      if (ev.type === 'auxclick' && ev.button !== 1) return;
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null, u;
      if (!a || a.target !== '_blank') return;
      u = new URL(a.href);
      if (!/^https?:$/.test(u.protocol) || u.hostname === loc.hostname) return;
      var partner = /(^|\.)coupang\.com$/.test(u.hostname), g = function (k) { return a.getAttribute('data-fs' + k); };
      // label sources, shipping policies and reference links are not store buttons
      if (!partner && g('id') == null) return;
      var where = PLACES.indexOf(g('w')) >= 0 ? g('w') : a.closest('#pop') ? 'home_detail' : /^\/product\//.test(page.path || '') ? 'product_page' : page.path === '/recommend/' ? 'recommend' : /^\/app\/compare/.test(page.path || '') ? 'home_compare' : /^\/(app\/|$)/.test(page.path || '') ? 'home_rank' : 'other';
      var c = cat2(g('c')), aff = partner || g('a') === '1';
      send('store_click', { store: partner ? 'coupang' : u.hostname.replace(/^www\./, '').slice(0, 60), link_type: aff ? 'partner' : 'official', affiliate: aff ? 'yes' : 'no',
        item_id: itemId(g('id')) || clickItem(a), item_name: text(g('n'), 100), item_brand: text(g('b'), 40), item_category: c, material: g('t') === '크레아틴' ? '일반 모노' : text(g('t'), 20),
        rank: whole(g('r')), price: whole(g('p')), unit_price: whole(g('u')), unit_basis: c === 'protein' ? 'protein_25g' : c === 'creatine' ? 'creatine_5g' : undefined,
        price_basis: g('k') === 'ship' ? 'with_shipping' : g('k') === 'item' ? 'item_only' : undefined, currency: 'KRW', placement: where });
    } catch (e) {}
  }

  // ---- the question. It stays until the visitor answers; the page works as usual behind it and nothing is sent meanwhile.
  var askBox = null, askGap = null;
  function mk(tag, css, text) { var e = d.createElement(tag); if (css) e.setAttribute('style', css); if (text) e.textContent = text; return e; }
  // Sits above the home app's bottom tab bar when that bar is fixed to the bottom, and leaves room so the end of the page can still be read.
  function place() {
    if (!askBox) return;
    var lift = 0, nav, r;
    try { nav = d.querySelector('.bnav'); if (nav && w.getComputedStyle(nav).position === 'fixed') { r = nav.getBoundingClientRect(); if (r.height > 0 && r.bottom >= w.innerHeight - 2) lift = r.height; } } catch (e) {}
    askBox.style.bottom = Math.round(lift + 10) + 'px';
    askGap.style.height = ((askBox.offsetHeight || 0) + 20) + 'px';
  }
  function ask() {
    if (askBox || why() !== 'ask' || staticPath() === '/privacy/' || !d.body) return;
    var B = 'flex:1 1 0;min-height:42px;margin:0;padding:6px 12px;border:0;border-radius:10px;background:#141810;color:#fff;font:inherit;font-weight:700;cursor:pointer';
    askBox = mk('div', 'position:fixed;left:50%;transform:translateX(-50%);bottom:10px;z-index:9;box-sizing:border-box;width:calc(100% - 20px);max-width:520px;margin:0;padding:12px 14px;border:1px solid #d9ddd3;border-radius:16px;background:#fff;color:#141810;box-shadow:0 8px 28px rgba(20,24,16,.2);font-size:14px;font-weight:400;line-height:1.5;word-break:keep-all;text-align:left');
    askBox.id = 'fsaask'; askBox.setAttribute('role', 'region'); askBox.setAttribute('aria-label', '방문 통계 허용 선택');
    var t = mk('p', 'margin:0 0 4px;font-size:15px;font-weight:800', '방문 통계를 내도 될까요?');
    var p = mk('p', 'margin:0 0 10px', '본 화면, 누른 판매처 버튼과 그 상품, 쓴 기능(필터·정렬 등)을 Google Analytics로 세요. 입력한 값은 보내지 않고, 허용 전에는 아무것도 보내지 않아요. ');
    var a = mk('a', 'color:inherit;font-weight:700;text-decoration:underline', '자세히'); a.setAttribute('href', '/privacy/');
    var row = mk('div', 'display:flex;gap:8px'), no = mk('button', B, '허용 안 함'), yes = mk('button', B, '허용');
    no.setAttribute('type', 'button'); yes.setAttribute('type', 'button');
    no.addEventListener('click', function () { choose(false); }); yes.addEventListener('click', function () { choose(true); });
    p.appendChild(a); row.appendChild(no); row.appendChild(yes); askBox.appendChild(t); askBox.appendChild(p); askBox.appendChild(row);
    askGap = mk('div', 'height:0'); askGap.setAttribute('aria-hidden', 'true');
    d.body.appendChild(askGap); d.body.appendChild(askBox);
    place(); w.addEventListener('resize', place);
  }
  function unask() {
    [askBox, askGap].forEach(function (e) { if (e && e.parentNode) e.parentNode.removeChild(e); });
    askBox = askGap = null;
  }

  // ---- the button on /privacy/
  var TEXT = {
    '': '이 브라우저는 방문 통계를 허용했어요. 지금 보내고 있습니다.',
    ask: '아직 선택하지 않았어요. 허용하기 전에는 아무것도 보내지 않습니다.',
    'visitor-off': '이 브라우저는 방문 통계를 허용하지 않았어요. 아무것도 보내지 않습니다.',
    gpc: '브라우저가 "개인정보 보호 신호(GPC)"를 보내고 있어서 묻지 않고, 방문 통계를 보내지 않아요.',
    dnt: '브라우저가 "추적 안 함" 신호를 보내고 있어서 묻지 않고, 방문 통계를 보내지 않아요.',
    'other-host': '허용했지만, 이 주소는 미리보기라서 방문 통계를 보내지 않아요.'
  };
  function wire() {
    var b = d.getElementById('statsw'), s = d.getElementById('statss');
    if (!b || !s) return;
    function allowed() { var r = why(); return r === '' || r === 'other-host'; }
    function paint(note) {
      var r = why();
      s.textContent = TEXT[r] + (note || '');
      b.hidden = r === 'gpc' || r === 'dnt';
      b.textContent = allowed() ? '방문 통계 허용 거두기' : '방문 통계 허용하기';
    }
    b.addEventListener('click', function () { var saved = choose(!allowed()); paint(saved ? '' : ' 브라우저가 저장을 막아서, 이 화면을 닫으면 선택이 지워져요.'); });
    paint();
  }

  w.fitstatStats = { id: ID, why: why, choose: choose, log: log };
  if (why() !== '') w['ga-disable-' + ID] = true;
  start(); begin(); listenPush();
  var pop0 = d.getElementById('pop');
  if (pop0) pop0.addEventListener('close', function () { lastItem = null; openItem = null; ran = {}; });
  d.addEventListener('click', onClick, true);
  d.addEventListener('auxclick', onClick, true);
  wire(); ask();
})();
