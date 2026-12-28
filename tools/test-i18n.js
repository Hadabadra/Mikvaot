/* בדיקת שכבת שפת הממשק (i18n.js) ב-jsdom: auto/en/he, בלי טעינה מחדש בזיהוי. */
const fs = require('fs');
const path = require('path');
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); }
catch (e) { console.log('SKIP: jsdom is not installed'); process.exit(0); }

const REPO = path.join(__dirname, '..');
const SUB = path.join(REPO, 'mikvaot');
const html = fs.readFileSync(path.join(SUB, 'index.html'), 'utf8');
const i18n = fs.readFileSync(path.join(SUB, 'i18n.js'), 'utf8');

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) fails++; };

function boot({ locale, stored, navigatorLang }) {
  const vc = new VirtualConsole();
  let reloads = 0;
  vc.on('jsdomError', (e) => { if (/navigation/i.test(String(e && e.message))) reloads++; });
  const dom = new JSDOM(html, { url: 'http://localhost/plugin/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  if (stored) w.localStorage.setItem('mikvaot-lang', stored);
  if (locale) {
    w.Otzaria = { _ev: {}, on(name, cb) { (this._ev[name]=this._ev[name]||[]).push(cb); }, call: async () => ({ data: { locale } }) };
  }
  Object.defineProperty(w.navigator, 'language', { value: navigatorLang || 'en-US', configurable: true });
  w.eval(i18n);
  return { w, reloads: () => reloads };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // auto + English Otzaria -> English, no reload
  let s = boot({ locale: 'en-US', navigatorLang: 'he-IL' });
  await wait(80);
  let d = s.w.document;
  ok(d.documentElement.getAttribute('lang') === 'en', 'auto + English Otzaria -> lang=en');
  ok(d.documentElement.getAttribute('dir') === 'ltr', 'auto + English Otzaria -> dir=ltr');
  ok(s.reloads() === 0, 'no reload during auto detection (reloads=' + s.reloads() + ')');

  // auto + Hebrew Otzaria -> Hebrew, no reload
  s = boot({ locale: 'he-IL', navigatorLang: 'en-US' });
  await wait(80);
  d = s.w.document;
  ok(d.documentElement.getAttribute('lang') === 'he', 'auto + Hebrew Otzaria -> Hebrew');
  ok(s.reloads() === 0, 'no reload in Hebrew auto');

  // stored en
  s = boot({ stored: 'en', navigatorLang: 'he-IL' });
  await wait(80);
  ok(s.w.document.documentElement.getAttribute('lang') === 'en', 'stored en -> English');

  // manual he from English reloads once, guarded
  s = boot({ stored: 'en' });
  await wait(80);
  s.w.MIKVAOT_I18N.setChoice('he');
  ok(s.reloads() === 1, 'manual he from English reloads once (' + s.reloads() + ')');
  s.w.MIKVAOT_I18N.setChoice('he');
  ok(s.reloads() === 1, 'a second manual he does not reload again (guard)');
  ok(s.w.localStorage.getItem('mikvaot-lang') === 'he', 'choice saved as he');

  // manual en applies in place
  s = boot({ stored: 'he' });
  await wait(80);
  s.w.MIKVAOT_I18N.setChoice('en');
  ok(s.w.document.documentElement.getAttribute('lang') === 'en', 'manual en applies in place');
  ok(s.reloads() === 0, 'manual en does not reload');

  console.log(fails ? 'FAILURES: ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();