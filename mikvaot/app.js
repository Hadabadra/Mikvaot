/* מקוואות — מדריך מעשי (מיקום, שעות, טלפון). אין בו הלכות; לשאלות — רב הקהילה ואחראית המקווה. */
(function () {
  'use strict';
  const VERSION = '3.6.2';   // מתעדכן ע״י tools/bump.py; tools/validate_data.py מוודא שתואם ל-manifest
  const REPO = 'https://github.com/Hadabadra/Mikvaot';
  const O = window.Otzaria, hasOtz = !!(O && O.call);
  const $ = s => document.querySelector(s);
  const call = async (m, p) => { if (!hasOtz) return { success: false }; try { const r = await O.call(m, p || {}); return r && typeof r === 'object' && 'success' in r ? r : { success: true, data: r }; } catch (e) { return { success: false, error: e }; } };

  let DATA = window.MIKVAOT_DATA;
  const TYPE = { women: 'נשים', men: 'גברים', kelim: 'כלים', unknown: 'מקווה' };
  const ORDER = ['women', 'men', 'kelim', 'unknown'];
  const ACC = { partial: 'נגישות חלקית', basic: 'נגישות בסיסית', full: 'נגישות מלאה', 'full-lift': 'נגישות מלאה כולל מנוף' };
  // view: home | city | favs ; q = חיפוש חופשי
  const state = { view: 'home', city: '', type: '', acc: false, withHours: false, q: '', favs: [], recent: [], online: false, pos: null, rail: true, region: 'il', tab: 'list', mapSel: null, mine: [] };

  // ── עזרים ──
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toLowerCase().replace(/[֑-ׇ"'׳״`’\-–—,.()]/g, ' ').replace(/קריית/g, 'קרית').replace(/יי/g, 'י').replace(/וו/g, 'ו').replace(/\s+/g, ' ').trim();
  // קיצורי ערים נפוצים → שם מלא (לפני הנרמול, כי הנרמול מוחק גרשיים ומקפים)
  const Q = '["״\'׳]';
  const ALIASES = [['י', 'ם', 'ירושלים', '[-־–"״\'׳]'], ['ב', 'ב', 'בני ברק'], ['ת', 'א', 'תל אביב'], ['פ', 'ת', 'פתח תקווה'], ['ב', 'ש', 'באר שבע'], ['ר', 'ג', 'רמת גן'], ['ר', 'ל', 'ראשון לציון'], ['ק', 'ש', 'קרית שמונה'], ['ק', 'ג', 'קרית גת']]
    .map(([a, b, full, sep]) => [new RegExp('(^|\\s)' + a + (sep || Q) + b + '(?=\\s|$)', 'g'), full]);
  const expand = s => ALIASES.reduce((t, [re, full]) => t.replace(re, '$1' + full), String(s || ''));
  const words = () => norm(expand(state.q)).split(' ').filter(Boolean);
  function hl(text) {
    const t = esc(text), w = words().filter(x => x.length > 1).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return w.length ? t.replace(new RegExp('(' + w.join('|') + ')', 'gi'), '<mark>$1</mark>') : t;
  }
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2800); }
  async function copy(text, label) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e2) {} ta.remove();
    }
    toast(ok ? (label || 'הועתק') + ': ' + text : 'ההעתקה נכשלה');
  }
  async function confirmExternal(url) {
    if (!/^https?:/i.test(url)) return true;
    let host = url; try { host = new URL(url).hostname || url; } catch (e) {}
    const c = await call('ui.showConfirm', { title: 'קישור לאתר חיצוני', content: 'הקישור מוביל אל "' + host + '", מחוץ לתוסף. לפתוח אותו בדפדפן המערכת?' });
    if (!c || !c.success || !c.data) return true;   // אין חלון אישור זמין: ממשיכים לפתוח
    return c.data.confirmed === true;
  }
  async function openExternal(url) {
    if (!state.online) return toast('אוצריא במצב מנותק: קישורים חיצוניים כבויים');
    if (!(await confirmExternal(url))) return;
    const r = await call('app.openUrl', { url });
    if (r.success && r.data !== false) return;
    copy(url, 'הקישור הועתק');
  }
  function dist(a, b, c, d) { const R = 6371, r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r;
    const h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
  const kmText = d => d < 1 ? Math.round(d * 1000) + ' מ\'' : d.toFixed(d < 10 ? 1 : 0) + ' ק"מ';

  // ── ערכת צבעים ──
  const kebab = s => s.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
  function applyTheme(t) {
    if (!t) return;
    const root = document.documentElement.style, cs = t.colorScheme || {};
    Object.keys(cs).forEach(k => root.setProperty('--color-' + kebab(k), cs[k]));
    document.documentElement.dataset.theme = t.mode === 'dark' ? 'dark' : 'light';
  }

  // ── נתונים לפי עיר ──
  let byCity = new Map(), cityNames = [];
  function index() {
    // 2.1.0: "מקווה משלי" — רשומות אישיות (storage 'mine') מצטרפות לרשימה; נשמרות רק במחשב הזה
    DATA.items = DATA.items.filter(i => !i.mine).concat(state.mine || []);
    byCity = new Map();
    DATA.items.forEach(it => { if (!byCity.has(it.city)) byCity.set(it.city, []); byCity.get(it.city).push(it); });
    regionCities();
  }
  const isAbroad = c => !!(DATA.cities[c] || {}).country;
  function regionCities() {
    const ab = state.region === 'abroad';
    cityNames = [...byCity.keys()].filter(c => isAbroad(c) === ab)
      .sort((a, b) => ab ? ((DATA.cities[a].country || '').localeCompare(DATA.cities[b].country || '', 'he') || a.localeCompare(b)) : a.localeCompare(b, 'he'));
  }
  const regionItems = () => DATA.items.filter(it => isAbroad(it.city) === (state.region === 'abroad'));
  const counts = arr => ORDER.map(t => [t, arr.filter(i => i.type === t).length]).filter(x => x[1]);
  const countText = arr => counts(arr).map(([t, n]) => `${n} ${t === 'unknown' ? 'ללא סוג' : TYPE[t]}`).join(' · ');

  // ── שמירה ──
  const save = (k, v) => call('storage.set', { key: k, value: v });
  function saveView() {
    const v = { view: state.view, city: state.city, type: state.type, acc: state.acc, withHours: state.withHours, rail: state.rail, region: state.region, tab: state.tab };
    save('view', v);
    call('plugin.setRestoreState', { state: Object.assign({ q: state.q, scroll: $('#list').scrollTop }, v) });
  }

  // ── סינון ──
  const hasHours = it => !!(it.hours || it.summer || it.winter);
  function pass(it) {
    if (state.type && it.type !== state.type) return false;
    if (state.acc && !ACC[it.acc]) return false;
    if (state.withHours && !hasHours(it)) return false;
    return true;
  }
  function matchQ(it) {
    const w = words(); if (!w.length) return true;
    const hay = norm([it.city, it.hood, it.address, it.name].join(' '));
    return w.every(x => hay.includes(x));
  }

  // 1.9.0 (בקשה ב׳): אייקונים מונוכרום בסגנון אוצריא / הגשר (Fluent, קו דק) — כל אייקון מתאים לפעולה שלו
  const IC = {
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11zM12 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ext: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-8.5 8.5M18 14v5H5V6h5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    nav: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 20 4l-7.5 16-2-6.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8h11v12H8zM5 15V5a1 1 0 0 1 1-1h9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    gov: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5 12 4l9 5.5M4.5 9.5h15M6 12v6M10 12v6M14 12v6M18 12v6M3 20h18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h12l-2 4 2 4H5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7L9.6 9z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5l2.6.4 1.3 4-1.9 1.5a11 11 0 0 0 6 6l1.5-1.9 4 1.3.4 2.6c-.2 1.5-1.6 2.6-3.1 2.6A15.6 15.6 0 0 1 4 6.6C4 5.1 5.1 3.7 6.6 3.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    dl: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    print: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V4h10v5M7 17H5V9h14v8h-2M7 14h10v6H7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7L9.6 9z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>'
  };
  // ── כרטיס מקווה ──
  function phoneRow(k, p) {
    if (!p) return '';
    return `<div class="row"><span class="k">${k}</span><span class="phone">${esc(p)}</span><button class="mini" data-copy="${esc(p)}" title="העתקת המספר">${IC.copy}העתק</button></div>`;
  }
  // #70: מקווה בלי שם — הכתובת לא משמשת כשם (בכרטיס, במפה, בתצוגה המקדימה ובייצוא); מופיעה פעם אחת, כשורת כתובת
  const nameOf = it => it.name || it.hood || '';
  function card(it, withCity) {
    const fav = state.favs.includes(it.id);
    const title = it.name ? (/^(מקו+ה|mikv)/i.test(it.name) ? it.name : 'מקווה ' + it.name) : (it.hood || (it.type === 'unknown' ? 'מקווה' : 'מקווה ' + TYPE[it.type]));   // #70: בלי שם — הכתובת לא מוצגת ככותרת וגם כשורת משנה
    const sub = [it.name && it.hood, it.address !== it.name && it.address, withCity && it.city + (isAbroad(it.city) && !it.city.includes(DATA.cities[it.city].country) ? ', ' + DATA.cities[it.city].country : '')].filter(Boolean).join(' · ');
    const hours = [it.hours, it.winter && 'חורף: ' + it.winter, it.summer && 'קיץ: ' + it.summer].filter(Boolean).join(' · ');
    const d = state.pos && it.lat ? dist(state.pos.lat, state.pos.lon, it.lat, it.lon) : null;
    const src = [it.srcName, ...(it.also || [])].filter(Boolean).join(', ');
    return `<article class="card${it.closed ? ' closed' : ''}" data-id="${esc(it.id)}">
      <div class="card-head"><div class="card-title">${hl(title)}<small>${hl(sub)}${d != null ? ' · ' + kmText(d) + ' ממך' : ''}</small></div>
        <span class="badge ${it.type}">${TYPE[it.type] || 'מקווה'}</span>${it.mine ? '<span class="badge mine">שלי</span>' : ''}${it.closed ? '<span class="badge warn">סגור לפי המקור</span>' : ''}</div>
      ${phoneRow('טלפון', it.phone)}${phoneRow('אחראי/ת', it.contact)}
      ${hours ? `<div class="row"><span class="k">שעות</span><span${it.lang === 'en' ? ' dir="ltr" lang="en"' : ''}>${esc(hours)}</span></div>` : '<div class="row"><span class="k">שעות</span><span class="lang">לא פורסמו — יש לברר בטלפון</span></div>'}
      ${it.note ? `<div class="row"><span class="k">הערה</span><span>${esc(it.note)}</span></div>` : ''}
      ${ACC[it.acc] ? `<div class="row"><span class="k">נגישות</span><span>${ACC[it.acc]}</span></div>` : ''}
      <div class="card-foot">
        ${it.lat != null ? `<button class="mini" data-act="mapview" title="מציג את המקווה בלשונית המפה של התוסף (בלי אינטרנט)">${IC.pin}במפת התוסף</button>` : ''}
        ${state.online ? `<button class="mini" data-act="map" title="פותח את Google Maps בדפדפן — אתר חיצוני">${IC.ext}Google Maps</button><button class="mini" data-act="waze" title="פותח ניווט ב-Waze בדפדפן — אתר חיצוני">${IC.nav}ניווט Waze</button>` : ''}
        <button class="mini" data-act="copyAddr">${IC.copy}העתקת כתובת</button>
        <button class="mini" data-act="remind">${IC.bell}תזכורת / יומן</button>
        ${isAbroad(it.city) && abroadOrgs(DATA.cities[it.city].country).length ? `<button class="mini" data-act="rabb">${IC.gov}הרבנות באזור</button>` : ''}
        ${it.mine ? `<button class="mini" data-act="mineEdit">עריכה</button><button class="mini" data-act="mineDel">מחיקה</button><button class="mini" data-act="mineSend" title="שליחת הפרטים למפתחת כדי שיתווספו לכולם">שליחה לכולם</button>` : `<button class="mini" data-act="report">${IC.flag}דיווח על טעות</button>`}
        <button class="mini star" data-act="fav" aria-pressed="${fav}" title="${fav ? 'הסרה מהמועדפים' : 'הוספה למועדפים'}" aria-label="מועדף">${fav ? IC.starFill : IC.star}</button>
      </div>
      <div class="src">מקור: ${esc(src)} · נבדק ${esc((it.checked || '').split('-').reverse().join('.'))}${it.lang === 'en' ? ' · הפרטים במקור באנגלית' : ''}</div>
    </article>`;
  }
  function sortItems(arr) {
    if (state.pos) return arr.slice().sort((a, b) => (a.lat ? dist(state.pos.lat, state.pos.lon, a.lat, a.lon) : 1e9) - (b.lat ? dist(state.pos.lat, state.pos.lon, b.lat, b.lon) : 1e9));
    return arr.slice().sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || (a.hood || '').localeCompare(b.hood || '', 'he') || (a.address || '').localeCompare(b.address || '', 'he'));
  }
  function councilLine(c) {
    const co = (DATA.cities[c] || {}).council;
    return co ? `${esc(co.name)}${co.phone ? ' · <span class="phone">' + esc(co.phone) + '</span> <button class="mini" data-copy="' + esc(co.phone) + '">העתק</button>' : ''}${co.extra ? ' · ' + esc(co.extra) : ''}${co.url ? ' · ' + linkBtns(co.url) : ''}` : '';
  }

  // ── בתי דין ורבנויות בחו"ל (1.3.0, #2): גם בדף הבית של חו"ל ובדף עיר, לא רק בחלון הארגונים ──
  const ORG_CO = { 'אנגליה': 'בריטניה', 'ארה"ב': 'ארצות הברית', 'Deutschland': 'גרמניה', 'United States Of America': 'ארצות הברית' };
  const orgCountry = o => { const k = o.name.split(/,| —/)[0].trim(); return ORG_CO[k] || k; };
  const coNorm = c => ORG_CO[c] || c;
  const abroadOrgs = co => (DATA.orgs || []).filter(o => o.kind === 'abroad' && (!co || orgCountry(o) === coNorm(co)));
  const orgRow = it => `<div class="org"><div class="nm">${esc(it.name)}${it.note || it.address ? `<small>${esc([it.address, it.note].filter(Boolean).join(' · '))}</small>` : ''}</div>
      ${it.phone ? `<span class="phone">${esc(it.phone)}</span><button class="mini" data-copy="${esc(it.phone)}">העתק</button>` : ''}
      ${it.email ? `<span class="phone">${esc(it.email)}</span><button class="mini" data-copy="${esc(it.email)}">העתק</button>` : ''}
      ${it.url && state.online ? linkBtns(it.url) : ''}</div>`;
  // 1.8.0 (בקשה ג׳ 04.11): הרבנויות כבר לא חלק מרשימת המקוואות. כל מקווה בחו"ל מקושר לרשות הרבנית של הארץ שלו (כפתור "הרבנות באזור" בכרטיס),
  // ובדף עיר יש כפתור קטן אחד. הרשימה המלאה נשארת בכפתור "ארגונים" שבסרגל העליון.
  function rabbDialog(co) {
    const L = abroadOrgs(co);
    dialog('הרבנות באזור · ' + coNorm(co), `<p class="src">בתי דין ורבנויות ב${esc(coNorm(co))}, מתוך רשימת בתי הדין המוכרים. טלפון ואימייל מהמקורות הרשמיים. לשאלות על מקווה — הרב המקומי.</p>${L.map(orgRow).join('') || '<p>לא נמצאו.</p>'}`);
  }
  const rabbBtn = co => abroadOrgs(co).length ? `<button class="btn text" data-rabb="${esc(co)}">הרבנות באזור · ${abroadOrgs(co).length}</button>` : '';

  // ── מסכים ──
  function homeView() {
    const cardC = c => { const arr = byCity.get(c); return `<button class="city-card" data-city="${esc(c)}"><strong>${esc(c)}</strong><span>${arr.length} מקוואות · ${countText(arr)}</span></button>`; };
    const recent = state.recent.filter(c => byCity.has(c)).slice(0, 6);
    const big = cityNames.slice().sort((a, b) => byCity.get(b).length - byCity.get(a).length);
    const ab = state.region === 'abroad', n = regionItems().length;
    if (ab) {
      const byC = new Map(); big.forEach(c => { const k = DATA.cities[c].country; if (!byC.has(k)) byC.set(k, []); byC.get(k).push(c); });
      const countries = [...byC.keys()].sort((a, b) => byC.get(b).reduce((s, c) => s + byCity.get(c).length, 0) - byC.get(a).reduce((s, c) => s + byCity.get(c).length, 0));
      return `<div class="hero"><div class="grow"><h2>מקוואות בחו"ל</h2><p>${n} מקוואות ב-${cityNames.length} ערים ב-${countries.length} מדינות, מתוך מאגר ארגון טהרת המשפחה (הפרטים באנגלית כמו במקור). <img class="src-logo" src="mikvah-org-logo.png" alt="mikvah.org"></p></div>
        <button class="btn tonal" id="heroLoc">המיקום שלי</button></div>
        ${countries.map(k => `<div class="section-title">${esc(k)} · ${byC.get(k).reduce((s, c) => s + byCity.get(c).length, 0)}</div><div class="city-grid">${byC.get(k).map(cardC).join('')}</div>`).join('')}`;
    }
    return `<div class="hero"><div class="grow"><h2>מקוואות בארץ</h2>
      <p>${n} מקוואות ב-${cityNames.length} ערים. בחרו עיר מהרשימה, חפשו רחוב או שכונה, או לחצו "המיקום שלי".</p></div>
      <button class="btn tonal" id="heroLoc">המיקום שלי</button></div>
      ${recent.length ? `<div class="section-title">נצפו לאחרונה</div><div class="city-grid">${recent.map(cardC).join('')}</div>` : ''}
      <div class="section-title">כל הערים (לפי מספר מקוואות)</div><div class="city-grid">${big.map(cardC).join('')}</div>`;
  }
  function cityView(c) {
    const all = byCity.get(c) || [], list = sortItems(all.filter(pass));
    let html = `<div class="hero"><div class="grow"><h2>${esc(c)}</h2><p>${all.length} מקוואות · ${countText(all)}${councilLine(c) ? '<br>' + councilLine(c) : ''}</p></div>
      <button class="btn ${state.favs.includes('city:' + c) ? 'tonal' : 'text'}" data-favcity="${esc(c)}">${state.favs.includes('city:' + c) ? IC.starFill + ' במועדפים' : IC.star + ' הוספה למועדפים'}</button></div>`;
    html = html.replace('</div>\n      <button class="btn', `</div><button class="btn text" data-mineadd="${esc(c)}">+ מקווה משלי</button>\n      <button class="btn`);
    if (isAbroad(c)) html = html.replace('</div>\n      <button class="btn', '</div>' + rabbBtn(DATA.cities[c].country) + '\n      <button class="btn');
    if (state.pos) html += `<div class="section-title">ממוין לפי מרחק ממך</div>` + list.map(i => card(i)).join('');
    else for (const t of ORDER) { const g = list.filter(i => i.type === t); if (g.length) html += `<div class="section-title">${t === 'unknown' ? 'מקוואות שסוגם לא צוין במקור' : 'מקוואות ' + TYPE[t]} · ${g.length}</div>` + g.map(i => card(i)).join(''); }
    if (!list.length) html += `<div class="empty">אין מקוואות שמתאימים לסינון. נקו את הסינון למעלה.</div>`;
    return html;
  }
  function searchView() {
    const cities = [...byCity.keys()].filter(c => words().every(w => norm(c + ' ' + ((DATA.cities[c] || {}).country || '')).includes(w)));
    const list = sortItems(DATA.items.filter(it => pass(it) && matchQ(it))).slice(0, 300);
    if (!cities.length && !list.length) return `<div class="empty">לא נמצא "${esc(state.q)}". אפשר לחפש עיר, שכונה, רחוב או שם מקווה.<br>מקווה חסר? <button class="mini" data-mineadd="">הוספת מקווה משלי</button> או "אודות" ← "דיווח על מקווה חסר".</div>`;
    return `<div class="hero"><div class="grow"><h2>תוצאות עבור "${esc(state.q.trim())}"</h2><p>${cities.length} ערים · ${list.length} מקוואות</p></div></div>
      ${cities.length ? `<div class="section-title">ערים</div><div class="city-grid">${cities.map(c => `<button class="city-card" data-city="${esc(c)}"><strong>${hl(c)}</strong><span>${byCity.get(c).length} מקוואות</span></button>`).join('')}</div>` : ''}
      ${list.length ? '<div class="section-title">מקוואות</div>' + list.map(i => card(i, true)).join('') : ''}`;
  }
  function favView() {
    const cities = state.favs.filter(f => f.startsWith('city:')).map(f => f.slice(5)).filter(c => byCity.has(c));
    const list = DATA.items.filter(it => state.favs.includes(it.id) && pass(it));
    if (!cities.length && !list.length) return `<div class="empty">אין עדיין מועדפים. לחצו על הכוכב בכרטיס מקווה או בדף עיר.</div>`;
    return `<div class="hero"><div class="grow"><h2>מועדפים</h2></div></div>
      ${cities.length ? `<div class="section-title">ערים</div><div class="city-grid">${cities.map(c => `<button class="city-card" data-city="${esc(c)}"><strong>${esc(c)}</strong><span>${byCity.get(c).length} מקוואות</span></button>`).join('')}</div>` : ''}
      ${list.length ? '<div class="section-title">מקוואות</div>' + sortItems(list).map(i => card(i, true)).join('') : ''}`;
  }

  function renderRail() {
    const f = norm(expand($('#cityFilter').value));
    const item = c => `<button class="city-item" data-city="${esc(c)}" aria-current="${state.view === 'city' && state.city === c && !state.q}"><span class="name">${esc(c)}</span><span class="n">${byCity.get(c).length}</span></button>`;
    const favC = state.favs.filter(x => x.startsWith('city:')).map(x => x.slice(5)).filter(c => byCity.has(c) && (!f || norm(c).includes(f)));
    const list = cityNames.filter(c => !f || norm(c + ' ' + ((DATA.cities[c] || {}).country || '')).includes(f));
    let body = '', lastCo = null;
    for (const c of list) { const co = (DATA.cities[c] || {}).country; if (co && co !== lastCo) { body += `<div class="rail-label">${esc(co)}</div>`; lastCo = co; } body += item(c); }
    $('#cityList').innerHTML = (favC.length ? '<div class="rail-label">מועדפים</div>' + favC.map(item).join('') + '<div class="rail-sep"></div>' : '') + (body || '<div class="rail-label">לא נמצאה עיר</div>');
    document.querySelectorAll('#region .seg-b').forEach(b => b.setAttribute('aria-selected', String(b.dataset.region === state.region)));
    $('#btnHome').setAttribute('aria-current', String(state.view === 'home' && !state.q));
  }
  function render(keepScroll) {
    renderRail();
    const main = $('#list');
    const filtersOn = state.q || state.view !== 'home';
    $('.filters').hidden = !filtersOn;
    if (state.q.trim()) { main.innerHTML = searchView(); $('#crumb').textContent = 'חיפוש'; }
    else if (state.view === 'city' && byCity.has(state.city)) { main.innerHTML = cityView(state.city); $('#crumb').textContent = state.city; }
    else if (state.view === 'favs') { main.innerHTML = favView(); $('#crumb').textContent = 'מועדפים'; }
    else { state.view = 'home'; main.innerHTML = homeView(); $('#crumb').textContent = 'כל הערים'; }
    $('#printHead').textContent = 'מקוואות — ' + $('#crumb').textContent + (state.type ? ' · ' + TYPE[state.type] : '');
    $('#printFoot').innerHTML = printFootHTML();
    document.querySelectorAll('#types .chip').forEach(b => b.setAttribute('aria-selected', String(b.dataset.type === state.type)));
    $('#accOnly').checked = state.acc; $('#hoursOnly').checked = state.withHours;
    $('#btnFav').setAttribute('aria-pressed', String(state.view === 'favs'));
    $('.shell').classList.toggle('rail-hidden', !state.rail);
    if (!keepScroll) main.scrollTop = 0;
    dayTimes();
    showTab();
  }

  // ── ניווט ──
  function goCity(c) {
    const r = isAbroad(c) ? 'abroad' : 'il'; if (r !== state.region) { state.region = r; regionCities(); }
    state.view = 'city'; state.city = c; state.q = ''; $('#q').value = '';
    state.mapSel = null;
    state.recent = [c, ...state.recent.filter(x => x !== c)].slice(0, 8); save('recent', state.recent);
    $('.shell').classList.remove('rail-open');
    render(); saveView();
  }
  function goHome() { state.view = 'home'; state.city = ''; state.q = ''; $('#q').value = ''; render(); saveView(); }

  // ── זמני היום מלוח השנה של אוצריא (שקיעה/צאת הכוכבים בעיר הנבחרת) ──
  let calCities = null, lastDay = null;
  async function dayTimes() {
    const bar = $('#daybar');
    const city = state.view === 'city' ? state.city : '';
    if (city === lastDay) return; lastDay = city;
    if (!hasOtz) return;
    if (!calCities) { const r = await call('calendar.getCities'); calCities = r.success && Array.isArray(r.data) ? r.data : []; }
    let p = {};
    const nc = norm(city.split('-')[0]);
    const m = city && calCities.find(c => c.inIsrael !== false && norm(c.name) === nc) || city && calCities.find(c => c.inIsrael !== false && norm(c.name).startsWith(nc));
    const cc = DATA.cities[city];
    if (m) p = { city: m.name };
    else if (cc && cc.lat) p = { lat: cc.lat, lng: cc.lon, timezone: 'Asia/Jerusalem', inIsrael: true };
    const r = await call('calendar.getDailyTimes', p);
    if (!r.success || !r.data) { bar.hidden = true; return; }
    const d = r.data, part = [d.sunset && `שקיעה <b>${esc(d.sunset)}</b>`, d.tzet && `צאת הכוכבים <b>${esc(d.tzet)}</b>`].filter(Boolean);
    bar.innerHTML = part.length ? `היום${city ? ' ב' + esc(city) : ' (העיר שבלוח השנה)'}: ` + part.join(' · ') + ' <span>(לפי לוח השנה של אוצריא)</span>' : '';
    bar.hidden = !part.length;
  }

  // 2.1.0: כשאין גשר "אחת שאלתי" — העיר שנבחרה בלוח השנה של אוצריא (הגדרות ← לוח שנה)
  async function calendarCityPos() {
    try {
      const s = await call('settings.get', { key: 'key-selected-city' });
      const name = s && s.success && typeof s.data === 'string' ? s.data : '';
      if (!name) return null;
      const r = await call('calendar.getCities');
      const c = (r && r.success && Array.isArray(r.data) ? r.data : []).find(x => x.name === name);
      return c && c.lat != null ? { name, lat: +c.lat, lon: +(c.lng != null ? c.lng : c.lon) } : null;
    } catch (e) { return null; }
  }
  // ── מיקום: גשר "אחת שאלתי" ← העיר בלוח השנה ← המכשיר ──
  async function locate() {
    const B = window.MIKVE_BRIDGE;
    toast('מאתר מיקום…');
    let pos = null;
    try { if (B && await B.available()) { const l = await B.location(); if (l && l.latitude != null) pos = { lat: l.latitude, lon: l.longitude }; else if (l && l.lat != null) pos = { lat: l.lat, lon: l.lon ?? l.lng }; } } catch (e) {}
    let how = '';
    if (!pos) { const cc = await calendarCityPos(); if (cc) { pos = { lat: cc.lat, lon: cc.lon }; how = cc.name; } }
    if (!pos && navigator.geolocation) pos = await new Promise(res => navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lon: p.coords.longitude }), () => res(null), { timeout: 8000 }));
    if (!pos) { toast('לא התקבל מיקום. התקינו את הגשר "אחת שאלתי", בחרו עיר בלוח השנה של אוצריא, או בחרו עיר מהרשימה.'); return; }
    state.pos = pos;
    // המקווה הקרוב ביותר קובע את העיר
    let best = null, bd = 1e9;
    for (const it of DATA.items) if (it.lat) { const d = dist(pos.lat, pos.lon, it.lat, it.lon); if (d < bd) { bd = d; best = it.city; } }
    for (const [c, v] of Object.entries(DATA.cities)) if (v.lat) { const d = dist(pos.lat, pos.lon, v.lat, v.lon); if (d < bd) { bd = d; best = c; } }
    if (!best) return;
    goCity(best);
    toast((how ? `לפי העיר בלוח השנה של אוצריא (${how}) — ` : '') + (bd > 25 ? `הקרוב ביותר במאגר: ${best} (כ-${Math.round(bd)} ק"מ)` : `נפתחה ${best} — ממוין לפי מרחק ממך`));
  }

  // ── לחיצות ──
  document.addEventListener('click', async e => {
    const aot = e.target.closest('[data-aotoggle]');
    if (aot) { const w = aot.parentElement, body = w.querySelector('.ao-body'), o = body.hidden; body.hidden = !o; w.classList.toggle('open', o); aot.setAttribute('aria-expanded', o); aot.textContent = (o ? '▾' : '▸') + aot.textContent.slice(1); return; }
    const cityBtn = e.target.closest('[data-city]'); if (cityBtn) return goCity(cityBtn.dataset.city);
    const ma = e.target.closest('[data-mineadd]'); if (ma) return mineDialog(null, ma.dataset.mineadd);
    const fc = e.target.closest('[data-favcity]');
    if (fc) { const k = 'city:' + fc.dataset.favcity; state.favs = state.favs.includes(k) ? state.favs.filter(x => x !== k) : [...state.favs, k]; save('favs', state.favs); return render(true); }
    if (e.target.id === 'heroLoc') return locate();
    const op = e.target.closest('[data-open]'); if (op) return openExternal(op.dataset.open);
    const cp = e.target.closest('[data-copy]'); if (cp) return copy(cp.dataset.copy, /^https?:/.test(cp.dataset.copy) ? 'הקישור הועתק' : 'הועתק');
    const rb = e.target.closest('[data-rabb]'); if (rb) return rabbDialog(rb.dataset.rabb);
    const pv = e.target.closest('#preview [data-pv]'); if (pv) return previewAct(pv.dataset.pv);
    const b = e.target.closest('.card [data-act]');
    // 1.8.0 (בקשה ד׳): לחיצה על כרטיס (לא על כפתור) פותחת תצוגה מקדימה גדולה בצד
    if (!b) { const c = e.target.closest('#list .card'); if (c && !e.target.closest('button, a, input, .phone')) openPreview(c.dataset.id); return; }
    const it = DATA.items.find(x => x.id === b.closest('.card').dataset.id); if (!it) return;
    const addr = `${it.address}, ${it.city}`;
    if (b.dataset.act === 'copyAddr') copy(addr, 'הכתובת הועתקה');
    else if (b.dataset.act === 'map') openExternal(it.lat ? `https://www.google.com/maps/search/?api=1&query=${it.lat},${it.lon}` : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('מקווה ' + addr));
    else if (b.dataset.act === 'waze') openExternal(it.lat ? `https://waze.com/ul?ll=${it.lat},${it.lon}&navigate=yes` : 'https://waze.com/ul?q=' + encodeURIComponent(addr));
    else if (b.dataset.act === 'fav') { state.favs = state.favs.includes(it.id) ? state.favs.filter(x => x !== it.id) : [...state.favs, it.id]; save('favs', state.favs); render(true); }
    else if (b.dataset.act === 'mapview') { state.mapSel = it.id; state.tab = 'map'; showTab(); saveView(); }
    else if (b.dataset.act === 'report') reportChoice(it);
    else if (b.dataset.act === 'mineEdit') mineDialog(it);
    else if (b.dataset.act === 'mineDel') mineDelete(it);
    else if (b.dataset.act === 'mineSend') reportChoice(it);
    else if (b.dataset.act === 'rabb') rabbDialog(DATA.cities[it.city].country);
    else if (b.dataset.act === 'remind') remindDialog(it);
  });
  const srcNorm = t => (t || '').replace(/[^\u05d0-\u05eaA-Za-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  async function openSrc(q, ref) {
    if (!hasOtz) { toast(q + ' ' + ref); return; }
    for (const qq of q.split('|')) {
      const l = await call('library.findBooks', { query: qq, limit: 30 });
      const w = srcNorm(qq).split(' ');
      const m = (l.success ? l.data || [] : []).filter(x => { const t = ' ' + srcNorm(x.title) + ' '; return w.every(y => t.includes(' ' + y + ' ')); })
        .sort((a, b) => srcNorm(a.title).length - srcNorm(b.title).length)[0];
      if (m) { const r = await call('reader.openBookAtRef', { bookId: m.bookId, ref, highlight: true }); if (r.success && r.data !== false) return; }
    }
    const r = await call('reader.openSearchTab', { query: q.split('|')[0] + ' ' + ref });
    if (!r.success) toast('לא נמצא בספרייה: ' + q + ' ' + ref);
  }
  // 2.1.0: הלכות טבילה וטבילת כלים — מקורות בלבד, נפתחים בספריית אוצריא. התוסף אינו פוסק הלכה.
  const HAL = [
    ['טבילת כלים', [['שולחן ערוך יורה דעה, סימן קכ', 'שולחן ערוך יורה דעה', 'קכ'], ['קיצור שולחן ערוך, סימן לז', 'קיצור שולחן ערוך', 'לז']]],
    ['טבילה', [['שולחן ערוך יורה דעה, סימן קצח', 'שולחן ערוך יורה דעה', 'קצח'], ['שולחן ערוך יורה דעה, סימן קצט', 'שולחן ערוך יורה דעה', 'קצט'],
      ['שולחן ערוך יורה דעה, סימן ר', 'שולחן ערוך יורה דעה', 'ר'], ['שולחן ערוך יורה דעה, סימן רא', 'שולחן ערוך יורה דעה', 'רא'], ['שולחן ערוך יורה דעה, סימן רב', 'שולחן ערוך יורה דעה', 'רב'],
      ['קיצור שולחן ערוך — חיפוש "טבילה" בספרייה', 'קיצור שולחן ערוך', '', 'search']]]
  ];
  function halDialog() {
    dialog('הלכות — מקורות', `<p>מקורות ההלכות נפתחים כאן בספריית אוצריא. התוסף אינו פוסק הלכה: לכל שאלה למעשה — לרב, ובמקווה — לאחראית המקווה.</p>
      ${HAL.map(([t, l]) => `<h3>${esc(t)}</h3><div class="hal-list">${l.map(([n, q, r, k], i) => `<button class="btn tonal" data-hal="${esc(q)}" data-ref="${esc(r)}"${k ? ' data-kind="search"' : ''}>${esc(n)}</button>`).join('')}</div>`).join('')}
      <p class="lang">יורחב אחרי קבלת חומר מורחב יותר.</p><div class="btns"><button class="btn tonal" id="backInfo">סגירה</button></div>`);
  }
  // 2.1.0: שמירת הייצוא כקובץ טקסט ("שמירה בשם" של אוצריא, fs.beginBinaryWrite)
  async function saveText(text, name) {
    const blob = new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' });
    if (!hasOtz) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.txt'; a.click(); return; }
    const b = await call('fs.beginBinaryWrite', { purpose: 'user-file', expectedSize: blob.size });
    if (!b.success) return toast('לא ניתן לשמור קובץ בגרסת אוצריא הזו — אפשר להעתיק');
    try { const put = await fetch(b.data.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: blob }); if (!put.ok) throw 0; } catch (e) { return toast('השמירה נכשלה'); }
    const r = await call('fs.commitUserFileWrite', { writeToken: b.data.writeToken, suggestedName: name, extension: 'txt', title: 'שמירת רשימת המקוואות' });
    if (r.success && r.data && !r.data.cancelled) toast('נשמר: ' + (r.data.name || name + '.txt'));
  }
  // ── 2.1.0: הוספת מקווה משלי ──
  function mineDialog(it, city) {
    it = it || { type: 'women', city: city || state.city || '' };
    const cities = [...new Set(Object.keys(DATA.cities).concat([...byCity.keys()]))].sort((a, b) => a.localeCompare(b, 'he'));
    const f = (k, l, ph) => `<label class="mf"><span>${l}</span><input id="mi-${k}" value="${esc(it[k] || '')}" placeholder="${esc(ph || '')}"${k === 'city' ? ' list="mi-cities"' : ''}></label>`;
    dialog(it.mine ? 'עריכת מקווה משלי' : 'הוספת מקווה משלי', `<p class="lang">רשומה אישית: נשמרת רק במחשב הזה ומופיעה ברשימה, בחיפוש, במועדפים ובמפה (אם הוזנו נקודות ציון). אפשר לשלוח אותה למפתחת כדי שתתווסף לכולם.</p>
      <div class="mform"><label class="mf"><span>סוג</span><select id="mi-type">${ORDER.map(t => `<option value="${t}"${it.type === t ? ' selected' : ''}>${t === 'unknown' ? 'לא ידוע' : TYPE[t]}</option>`).join('')}</select></label>
      ${f('city', 'עיר *', 'למשל: בני ברק')}${f('name', 'שם המקווה', '')}${f('hood', 'שכונה', '')}${f('address', 'כתובת *', 'רחוב ומספר')}${f('phone', 'טלפון', '')}${f('hours', 'שעות', 'למשל: א׳–ה׳ 19:00–23:00')}${f('note', 'הערה', '')}
      <label class="mf"><span>נקודות ציון</span><input id="mi-ll" value="${it.lat != null ? it.lat + ', ' + it.lon : ''}" placeholder="31.78, 35.21 (אפשר להדביק מ-Google Maps)"></label></div>
      <datalist id="mi-cities">${cities.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <div class="btns"><button class="btn" id="miSave">שמירה</button><button class="btn tonal" id="backInfo">ביטול</button></div>`);
    $('#miSave').onclick = async () => {
      const v = k => ($('#mi-' + k).value || '').trim();
      if (!v('city') || !v('address')) return toast('חובה למלא עיר וכתובת');
      const o = { type: $('#mi-type').value, city: v('city'), name: v('name'), hood: v('hood'), address: v('address'), phone: v('phone'), hours: v('hours'), note: v('note'),
        mine: true, id: it.id || 'mine:' + Date.now(), srcName: 'הוספה שלי (נשמר רק במחשב הזה)', checked: new Date().toISOString().slice(0, 10) };
      const ll = v('ll').match(/(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/); if (ll) { o.lat = +ll[1]; o.lon = +ll[2]; }
      Object.keys(o).forEach(k => o[k] === '' && delete o[k]);
      state.mine = (state.mine || []).filter(x => x.id !== o.id).concat([o]);
      await save('mine', state.mine); index(); $('#infoScrim').hidden = true; goCity(o.city); toast('המקווה נשמר במחשב הזה');
    };
  }
  async function mineDelete(it) {
    state.mine = (state.mine || []).filter(x => x.id !== it.id); state.favs = state.favs.filter(x => x !== it.id);
    await save('mine', state.mine); save('favs', state.favs); index(); render(true); toast('המקווה האישי נמחק');
  }
  // בחירת ערוץ דיווח: דרך אוצריא (למפתחת) או Issue פתוח ב-GitHub עם פרטי המקווה מולאו מראש
  // 1.8.0 (בקשה א׳): גם פנייה כללית (it === 'general') — שאלה, בקשה או הצעה, לא רק טעות במקווה
  // #40–#53: מקווה שהמשתמש הוסיף בעצמו נשלח כהצעה להוספה, עם כל הפרטים שמילא
  const mineText = it => [['סוג', TYPE[it.type]], ['עיר', it.city], ['שם', it.name], ['שכונה', it.hood], ['כתובת', it.address], ['טלפון', it.phone], ['שעות', it.hours], ['הערה', it.note], ['מיקום', it.lat ? it.lat + ',' + it.lon : '']].filter(x => x[1]).map(x => x[0] + ': ' + x[1]).join('\n');
  const reportHead = it => it === 'general' ? 'פנייה כללית:\n' + missText : it && it.mine ? 'הצעה להוספת מקווה (הוספה של משתמש):\n' + mineText(it) + '\nהערות נוספות: ' : it ? `טעות בפרטי מקווה: ${TYPE[it.type]} · ${it.city} · ${it.address} (${it.id})\nמה צריך לתקן: ${fixText}` : 'מקווה חסר / עיר חסרה:\n' + missText;
  const issueUrl = it => `${REPO}/issues/new?title=${encodeURIComponent(it === 'general' ? 'פנייה: ' + missText.split('\n')[0].slice(0, 60) : it ? `תיקון: ${it.city} · ${it.address}` : 'מקווה חסר')}&body=${encodeURIComponent(`[מקוואות ${VERSION}] ` + reportHead(it))}`;
  function generalDialog() {
    dialog('פנייה כללית', `<p>שאלה, בקשה, הצעה לשיפור או כל דבר אחר על התוסף. לטעות בפרטי מקווה — הכפתור "דיווח על טעות" בכרטיס המקווה.</p>
      <label class="field">נושא<input id="gnSubj" maxlength="80" placeholder="למשל: הצעה לסינון לפי שעות"></label>
      <label class="field">הפנייה<textarea id="gnBody" style="min-height:9em" placeholder="כתבו כאן"></textarea></label>
      <div class="btns"><button class="btn" id="gnNext" disabled>המשך לשליחה</button></div>`);
    const upd = () => { if (!$('#gnNext')) { $('#infoBody').oninput = null; return; } $('#gnNext').disabled = !$('#gnBody').value.trim(); }; $('#gnBody').oninput = upd;
    $('#gnNext').onclick = () => { missText = [$('#gnSubj').value.trim(), $('#gnBody').value.trim()].filter(Boolean).join('\n'); reportChoice('general', true); };
  }
  // 1.3.0 (#3): דיווח על מקווה חסר — עיר חובה ולפחות פרט אחד נוסף, כדי שלא יגיע דיווח ריק
  const MISS = [['mfCity', 'עיר'], ['mfAddr', 'כתובת'], ['mfPhone', 'טלפון'], ['mfHours', 'שעות'], ['mfNote', 'מקור / הערה']];
  let missText = '';
  const missVals = () => MISS.map(([k, t]) => [t, (($('#' + k) || {}).value || '').trim()]);
  const missOk = () => { const v = missVals(); return !!v[0][1] && v.slice(1).some(x => x[1]); };
  function missingForm() {
    dialog('דיווח על מקווה חסר', `<p>חובה למלא עיר ולפחות פרט אחד נוסף.</p>
      ${MISS.map(([k, t], i) => i === 4 ? `<label class="field">${t}<textarea id="${k}" rows="2"></textarea></label>` : `<label class="field">${t}${i ? '' : ' *'}<input id="${k}"${i ? '' : ' required'}></label>`).join('')}
      <p class="src" id="mfMsg"></p>
      <div class="btns"><button class="btn tonal" id="mfNext" disabled>המשך לשליחה</button></div>`);
    // #46: החלון נסגר בלי שליחה — מנתקים את המאזין, אחרת הקלדה בחלון הבא מחפשת כפתור שאינו קיים
    const upd = () => { if (!$('#mfNext')) { $('#infoBody').oninput = null; return; } $('#mfNext').disabled = !missOk(); $('#mfMsg').textContent = missOk() ? '' : !missVals()[0][1] ? 'נא למלא עיר.' : 'נא למלא לפחות פרט אחד: כתובת, טלפון, שעות או מקור.'; };
    $('#infoBody').oninput = upd; upd(); $('#mfCity').focus();
    $('#mfNext').onclick = () => { if (!missOk()) return upd(); missText = missVals().filter(x => x[1]).map(x => x[0] + ': ' + x[1]).join('\n'); $('#infoBody').oninput = null; reportChoice(null, true); };
  }
  // #69: טעות במקווה מסוים — שדה חובה "מה צריך לתקן" לפני השליחה, כדי שלא יגיע דיווח ריק
  let fixText = '';
  const needsFix = it => it && it !== 'general' && !it.mine;
  function reportChoice(it, filled) {
    if (!it && !filled) return missingForm();
    const gen = it === 'general', id = gen ? 'general' : it ? esc(it.id) : '', fix = needsFix(it);
    if (fix) fixText = '';
    dialog(gen ? 'שליחת הפנייה' : 'דיווח על טעות', `<p>${gen ? esc(missText.split('\n')[0]) : it ? esc(`${TYPE[it.type]} · ${it.city} · ${it.address}`) : 'מקווה או עיר שחסרים ברשימה'}</p>
      ${fix ? `<label class="field">מה צריך לתקן? *<textarea id="fixBody" style="min-height:6em" placeholder="למשל: הטלפון השתנה, השעות לא נכונות, השם חסר"></textarea></label>` : ''}
      <div class="btns"><button class="btn tonal" id="repApp" data-id="${id}"${fix ? ' disabled' : ''}>שליחה דרך אוצריא</button><button class="btn tonal" id="repGh" data-id="${id}"${fix ? ' disabled' : ''}>פתיחת דיווח ב-GitHub</button></div>
      <p class="src">דיווח ב-GitHub הוא פומבי וצריך חשבון GitHub; הקישור נפתח בדפדפן.</p>
      <div class="btns"><button class="btn tonal" id="repHist">📜 הפניות ששלחתי</button></div>`);
    const rh = $('#repHist'); if (rh) rh.onclick = () => window.HB_REPORTS && HB_REPORTS.open();
    if (fix) {
      const fb = $('#fixBody');
      fb.oninput = () => { fixText = fb.value.trim(); $('#repApp').disabled = $('#repGh').disabled = !fixText; };
      fb.focus();
    }
  }
  async function report(it) {
    if (!it && !missText.trim()) return missingForm();   // בלי פרטים — לא שולחים
    if (needsFix(it) && !fixText) return reportChoice(it);
    const head = reportHead(it);
    const r = await call('feedback.report', { details: `[מקוואות ${VERSION}] ` + head, reportType: 'content' });
    if (!r.success) toast('הדיווח לא נשלח'); else if (r.data === 'cancelled') return; else call('ui.showSuccess', { message: 'תודה! הדיווח נשלח למפתחת התוסף' });
  }

  // ── סרגלים ──
  $('#types').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; state.type = b.dataset.type; render(true); saveView(); });
  $('#accOnly').addEventListener('change', e => { state.acc = e.target.checked; render(true); saveView(); });
  $('#hoursOnly').addEventListener('change', e => { state.withHours = e.target.checked; render(true); saveView(); });
  let qT; $('#q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { state.q = e.target.value; render(); saveView(); }, 140); });
  $('#cityFilter').addEventListener('input', renderRail);
  $('#cityFilter').addEventListener('keydown', e => { if (e.key === 'Enter') { const f = $('#cityList .city-item'); if (f) goCity(f.dataset.city); } });
  $('#btnHome').addEventListener('click', goHome);
  $('#region').addEventListener('click', e => { const b = e.target.closest('.seg-b'); if (!b || b.dataset.region === state.region) return; state.region = b.dataset.region; regionCities(); $('#cityFilter').value = ''; goHome(); });
  $('#btnOrgs').addEventListener('click', orgs);
  $('#btnExport').addEventListener('click', exportText);
  $('#btnFav').addEventListener('click', () => { state.view = state.view === 'favs' ? 'home' : 'favs'; state.q = ''; $('#q').value = ''; render(); saveView(); });
  $('#btnRail').addEventListener('click', () => {
    if (window.matchMedia('(max-width: 46em)').matches) $('.shell').classList.toggle('rail-open');
    else { state.rail = !state.rail; render(true); saveView(); }
  });
  $('#btnLoc').addEventListener('click', locate);
  $('#btnPrint').addEventListener('click', async () => {
    await preparePrint([...document.querySelectorAll('#list .card[data-id]')].map(c => DATA.items.find(x => x.id === c.dataset.id)).filter(Boolean));
    if (!hasOtz) return window.print();
    const r = await call('ui.print', { jobName: $('#printHead').textContent, pageSize: 'a4', orientation: 'portrait', marginMm: 12, printBackgrounds: false });
    if (!r.success) window.print();
  });
  let sT; $('#list').addEventListener('scroll', () => { clearTimeout(sT); sT = setTimeout(saveView, 400); }, { passive: true });

  // ── אודות / מקורות / ייבוא נתונים ──
  let localData = null;
  // קישורים בסגנון [טקסט](כתובת) ביומן השינויים: כפתור שנפתח בדפדפן (מוסתר כשאוצריא במצב מנותק)
  const mdLinks = t => esc(t).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (m, a, u) => state.online === false ? a : `<button class="mini" data-open="${u}">${a}</button>`);
  function changelog() {
    const cl = window.MIKVAOT_CHANGELOG || [];
    dialog('יומן שינויים', '<div class="cl">' + cl.map(v => `<h4>${esc(v.v)} · ${esc(v.date)}</h4><ul>${v.items.map(i => `<li>${mdLinks(i)}</li>`).join('')}</ul>`).join('') + '</div><div class="btns"><button class="btn tonal" id="backInfo">חזרה</button></div>');
  }
  function planView() {
    const p = window.MIKVAOT_PLAN || [];
    dialog('תכנון והמשך', '<div class="cl">' + p.map(g => `<h4>${esc(g.title)}</h4><ul>${g.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('') + '</div><div class="btns"><button class="btn tonal" id="backInfo">חזרה</button></div>');
  }
  // מפה: מסך משותף (map-ui.js) עם זום, גרירה, טעינת רחובות מקובץ וחיפוש. מה שעדיין לא קיים מסומן "בקרוב".
  // ── לשונית מפה (1.1.0): חלק מהתוסף, לא חלון מעליו. מציגה את מה שנבחר בניווט ──
  function mapScope() {
    if (state.mapSel) { const it = DATA.items.find(x => x.id === state.mapSel); if (it) return { items: byCity.get(it.city) || [], label: it.city }; }
    if (state.view === 'city' && byCity.has(state.city)) return { items: byCity.get(state.city), label: state.city };
    if (state.view === 'favs') return { items: DATA.items.filter(i => state.favs.includes(i.id)), label: 'מועדפים' };
    return { items: regionItems(), label: state.region === 'abroad' ? 'חו"ל' : 'ישראל' };
  }
  let mapKey = '';
  function showTab() {
    const map = state.tab === 'map';
    document.querySelectorAll('#viewTabs [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === state.tab)));
    $('#list').hidden = map; $('#mapTab').hidden = !map; $('.filters').hidden = map || $('.filters').hidden; $('#daybar').hidden = map || $('#daybar').hidden;
    const sc = mapScope(); $('#viewScope').textContent = map ? sc.label : '';
    if (!map) return;
    const key = [sc.label, state.type, state.acc, state.mapSel, state.online, state.lang].join('|');
    if (key === mapKey && $('#mapTab').firstChild) return; mapKey = key;
    const MC = window.MapCore, UI = window.MapUI;
    if (!MC || !UI) { $('#mapTab').textContent = 'רכיב המפה לא נטען.'; return; }
    const pts = sc.items.filter(it => it.lat != null && it.lon != null && (!state.type || it.type === state.type) && (!state.acc || it.acc === 'yes'))
      .map(i => ({ id: i.id, lat: i.lat, lon: i.lon, name: [TYPE[i.type], nameOf(i)].filter(Boolean).join(' · ') || 'מקווה', sub: [i.address, i.phone].filter(Boolean).join(' · ') }));
    UI.mount($("#mapTab"), { tab: true, self: 'com.hadabadra.mikvaot', future: [], center: state.mapCenter || null, builtinStreets: true, online: state.online, satellite: true, points: pts, layerId: 'mikvaot', glyph: 'מ', layerName: 'מקוואות', selectedId: state.mapSel, me: state.pos ? [state.pos.lat, state.pos.lon] : null,
      call, openLink: openExternal, repo: REPO, forumUrl: 'https://otzaria.org/forum/post/45135', issueUrl: REPO + '/issues/new?title=' + encodeURIComponent('מפה: '),
      guide: [{ t: 'מקוואות במפה', d: 'הלשונית "מפה" מציגה את המקוואות של מה שנבחר בצד: עיר, מועדפים או כל הארץ. הסינון (נשים / גברים / כלים, נגיש) חל גם על המפה.' }], pickLabel: 'הצגה ברשימה', onPick: id => { const it = DATA.items.find(x => x.id === id); if (it) { state.tab = 'list'; state.mapSel = null; state.q = ''; goCity(it.city); } } });
  }
  // תוסף אחר (כיוון תפילה / גבולות עירוב) מבקש לפתוח את המפה באותו מקום
  if (window.MapUI && window.MapUI.onOpenMap) window.MapUI.onOpenMap(p => { $('#infoScrim').hidden = true; state.mapSel = null; state.mapCenter = p.lat != null ? [p.lat, p.lon] : null; state.tab = 'map'; mapKey = ''; showTab(); });
  function mapDev(selId) { $('#infoScrim').hidden = true; state.mapSel = selId || null; state.tab = 'map'; showTab(); }
  // ── מצב מנותק באוצריא: מסתירים כל קישור החוצה ──
  function setOnline(v) { const was = state.online; state.online = !!v; document.body.classList.toggle('offline', !state.online); if (was !== state.online) { mapKey = ''; if (document.getElementById('list').innerHTML) render(true); } }
  // 1.6.0: כמו בגבולות עירוב — מנותק רק לפי ההגדרה "ללא גישה לאינטרנט" (isOfflineMode), לא לפי זיהוי רשת בפועל.
  // זיהוי הרשת החזיר לפעמים "לא מחובר", ולכן כפתורי הניווט (Waze / Google Maps) לא הופיעו במפה של מקוואות.
  const onlineOf = c => c ? (c.isOfflineMode != null ? c.isOfflineMode !== true : c.isOnline !== false) : null;
  async function recheckOnline() { if (!hasOtz) return; const c = await call('app.getConnectivity'); if (c && c.success && c.data) setOnline(onlineOf(c.data)); }
  function featureDev(name) {
    dialog(name + ' (בקרוב)', `<p>האפשרות הזו מתוכננת ועדיין לא עובדת. היא מסומנת כאן כדי שיהיה ברור איך תיראה. מחכה לעזרה, הצטרפות:</p><p>${linkBtns(REPO + '/issues/new')}</p><div class="btns"><button class="btn tonal" id="backInfo">חזרה</button></div>`);
  }
  function info() {
    $('#infoScrim').classList.remove('full'); $('#infoScrim').style.top = '';
    $('#infoTitle').textContent = 'אודות';
    const srcs = (DATA.sources || []).map(s => `<li>${esc(s)}</li>`).join('');
    $('#infoBody').innerHTML = `
      <p>מדריך מעשי למקוואות נשים, גברים וכלים: כתובת, טלפון, שעות ונגישות. ${DATA.items.length} מקוואות ב-${cityNames.length} ערים, נתונים מ-${esc(DATA.version.split('-').reverse().join('.'))}.</p>
      <p><b>התוסף אינו עוסק בהלכה.</b> לכל שאלה — רב הקהילה והאחראית/האחראי במקווה. השעות משתנות; יש לאמת בטלפון לפני ההגעה.</p>
      <h3>מקורות הנתונים (באישור)</h3><ul>${srcs}</ul>
      <p class="src">הנתונים שייכים למקורותיהם ומוצגים כאן באישורם. מקווה שמופיע בכמה מקורות מוצג פעם אחת, והמקורות הנוספים מצוינים בכרטיס.</p>
      <h3>עדכון נתונים</h3>
      <p>אפשר לטעון קובץ נתונים מעודכן (mikvaot-data.json) מדף ההורדות של התוסף.</p>
      <div class="btns"><button class="btn tonal" id="imp">טעינת קובץ נתונים</button>${localData ? '<button class="btn tonal" id="impReset">חזרה לנתונים המובנים</button>' : ''}
      <button class="btn tonal" id="mineAdd">הוספת מקווה משלי</button><button class="btn tonal" id="rep">דיווח על מקווה חסר</button><button class="btn tonal" id="gen">פנייה כללית</button><button class="btn tonal" id="showCl">יומן שינויים מלא</button><button class="btn tonal" id="showPlan">תכנון והמשך</button><button class="btn tonal" id="mapDev">מפה</button><button class="btn tonal" data-soon="בדיקת עדכון נתונים מהרשת">בדיקת עדכון נתונים (בקרוב)</button></div>
      <h3>המפה המשותפת</h3>
      <p>לשונית המפה משותפת לארבעה תוספים: כיוון תפילה, מקוואות, גבולות עירוב ועינים למקרא. הקוד במקום אחד (Hadabadra/Mikvaot, תיקייה shared), וכל תיקון מגיע לכולם. בכפתור השכבות שעל המפה פותחים את השכבות של התוספים האחרים באותו מקום.</p>
      ${state.online === false ? '' : `<p>${['הורדת מפת ישראל איכותית (לשימוש בלי אינטרנט)|https://github.com/Hadabadra/Mikvaot/releases/tag/map-files', 'הסבר על המפה המשותפת|https://github.com/Hadabadra/Mikvaot/blob/main/shared/map-core/SHARED-MAP.md', 'הקוד של המפה|https://github.com/Hadabadra/Mikvaot/tree/main/shared/map-core', 'כיוון תפילה בחנות|https://otzaria.org/plugins/6ac80057bd083fcc18562fa0', 'גבולות עירוב בחנות|https://otzaria.org/plugins/6ad93b5d2917198d73992a9d', 'עינים למקרא בחנות|https://otzaria.org/plugins/6a671db1dd175558ae6f20ac'].map(x => { const [a, u] = x.split('|'); return `<button class="mini" data-open="${u}">${a}</button>`; }).join(' ')}</p>`}
      ${window.AchatPromo ? '<h3>המלצה</h3>' + AchatPromo.aboutHtml() + AchatPromo.settingsHtml() : ''}
      ${window.CrashReport ? '<h3>דיווח תקלות</h3><label class="ap-set"><span>הצעת דיווח קריסה<small>כשמשהו נתקע — הודעה קטנה, פעם אחת בכל הפעלה, שמציעה לשלוח דיווח דרך אוצריא (רק באישורכם)</small></span><input type="checkbox" id="cr-sw" checked></label>' : ''}
      <h3>סרגל הקורא</h3><label class="ap-set"><span>כפתור "מקוואות" בסרגל הקורא<small>פותח את התוסף מתוך ספר פתוח</small></span><input type="checkbox" id="hideTb"${state.hideTb ? '' : ' checked'}></label>
      <h3>פרטיות</h3>
      <p>התוסף אינו שולח את המיקום שלכם לשום שרת. חיפוש כתובת עם מספר בית במפה נשלח ל-OpenStreetMap רק כשאתם מחפשים, ורק כשאוצריא מחוברת. המיקום משמש רק למיון לפי מרחק, ונשאר במכשיר. התוסף עובד בלי אינטרנט. דיווח דרך אוצריא או GitHub נשלח רק אם בחרתם לשלוח.</p>
      <p>דף התוסף: ${linkBtns(REPO)}</p>
      <p>שרשור הדיווחים בפורום אוצריא: ${linkBtns('https://otzaria.org/forum/post/45135')}</p>
      <p class="src">מקוואות ${VERSION} · מאת לזש"ק לרמב"ר ומבק"י · מיקום אוטומטי דרך הגשר "אחת שאלתי" (אם מותקן)</p>
      <p class="src">© כל הזכויות שמורות — מקוואות, תוסף לאוצריא.</p>`;
    if (window.AchatPromo) AchatPromo.bind($('#infoBody'));
    { const crs = $('#cr-sw'); if (crs && window.CrashReport) { CrashReport.ready().then(on => { crs.checked = on; }); crs.onchange = () => CrashReport.setEnabled(crs.checked); } }
    $('#infoScrim').hidden = false;
  }
  $('#btnInfo').addEventListener('click', info);
  $('#btnHal').addEventListener('click', halDialog);
  $('#viewTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; state.tab = b.dataset.tab; if (state.tab === 'list') state.mapSel = null; showTab(); saveView(); });
  $('#infoClose').addEventListener('click', () => $('#infoScrim').hidden = true);
  $('#infoScrim').addEventListener('click', async e => {
    if (e.target === e.currentTarget) return e.currentTarget.hidden = true;
    const soon = e.target.closest && e.target.closest('[data-soon]'); if (soon) return featureDev(soon.dataset.soon);
    const id = e.target.id;
    { const h = e.target.closest('[data-hal]'); if (h) { if (h.dataset.kind === 'search') { const r = await call('reader.openSearchTab', { query: 'קיצור שולחן ערוך טבילה' }); if (!r.success) toast('לא ניתן לפתוח חיפוש בספרייה'); return; } return openSrc(h.dataset.hal, h.dataset.ref); } }
    if (id === 'expSave') return saveText($('#expText').value, 'מקוואות');
    if (id === 'hideTb') { const on = e.target.checked; state.hideTb = !on; await save('hideToolbar', !on); toast(on ? 'הכפתור יופיע בסרגל הקורא' : 'הכפתור הוסתר מסרגל הקורא'); return; }
    if (id === 'expCopy') return copy($('#expText').value, 'הרשימה הועתקה').then(() => toast('הרשימה הועתקה'));
    if (id === 'expPrint') { $('#infoScrim').hidden = true; return $('#btnPrint').click(); }
    if (id === 'rmSave') return saveReminder(e.target.dataset.id);
    if (id === 'showCl') return changelog();
    if (id === 'showPlan') return planView();
    if (id === 'mapDev') return mapDev();
    if (id === 'gen') return generalDialog();
    if (id === 'mineAdd') return mineDialog(null, state.city);
    if (id === 'rep') reportChoice(null);
    else if (id === 'repApp' || id === 'repGh') {
      const it = e.target.dataset.id === 'general' ? 'general' : e.target.dataset.id ? DATA.items.find(x => x.id === e.target.dataset.id) : null;
      if (id === 'repGh') return openExternal(issueUrl(it));
      $('#infoScrim').hidden = true; report(it);
    }
    else if (id === 'backInfo') info();
    else if (id === 'imp') importData();
    else if (id === 'impReset') { await call('storage.remove', { key: 'data' }); localData = null; DATA = window.MIKVAOT_DATA; index(); render(); info(); toast('חזרה לנתונים המובנים'); }
  });
  const valid = d => d && Array.isArray(d.items) && d.cities && typeof d.version === 'string' && d.items.every(i => i.id && i.city && i.type && TYPE[i.type] && i.address);
  async function importData() {
    const r = await call('fs.pickUserFile', { title: 'בחירת קובץ נתוני מקוואות', extensions: ['json'] });
    if (!r.success || !r.data || r.data.cancelled) return;
    const t = await call('fs.readTextFile', { token: r.data.token });
    let d = null; try { d = JSON.parse(t.data); } catch (e) {}
    if (!valid(d)) return call('ui.showError', { message: 'הקובץ אינו קובץ נתוני מקוואות תקין' });
    if (d.version <= window.MIKVAOT_DATA.version) {
      const c = await call('ui.showConfirm', { title: 'נתונים ישנים', content: `הקובץ מ-${d.version} אינו חדש מהנתונים המובנים (${window.MIKVAOT_DATA.version}). לטעון בכל זאת?` });
      if (!c.success || !c.data || !c.data.confirmed) return;
    }
    DATA = d; localData = d; await save('data', d); index(); render(); info();
    call('ui.showSuccess', { message: `נטענו ${d.items.length} מקוואות (${d.version})` });
  }


  // ── תצוגה מקדימה בצד (1.8.0, בקשה ד׳): כרטיס גדול עם הורדה והדפסה ──
  let pvId = null;
  const pvText = it => [`${TYPE[it.type] || 'מקווה'}${nameOf(it) ? ': ' + nameOf(it) : ''}`, `כתובת: ${it.address}, ${it.city}`, it.phone && 'טלפון: ' + it.phone, it.contact && 'אחראי/ת: ' + it.contact,
    [it.hours, it.winter && 'חורף ' + it.winter, it.summer && 'קיץ ' + it.summer].filter(Boolean).join(' · ') && 'שעות: ' + [it.hours, it.winter && 'חורף ' + it.winter, it.summer && 'קיץ ' + it.summer].filter(Boolean).join(' · '),
    ACC[it.acc] && 'נגישות: ' + ACC[it.acc], 'יש לאמת שעות בטלפון לפני ההגעה.', '', 'מתוך התוסף "מקוואות" לאוצריא', 'GitHub: ' + REPO + '/releases', 'חנות התוספים של אוצריא: https://otzaria.org/plugins/6ad9c9c92917198d739939b7'].filter(x => x !== false && x != null).join('\n');
  function openPreview(id) {
    const it = DATA.items.find(x => x.id === id); if (!it) return; pvId = id;
    const el = $('#preview'); el.innerHTML = `<div class="pv-head"><button class="icon-btn" data-pv="close" aria-label="סגירה">${IC.close}</button></div>${card(it, true)}
      <div class="btns"><button class="btn tonal" data-pv="dl">${IC.dl}הורדה</button><button class="btn tonal" data-pv="print">${IC.print}הדפסה</button><button class="btn tonal" data-pv="copy">${IC.copy}העתקה</button></div>`;
    el.hidden = false; document.querySelectorAll('#list .card.sel').forEach(c => c.classList.remove('sel')); const c = document.querySelector(`#list .card[data-id="${CSS.escape(id)}"]`); if (c) c.classList.add('sel');
  }
  async function previewAct(a) {
    const it = DATA.items.find(x => x.id === pvId); if (!it) return;
    if (a === 'close') { $('#preview').hidden = true; pvId = null; document.querySelectorAll('#list .card.sel').forEach(c => c.classList.remove('sel')); return; }
    if (a === 'copy') return copy(pvText(it), 'הפרטים הועתקו');
    if (a === 'dl') { const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([pvText(it) + '\n'], { type: 'text/plain;charset=utf-8' })); x.download = `מקווה - ${it.city} - ${it.address}.txt`.replace(/[\\/:*?"<>|]/g, ''); document.body.appendChild(x); x.click(); x.remove(); return toast('הקובץ נשמר'); }
    if (a === 'print') { await preparePrint([it]); document.body.classList.add('print-one'); $('#printHead').textContent = 'מקווה — ' + it.city; const r = hasOtz ? await call('ui.print', { jobName: 'מקווה ' + it.city, pageSize: 'a4', orientation: 'portrait', marginMm: 12, printBackgrounds: false }) : null; if (!r || !r.success) window.print(); setTimeout(() => document.body.classList.remove('print-one'), 800); }
  }

  // ── 1.9.0 (בקשה 9): הדפסה ברורה — כותרת למעלה, מפת האזור, ושורת מקור עם קישורים לחיצים (חנות + GitHub) ──
  const STORE = 'https://otzaria.org/plugins/6ad9c9c92917198d739939b7';
  const printFootHTML = () => `<b>מתוך התוסף "מקוואות" לאוצריא</b> · מדריך מעשי בלבד, יש לאמת שעות בטלפון לפני ההגעה.<br>
    הורדת התוסף: <a href="${STORE}">חנות התוספים של אוצריא</a> (${STORE.replace('https://', '')}) · <a href="${REPO}/releases/latest">GitHub</a> (${REPO.replace('https://', '')}/releases)`;
  function loadStreets(slug) {
    return new Promise(res => {
      if ((window.STREETS || {})[slug]) return res(true);
      const sc = document.createElement('script'); sc.src = 'streets/' + slug + '.js'; sc.onload = () => res(true); sc.onerror = () => res(false); document.head.appendChild(sc); setTimeout(() => res(false), 4000);
    });
  }
  async function printMapSVG(items) {
    const MC = window.MapCore, pts = items.filter(i => i.lat != null && i.lon != null).slice(0, 300); if (!MC || !pts.length) return '';
    const la = pts.map(p => p.lat), lo = pts.map(p => p.lon), c = [(Math.min(...la) + Math.max(...la)) / 2, (Math.min(...lo) + Math.max(...lo)) / 2];
    const W = 400, H = 260, v1 = MC.createView({ lat: c[0], lon: c[1], zoom: 1, rot: 0, width: W, height: H });
    const span = Math.max(MC.distM([Math.min(...la), c[1]], [Math.max(...la), c[1]]) / H, MC.distM([c[0], Math.min(...lo)], [c[0], Math.max(...lo)]) / W, 600 / W);
    const zoom = Math.max(0.0005, Math.min(3, .8 / (span * v1.scale)));
    const v = MC.createView({ lat: c[0], lon: c[1], zoom, rot: 0, width: W, height: H });
    let area = null; const sc = window.STREET_CITIES || {};
    const near = Object.entries(sc).map(([n, x]) => [n, x, MC.distM(c, [x.lat, x.lon])]).sort((a, b) => a[2] - b[2])[0];
    if (near && near[2] < 15000 && zoom >= .05 && await loadStreets(near[1].slug)) { try { area = MC.decodeArea(MC.compactOverpass(window.STREETS[near[1].slug])); } catch (e) {} }
    const layer = { id: 'm', glyph: 'מ', points: pts.map(p => ({ lat: p.lat, lon: p.lon, id: p.id, label: pts.length < 15 ? (p.hood || p.address || '').slice(0, 22) : '' })), lines: [] };
    return MC.renderSVG({ area, view: v, layers: [layer], streets: true, syn: false, base: window.NE_DATA || null, color: true, style: 'eyes', labels: zoom >= 2, outline: !area && !window.NE_DATA, chrome: true });
  }
  async function preparePrint(items) {
    $('#printFoot').innerHTML = printFootHTML();
    let svg = ''; try { svg = await printMapSVG(items); } catch (e) {}
    $('#printMap').innerHTML = svg ? `<div class="pm-cap">מפת האזור — ${items.length === 1 ? 'מיקום המקווה' : items.length + ' המקוואות ברשימה'} (בקירוב, מתוך מפת התוסף)</div>${svg}` : '';
  }

  // ── חלון כללי ──
  function dialog(title, html) { $('#infoScrim').classList.remove('full'); $('#infoScrim').style.top = ''; $('#infoTitle').textContent = title; $('#infoBody').innerHTML = html; $('#infoScrim').hidden = false; $('#infoBody').scrollTop = 0; }
  const linkBtns = u => `<button class="mini" data-open="${esc(u)}">פתיחה בדפדפן</button><button class="mini" data-copy="${esc(u)}">העתקת קישור</button>`;

  // ── ארגונים ומועצות דתיות ──
  function orgs() {
    const list = (DATA.orgs || []).slice();
    const f = orgRow;
    const groups = [['org', 'ארגונים ומאגרים'], ['council', 'מועצות דתיות, מחלקות דת ורבנויות'], ['abroad', 'בתי דין ורבנויות בחו"ל']];
    dialog('ארגונים ומועצות דתיות', `<p>טלפונים ואתרים מהמקורות הרשמיים, מדפי זהב ומאתרי הגופים עצמם. לפני הגעה כדאי לאמת בטלפון.</p>
      <div class="btns org-tabs">${groups.map(([k, t]) => `<button class="mini" data-orgjump="${k}">${t} · ${list.filter(o => (o.kind || 'council') === k).length}</button>`).join('')}</div>
      <div class="field"><input id="orgQ" type="search" placeholder="סינון לפי עיר או שם"></div><div id="orgList">${groups.map(([k, t]) => {
        const g = list.filter(o => (o.kind || 'council') === k); return `<section class="og" data-og="${k}"><h3>${t} · ${g.length}</h3>${g.map(f).join('') || '<div class="empty">אין רשומות.</div>'}</section>`;
      }).join('')}</div>`);
    // 1.3.1: לשוניות אמיתיות — מוצגת קבוצה אחת בכל פעם (קפיצת גלילה לא עבדה בחלון אוצריא)
    const tab = k => { document.querySelectorAll('#orgList .og').forEach(sec => sec.hidden = sec.dataset.og !== k); document.querySelectorAll('[data-orgjump]').forEach(b => b.classList.toggle('on', b.dataset.orgjump === k)); $('#infoBody').scrollTop = 0; };
    document.querySelectorAll('[data-orgjump]').forEach(b => b.onclick = () => tab(b.dataset.orgjump));
    tab(state.region === 'abroad' ? 'abroad' : 'org');
    $('#orgQ').addEventListener('input', e => { const q = norm(e.target.value); document.querySelectorAll('#orgList .og').forEach(sec => { if (q) sec.hidden = false; }); if (!q) tab((document.querySelector('[data-orgjump].on') || {}).dataset?.orgjump || 'org'); document.querySelectorAll('#orgList .org').forEach(el => el.hidden = !!q && !norm(el.textContent).includes(q)); });
  }

  // ── ייצוא לטקסט להעתקה ──
  function currentList() {
    if (state.q.trim()) return sortItems(DATA.items.filter(it => pass(it) && matchQ(it)));
    if (state.view === 'city') return sortItems((byCity.get(state.city) || []).filter(pass));
    if (state.view === 'favs') return sortItems(DATA.items.filter(it => state.favs.includes(it.id) && pass(it)));
    return sortItems(regionItems().filter(pass)).sort((a, b) => a.city.localeCompare(b.city, 'he'));
  }
  function exportText() {
    const list = currentList();
    let last = null, out = [`מקוואות — ${$('#crumb').textContent}${state.type ? ' · ' + TYPE[state.type] : ''}`, `(מתוך תוסף "מקוואות" לאוצריא · ${DATA.version.split('-').reverse().join('.')} · יש לאמת שעות בטלפון)`, ''];
    const tail = ['', '—', 'להורדת התוסף "מקוואות" לאוצריא:', '• GitHub: ' + REPO + '/releases', '• חנות התוספים של אוצריא: https://otzaria.org/plugins/6ad9c9c92917198d739939b7'];
    for (const it of list) {
      if (it.city !== last) { out.push('', '■ ' + it.city); last = it.city; }
      { const nm = [it.name, it.hood].filter(Boolean).join(' · '); out.push(`• ${TYPE[it.type] || 'מקווה'}${nm ? ': ' + nm : ''} — ${it.address}`); }
      if (it.phone || it.contact) out.push('  טלפון: ' + [it.phone, it.contact && 'אחראי/ת ' + it.contact].filter(Boolean).join(' · '));
      const h = [it.hours, it.winter && 'חורף ' + it.winter, it.summer && 'קיץ ' + it.summer].filter(Boolean).join(' · ');
      if (h) out.push('  שעות: ' + h);
    }
    dialog('ייצוא להעתקה', `<p>${list.length} מקוואות מהתצוגה הנוכחית. אפשר לערוך לפני ההעתקה.</p><textarea id="expText">${esc(out.concat(tail).join('\n'))}</textarea>
      <div class="btns"><button class="btn" id="expCopy">העתקת הכל</button><button class="btn tonal" id="expSave">שמירה כקובץ</button><button class="btn tonal" id="expPrint">הדפסה</button></div>`);
  }

  // ── תזכורת והוספה ללוח השנה של אוצריא ──
  function remindDialog(it) {
    const d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
    dialog('תזכורת / יומן', `<p>${esc((it.name || it.address) + ', ' + it.city)}</p>
      <label class="field">כותרת<input id="rmTitle" value="${esc('מקווה — ' + it.address + ', ' + it.city)}"></label>
      <label class="field">תאריך ושעה<input id="rmWhen" type="datetime-local" value="${local}"></label>
      <label class="field">התראה לפני (דקות)<input id="rmBefore" type="number" min="0" max="1440" value="30"></label>
      <label class="toggle"><input type="checkbox" id="rmCal" checked> הוספה ללוח השנה של אוצריא</label>
      <label class="toggle"><input type="checkbox" id="rmNotify" checked> התראת מערכת</label>
      <div class="btns"><button class="btn" id="rmSave" data-id="${esc(it.id)}">שמירה</button></div>
      <p class="src">התזכורת נשמרת רק במחשב שלך. הכותרת ניתנת לשינוי.</p>`);
  }
  async function saveReminder(id) {
    const it = DATA.items.find(x => x.id === id); if (!it) return;
    const when = new Date($('#rmWhen').value), title = $('#rmTitle').value.trim() || 'מקווה';
    if (isNaN(when)) return toast('נא לבחור תאריך ושעה');
    const off = -when.getTimezoneOffset(), pad = n => String(Math.floor(Math.abs(n))).padStart(2, '0');
    const iso = $('#rmWhen').value + ':00' + (off >= 0 ? '+' : '-') + pad(off / 60) + ':' + pad(off % 60);
    const done = [];
    if ($('#rmCal').checked) {
      const r = await call('publishedData.upsert', { type: 'calendar.event', scope: 'global', key: 'mikvaot:' + id + ':' + when.getTime(),
        payload: { title, startsAt: iso, source: 'מקוואות', importance: 'normal', notes: [it.address + ', ' + it.city, it.phone && 'טל׳ ' + it.phone].filter(Boolean).join(' · ') } });
      if (r.success) done.push('נוסף ללוח השנה');
    }
    if ($('#rmNotify').checked) {
      const at = new Date(when.getTime() - (Number($('#rmBefore').value) || 0) * 60e3);
      if (at <= new Date()) toast('זמן ההתראה כבר עבר — לא נקבעה התראה');
      else {
        const r = await call('notifications.scheduleSystem', { title, body: [it.address + ', ' + it.city, it.phone].filter(Boolean).join(' · '), scheduledTime: at.toISOString() });
        if (r.success) done.push('נקבעה התראה');
      }
    }
    $('#infoScrim').hidden = true;
    call('ui.showSuccess', { message: done.length ? done.join(' · ') : 'לא נשמר דבר — בדקו הרשאות התוסף' });
  }

  // ── מקלדת ──
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#infoScrim').hidden) return $('#infoScrim').hidden = true;
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); }
  });

  // ── אתחול ──
  async function start(payload) {
    payload = payload || {};
    if (payload.theme) applyTheme(payload.theme); else { const r = await call('app.getTheme'); if (r.success) applyTheme(r.data); }
    const d = await call('storage.get', { key: 'data' });
    if (d.success && valid(d.data) && d.data.version > DATA.version) { DATA = d.data; localData = d.data; }
    // 1.3.2: נתונים שמורים באותו תאריך כמו המובנים הסתירו את החדשים (בתי דין בחו"ל ועוד) — עכשיו גוברים רק אם חדשים יותר
    else if (d.success && d.data) call('storage.remove', { key: 'data' });
    index();
    { const m = await call('storage.get', { key: 'mine' }); if (m.success && Array.isArray(m.data)) { state.mine = m.data.filter(x => x && x.mine && x.city && x.address); index(); } }
    { const h = await call('storage.get', { key: 'hideToolbar' }); state.hideTb = !!(h.success && h.data === true); }
    for (const k of ['favs', 'recent']) { const r = await call('storage.get', { key: k }); if (r.success && Array.isArray(r.data)) state[k] = r.data; }
    const v = await call('storage.get', { key: 'view' }); if (v.success && v.data && typeof v.data === 'object') Object.assign(state, v.data);
    const rs = payload.restore && payload.restore.state; if (rs) Object.assign(state, rs);
    let online = onlineOf(payload.connectivity);
    if (online == null) { const c = await call('app.getConnectivity'); online = c.success && c.data ? onlineOf(c.data) : !hasOtz; }
    setOnline(online);
    addEventListener('focus', recheckOnline); if (hasOtz) O.on('plugin.resumed', recheckOnline);
    $('#q').value = state.q || ''; render();
    // דיווח תקלות אוטומטי (רכיב משותף shared/report): תקלה שלא טופלה ← הצעה לשלוח דיווח קריסה דרך מערכת הדיווחים של אוצריא
    if (window.CrashReport) CrashReport.init({ call, plugin: 'מקוואות', version: VERSION });
    // המלצה על "אחת שאלתי" (רכיב משותף מ-KLI-MULON shared/promo): פופאפ בפתיחה מתפריט הכלים, לכל היותר פעם בשבוע
    if (window.AchatPromo) { try { AchatPromo.init({ call, plugin: 'מקוואות', links: { gh: REPO + '/releases/latest', store: 'https://otzaria.org/plugins/6ad9c9c92917198d739939b7' } }); AchatPromo.maybeShow(); } catch (e) {} }
    if (rs && rs.scroll) $('#list').scrollTop = rs.scroll;
  }
  if (hasOtz) {
    O.on('plugin.boot', start);
    O.on('theme.changed', applyTheme);
    // 1.9.0 (אוצריא 0.9.98.3): כפתור בשדות החיפוש של אוצריא (מופיע רק כשיש טקסט) — מעביר את הטקסט לחיפוש בתוסף
    O.on('search.fieldAction.invoked', p => {
      if (!p || p.actionId !== 'find-mikveh') return;
      const t = String(p.selectionEnd > p.selectionStart ? p.text.slice(p.selectionStart, p.selectionEnd) : p.text || '').trim();
      try { O.call('search.endFieldSession', { sessionId: p.sessionId }); } catch (e) {}
      if (!t) return; state.view = 'home'; state.tab = 'list'; $('#q').value = t; state.q = t; showTab(); render(); call('plugin.openSelf');
    });
    O.on('calendar.city_changed', () => { lastDay = null; dayTimes(); });
  } else start(null);
})();
