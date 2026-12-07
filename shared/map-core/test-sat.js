/* בדיקה לשכבת הלוויין של map-ui (3.4) ב-jsdom, בלי אוצריא ובלי רשת.
   הרצה: npm i --no-save jsdom && node shared/map-core/test-sat.js
   האריחים "נטענים" דרך o.satLoad מדומה, כך שאפשר לבדוק גם מצב מקוון וגם נפילת חיבור. */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const { JSDOM } = require('jsdom');
const src = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log('ok  ' + name); };
const tick = () => new Promise(r => setTimeout(r, 40));

function setup(opts, net) {
  const dom = new JSDOM('<!doctype html><html dir="rtl"><body><div id="m"></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://example.test/' });
  const w = dom.window;
  w.eval(src('map-core.js')); w.eval(src('map-ui.js'));
  const calls = [];
  const satLoad = (url, cb) => { calls.push(url); setTimeout(() => cb(net.up), 1); };
  const el = w.document.getElementById('m');
  const api = w.MapUI.mount(el, Object.assign({ points: [{ id: 1, name: 'מקווה', lat: 31.78, lon: 35.21 }], satLoad }, opts));
  const $ = id => w.document.getElementById(id);
  const openLayers = () => { if ($('mu-pop').hidden) $('mu-lb').click(); return $('mu-pop'); };
  const satBox = () => openLayers().querySelector('[data-mu-layer="sat"]');
  const toggle = on => { const c = satBox(); c.checked = on; c.dispatchEvent(new w.Event('change', { bubbles: true })); };
  return { w, el, api, calls, $, satBox, toggle };
}

(async () => {
  await t('בלי satellite: אין מתג, אין בקשת רשת, המפה כמו קודם', async () => {
    const T = setup({}, { up: true }); await tick();
    assert.strictEqual(T.calls.length, 0);
    assert.strictEqual(T.satBox(), null);
    assert.ok(T.$('mu-satattr').hidden);
  });

  await t('satellite + online:false (אוצריא מנותקת): אין מתג ואין בקשה', async () => {
    const T = setup({ satellite: true, online: false }, { up: true }); await tick();
    assert.strictEqual(T.calls.length, 0);
    assert.strictEqual(T.satBox(), null);
  });

  await t('satellite בלי חיבור: אריח הבדיקה נכשל והמתג מוסתר', async () => {
    const T = setup({ satellite: true }, { up: false }); await tick();
    assert.strictEqual(T.calls.length, 1);
    assert.ok(/s2cloudless-2024_3857\/default\/g\/2\/1\/2\.jpg$/.test(T.calls[0]), T.calls[0]);
    assert.strictEqual(T.satBox(), null);
    assert.strictEqual(T.api.satellite(), false);
  });

  await t('satellite עם חיבור: המתג מופיע, הפעלה מציירת אריחים וייחוס', async () => {
    const net = { up: true }, T = setup({ satellite: true }, net); await tick();
    assert.strictEqual(T.api.satellite(), true);
    const c = T.satBox(); assert.ok(c, 'יש מתג'); assert.strictEqual(c.checked, false, 'כבוי כברירת מחדל');
    assert.strictEqual(T.el.querySelectorAll('.mu-sat image').length, 0);
    T.toggle(true); await tick(); await tick();
    const imgs = T.el.querySelectorAll('.mu-sat image');
    assert.ok(imgs.length > 0, 'אריחים מצוירים');
    assert.ok(/^https:\/\/tiles\.maps\.eox\.at\//.test(imgs[0].getAttribute('href')));
    assert.ok(!T.$('mu-satattr').hidden && /Sentinel-2 cloudless 2024 by EOX/.test(T.$('mu-satattr').textContent));
    assert.strictEqual(T.w.localStorage.getItem('mapui-sat'), '1', 'הבחירה נזכרת');
    T.toggle(false); await tick();
    assert.strictEqual(T.el.querySelectorAll('.mu-sat image').length, 0);
    assert.ok(T.$('mu-satattr').hidden);
  });

  await t('החיבור נפל (אירוע offline): המתג והאריחים נעלמים, חזרה לרגיל; online מחזיר אותם', async () => {
    const net = { up: true }, T = setup({ satellite: true }, net); await tick();
    T.toggle(true); await tick(); await tick();
    assert.ok(T.el.querySelectorAll('.mu-sat image').length > 0);
    net.up = false; T.w.dispatchEvent(new T.w.Event('offline')); await tick();
    assert.strictEqual(T.el.querySelectorAll('.mu-sat image').length, 0);
    assert.strictEqual(T.satBox(), null);
    assert.ok(T.$('mu-satattr').hidden);
    net.up = true; T.w.dispatchEvent(new T.w.Event('online')); await tick(); await tick(); await tick();
    assert.ok(T.satBox(), 'המתג חזר');
    assert.ok(T.el.querySelectorAll('.mu-sat image').length > 0, 'הבחירה נשמרה והאריחים חזרו');
  });

  await t('אריחים נכשלים ברצף (חיבור נפל בלי אירוע): השכבה מוסתרת לבד', async () => {
    const net = { up: true }, T = setup({ satellite: true, center: [31.78, 35.21], zoom: 3 }, net); await tick();
    net.up = false; T.toggle(true);
    for (let i = 0; i < 6; i++) await tick();
    assert.ok(T.calls.length >= 3, "נוסו אריחים: " + T.calls.length);
    assert.strictEqual(T.api.satellite(), false);
    assert.strictEqual(T.satBox(), null);
  });

  console.log(`\n${n} בדיקות עברו`);
})().catch(e => { console.error(e); process.exit(1); });
