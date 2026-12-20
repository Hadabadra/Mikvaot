#!/usr/bin/env python3
"""העלאת גרסה למקוואות בלי לבנות מחדש את הנתונים:
   python3 tools/bump.py 3.1.5 "תבליט" ["תבליט"...]
   מעדכן manifest, hb-final-data (גרסה ו"מה חדש"), VERSION ב-app.js, CHANGELOG (שורת "הפיתוח מושהה" עוברת לגרסה החדשה בלבד),
   שורת MIKVAOT_CHANGELOG ב-data.js, ואורז mikvaot-<v>.otzplugin (pack.py)."""
import json, re, sys, os, subprocess, datetime
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(root, *a)
v, items = sys.argv[1], sys.argv[2:]
old = json.load(open(P('mikvaot/manifest.json'), encoding='utf-8'))['version']
for f in ['mikvaot/manifest.json', 'mikvaot/hb-final-data.js']:
    s = open(P(f), encoding='utf-8').read(); s = re.sub(r'("version":\s*")' + re.escape(old) + '"', r'\g<1>' + v + '"', s, count=1); open(P(f), 'w', encoding='utf-8').write(s)
cl = open(P('mikvaot-docs/CHANGELOG.md'), encoding='utf-8').read()
pause = next((l for l in cl.splitlines() if l.startswith('- **הפיתוח מושהה.**') or l.startswith('- **מאת חד בדרא')), None)
if pause: cl = cl.replace(pause + '\n', '', 1)
cl = cl.replace(' · הפיתוח מושהה', '')
today = datetime.date.today().strftime('%d.%m.%Y')
packer = os.environ.get('PACKER', 'C')   # #691: ראשי תיבות של מי שארז (C=Claude, צ, ח״א)
entry = f'## {v} — {today}\n' + ''.join(f'- {i}\n' for i in items) + (pause + '\n' if pause else '') + f'- _נארז ע״י: {packer}_\n' + '\n'
i = cl.index('\n## ') + 1; cl = cl[:i] + entry + cl[i:]
open(P('mikvaot-docs/CHANGELOG.md'), 'w', encoding='utf-8').write(cl)
CL = []
for blk in re.split(r"^## ", cl, flags=re.M)[1:]:
    head, *lines = blk.strip().splitlines(); vv, _, date = head.partition("—")
    CL.append({"v": vv.strip(), "date": date.strip(), "items": [l.lstrip("- ").strip() for l in lines if l.strip().startswith("-")]})
d = open(P('mikvaot/data.js'), encoding='utf-8').read().split('\n')
idx = next(k for k, l in enumerate(d) if l.startswith('window.MIKVAOT_CHANGELOG = '))
d[idx] = "window.MIKVAOT_CHANGELOG = " + json.dumps(CL, ensure_ascii=False) + ";"
open(P('mikvaot/data.js'), 'w', encoding='utf-8').write('\n'.join(d))
# גרסה בדיווחים ובאודות (app.js) — קודם הייתה קבועה על 3.1.2, וכל דיווח הגיע עם הגרסה הישנה
a = open(P('mikvaot/app.js'), encoding='utf-8').read()
a, n = re.subn(r"(const VERSION = ')[^']*'", lambda m: m.group(1) + v + "'", a, count=1); assert n == 1
open(P('mikvaot/app.js'), 'w', encoding='utf-8').write(a)
# "מה חדש" אחרי עדכון (hb-final-data.js) — מתוך אותו יומן, בלי קישורי markdown ובלי שורות האורזים
md = lambda t: re.sub(r'\*\*', '', re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)', lambda m: m.group(1) if re.match(r'[#\w-]*#\d+$', m.group(1)) else m.group(1) + ' ' + m.group(2), t))
hb = open(P('mikvaot/hb-final-data.js'), encoding='utf-8').read().split('\n')
k = next(k for k, l in enumerate(hb) if l.startswith('window.HB_FINAL_DATA = '))
obj = json.loads(hb[k][len('window.HB_FINAL_DATA = '):].rstrip(';'))
obj['changelog'] = [{"v": e["v"], "d": e["date"], "items": [md(i) for i in e["items"] if not i.startswith('_נארז') and not i.startswith('**מאת חד בדרא')]} for e in CL[:8]]
hb[k] = 'window.HB_FINAL_DATA = ' + json.dumps(obj, ensure_ascii=False) + ';'
open(P('mikvaot/hb-final-data.js'), 'w', encoding='utf-8').write('\n'.join(hb))
for f in os.listdir(root):
    if re.match(r'mikvaot-[\d.]+\.otzplugin$', f): os.remove(P(f))
subprocess.check_call(['python3', P('mikvaot-build/pack.py'), P('mikvaot'), P(f'mikvaot-{v}.otzplugin')])
print('bumped', old, '->', v)
