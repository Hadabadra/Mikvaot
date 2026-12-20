#!/usr/bin/env python3
"""בדיקת תקינות לנתוני המקוואות (רצה ב-CI לפני כל שחרור): שדות חובה, סוג, קואורדינטות, טלפונים, כפילויות."""
import json, os, re, sys
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(H, "mikvaot-data.json"), encoding="utf-8"))
err, warn = [], []
ids = set()
for i, it in enumerate(d["items"]):
    w = f'{it.get("city")} | {it.get("address")}'
    for k in ("id", "type", "city", "address"):
        if not it.get(k): err.append(f"חסר {k}: {w}")
    if it.get("type") not in ("women", "men", "kelim", "unknown"): err.append(f"סוג לא מוכר {it.get('type')}: {w}")
    if it.get("id") in ids: err.append(f"מזהה כפול: {it.get('id')}")
    ids.add(it.get("id"))
    if it.get("lat") is not None and not (-90 <= it["lat"] <= 90 and -180 <= it["lon"] <= 180): err.append(f"קואורדינטות שגויות: {w}")
    if it.get("city") not in d["cities"]: err.append(f"עיר בלי רשומת עיר: {w}")
    p = re.sub(r"[^\d+]", "", it.get("phone") or "")
    if it.get("phone") and len(p) < 7: warn.append(f"טלפון קצר: {it['phone']} ({w})")
# #73: "שעות" ברירת המחדל של דפי זהב אינן שעות המקווה
DZ_DEFAULT = "א'–ה' 7:30–19:30 · ו' 9:00–13:00"
for it in d["items"]:
    if it.get("hours") == DZ_DEFAULT: err.append(f'שעות ברירת מחדל של דפי זהב (#73): {it.get("city")} | {it.get("address")}')
    # #70: במקווה מדיווח משתמש — הכתובת לא נכנסת לשם
    if "github.com/Hadabadra/Mikvaot/issues" in (it.get("src") or "") and it.get("name") and it["name"].strip() == it["address"].strip():
        err.append(f'שם זהה לכתובת במקווה מדיווח משתמש (#70): {it.get("city")} | {it.get("address")}')
# #70: הכתובת לא משמשת כשם גם בתצוגה (מפה, תצוגה מקדימה, ייצוא) — מקווה בלי שם מוצג לפי הסוג
app = open(os.path.join(H, "mikvaot/app.js"), encoding="utf-8").read()
for pat in (r"name \|\| \w+\.hood \|\| \w+\.address", r"join\(' · '\) \|\| it\.address"):
    if re.search(pat, app): err.append(f"app.js: הכתובת משמשת כשם כשאין שם (#70): {pat}")
# הגרסה בדיווחים ובאודות = גרסת ה-manifest (עד 3.5.0 נשארה 3.1.2 בכל דיווח)
mv = json.load(open(os.path.join(H, "mikvaot/manifest.json"), encoding="utf-8"))["version"]
av = re.search(r"const VERSION = '([^']*)'", app)
if not av or av.group(1) != mv: err.append(f"VERSION ב-app.js ({av and av.group(1)}) שונה מגרסת ה-manifest ({mv}) — tools/bump.py")
hbv = re.search(r'"version": "([^"]*)"', open(os.path.join(H, "mikvaot/hb-final-data.js"), encoding="utf-8").read())
if not hbv or hbv.group(1) != mv: err.append(f"גרסה ב-hb-final-data.js ({hbv and hbv.group(1)}) שונה מגרסת ה-manifest ({mv})")
for e in err: print("שגיאה:", e)
for x in warn[:30]: print("אזהרה:", x)
print(f"{len(d['items'])} רשומות · {len(err)} שגיאות · {len(warn)} אזהרות")
sys.exit(1 if err else 0)
