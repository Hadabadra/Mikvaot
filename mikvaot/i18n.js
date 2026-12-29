/* תרגום ממשק מקוואות לאנגלית: מילון מחרוזות מדויקות + תבניות, כמו בגבולות עירוב. תוכן הנתונים (כתובות, הערות) נשאר כמו במקור.
 *
 * בחירת שפה (מפתח mikvaot-lang): 'auto' (ברירת מחדל — לפי שפת אוצריא) | 'he' | 'en'.
 * 'auto' לא מרענן את הדף לעולם: כשהתשובה היא אנגלית מתרגמים במקום, דרך ה-DOM.
 * רענון מותר רק בבחירה ידנית של עברית/אוטומטי כשה-DOM כבר מתורגם — ומוגן בדגל
 * sessionStorage, כדי שלא ייווצר לופ רענון (הבאג: אוצריא באנגלית → רענון → רענון…).
 */
(function () {
  'use strict';
  const C = {
    'אביטל': 'Avital', 'אופקים': 'Ofakim', 'אזור': 'Azor', 'אילת': 'Eilat', 'אשדוד': 'Ashdod', 'אשקלון': 'Ashkelon', 'באר שבע': 'Beer Sheva', 'ביריה': 'Biria',
    'בית אל': 'Beit El', 'בית שמש': 'Beit Shemesh', 'בני ברק': 'Bnei Brak', 'בת ים': 'Bat Yam', 'גבעת שמואל': 'Givat Shmuel', 'גבעתיים': 'Givatayim',
    'גליל תחתון': 'Lower Galilee', 'גן יבנה': 'Gan Yavne', 'זכרון יעקב': 'Zichron Yaakov', 'חולון': 'Holon', 'חיפה': 'Haifa', 'טבריה': 'Tiberias', 'טירת כרמל': 'Tirat Carmel',
    'יהוד-מונוסון': 'Yehud-Monosson', 'ייט"ב': 'Yitav', 'יצהר': 'Yitzhar', 'ירושלים': 'Jerusalem', 'כפר חב"ד': 'Kfar Chabad', 'לוד': 'Lod', 'מגדל': 'Migdal',
    'מגדל העמק': 'Migdal HaEmek', 'מודיעין עילית': 'Modiin Illit', 'מודיעין-מכבים-רעות': 'Modiin-Maccabim-Reut', 'מטולה': 'Metula', 'מעלה אדומים': 'Maale Adumim',
    'מעלה אפרים': 'Maale Efraim', 'מעלות-תרשיחא': 'Maalot-Tarshiha', 'נהריה': 'Nahariya', 'נוף הגליל': 'Nof HaGalil', 'נופית': 'Nofit', 'נתניה': 'Netanya', 'עלי': 'Eli',
    'עפולה': 'Afula', 'עפולה עילית': 'Afula Illit', 'ערד': 'Arad', 'פתח תקווה': 'Petah Tikva', 'צפת': 'Safed', 'קרית אונו': 'Kiryat Ono', 'קרית ארבע': 'Kiryat Arba',
    'קרית אתא': 'Kiryat Ata', 'קרית גת': 'Kiryat Gat', 'קרית שמואל': 'Kiryat Shmuel', 'קרית שמונה': 'Kiryat Shmona', 'רמת גן': 'Ramat Gan', 'רמת השרון': 'Ramat HaSharon',
    'שכונת יעקב': 'Shchunat Yaakov', 'תל אביב-יפו': 'Tel Aviv-Yafo', 'תל מונד': 'Tel Mond', 'ראשון לציון': 'Rishon LeZion', 'תל אביב': 'Tel Aviv',
    'אלעד': 'Elad', 'ביתר עילית': 'Beitar Illit', 'גבעת זאב': 'Givat Ze’ev', 'גני תקווה': 'Ganei Tikva', 'מירון': 'Meron'
  };
  const K = { 'ארצות הברית': 'USA', 'בריטניה': 'UK', 'צרפת': 'France', 'קנדה': 'Canada', 'מקסיקו': 'Mexico', 'ארגנטינה': 'Argentina', 'ברזיל': 'Brazil', 'גרמניה': 'Germany', 'רוסיה': 'Russia',
    'אוקראינה': 'Ukraine', 'איטליה': 'Italy', 'ספרד': 'Spain', 'שווייץ': 'Switzerland', 'בלגיה': 'Belgium', 'הולנד': 'Netherlands', 'אוסטרליה': 'Australia', 'דרום אפריקה': 'South Africa',
    'מרוקו': 'Morocco', 'קולומביה': 'Colombia', 'יפן': 'Japan', 'הודו': 'India', 'סין': 'China', 'פנמה': 'Panama', 'שוודיה': 'Sweden', 'אוסטריה': 'Austria', 'פורטוגל': 'Portugal',
    'יוון': 'Greece', 'אורוגוואי': 'Uruguay', 'בלארוס': 'Belarus', 'קפריסין': 'Cyprus', 'הונגריה': 'Hungary', 'פולין': 'Poland', 'רומניה': 'Romania', 'צ\'כיה': 'Czechia', 'צ\'ילה': 'Chile', 'פרו': 'Peru',
    'אוזבקיסטן': 'Uzbekistan', 'תאילנד': 'Thailand', 'טורקיה': 'Turkey', 'אירלנד': 'Ireland', 'דנמרק': 'Denmark', 'נורווגיה': 'Norway', 'פינלנד': 'Finland', 'בולגריה': 'Bulgaria', 'ליטא': 'Lithuania', 'לטביה': 'Latvia',
    'אזרבייג\'ן': 'Azerbaijan', 'אסטוניה': 'Estonia', 'אקוודור': 'Ecuador', 'גאורגיה': 'Georgia', 'גואטמלה': 'Guatemala', 'דרום קוריאה': 'South Korea', 'הונג קונג': 'Hong Kong', 'הפיליפינים': 'Philippines', 'הרפובליקה הדומיניקנית': 'Dominican Republic', 'וייטנאם': 'Vietnam', 'ונצואלה': 'Venezuela', 'טאיוואן': 'Taiwan', 'מולדובה': 'Moldova', 'ניגריה': 'Nigeria', 'ניו זילנד': 'New Zealand', 'סינגפור': 'Singapore', 'סלובקיה': 'Slovakia', 'סרביה': 'Serbia', 'פרגוואי': 'Paraguay', 'קונגו': 'Congo', 'קוסטה ריקה': 'Costa Rica', 'קזחסטן': 'Kazakhstan', 'קמבודיה': 'Cambodia', 'קניה': 'Kenya', 'קרואטיה': 'Croatia', 'תוניסיה': 'Tunisia' };
  const W = Object.assign({}, (window.MapUI && window.MapUI.EN) || {}, C, {
    'מקוואות': 'Mikvaot', 'מיקום': 'Location', 'חוברות': 'Booklets', 'הלכות': 'Halacha', 'מקווה משלי': 'My mikveh', 'הוספת מקווה משלי': 'Add my own mikveh', 'אודות': 'About', 'אודות, מקורות ועדכון נתונים': 'About, sources and data updates', 'ארגונים': 'Organizations', 'ארגונים ומועצות דתיות — טלפונים ואתרים': 'Organizations and religious councils: phones and sites',
    'גברים': 'Men', 'נשים': 'Women', 'כלים': 'Utensils', 'מקווה': 'Mikveh', 'הדפסה': 'Print', 'הדפסה / שמירה כ-PDF של הרשימה המוצגת': 'Print / save the displayed list as PDF', 'הכל': 'All',
    'המיקום שלי': 'My location', 'המיקום שלי — העיר הקרובה': 'My location: nearest city', 'הצגת/הסתרת רשימת הערים': 'Show/hide city list', 'חו"ל': 'Abroad', 'חיפוש': 'Search', 'ייצוא': 'Export', 'ייצוא הרשימה לטקסט להעתקה': 'Export the list as text',
    'ישראל': 'Israel', 'כל הערים': 'All cities', 'מועדפים': 'Favorites', 'מפה': 'Map', 'רשימה': 'List', 'מפה (בפיתוח)': 'Map (in development)', 'נגיש בלבד': 'Accessible only', 'סגירה': 'Close', 'סינון ערים': 'Filter cities',
    'עיר, שכונה או רחוב': 'City, neighborhood or street', 'עם שעות': 'With hours', 'ערים': 'Cities', 'רשימת ערים': 'City list',
    'השעות משתנות בין קיץ לחורף ובערבי שבת וחג — יש לאמת בטלפון לפני ההגעה. לכל שאלה: רב הקהילה והאחראית/האחראי במקווה.': 'Hours vary between summer and winter and on Shabbat and holiday eves. Please verify by phone before going. For any question, ask your community rabbi and the mikveh attendant.',
    'במפה': 'On map', 'פתיחה במפה': 'Open in maps', 'העתקת כתובת': 'Copy address', 'תזכורת / יומן': 'Reminder / calendar', 'דיווח על טעות': 'Report an error', 'העתק': 'Copy', 'טלפון': 'Phone', 'אחראי/ת': 'Attendant', 'שעות': 'Hours', 'נגישות': 'Accessibility',
    'לא פורסמו — יש לברר בטלפון': 'Not published: please call', 'סגור לפי המקור': 'Closed per source', 'נגישות חלקית': 'Partial accessibility', 'נגישות בסיסית': 'Basic accessibility', 'נגישות מלאה': 'Full accessibility', 'נגישות מלאה כולל מנוף': 'Full accessibility incl. lift',
    'לא נמצאה עיר': 'No city found', 'מועדפים ': 'Favorites', 'יומן שינויים': 'Changelog', 'תכנון והמשך': 'Plans', 'חזרה': 'Back', 'סגירה ': 'Close', 'פתיחה בדפדפן': 'Open in browser', 'העתקת קישור': 'Copy link',
    'טעינת קובץ נתונים': 'Load data file', 'חזרה לנתונים המובנים': 'Back to built-in data', 'דיווח על מקווה חסר': 'Report a missing mikveh', 'יומן שינויים מלא': 'Full changelog', 'עדכון נתונים': 'Data update', 'פרטיות': 'Privacy',
    'מקורות הנתונים (באישור)': 'Data sources (with permission)', 'בדיקת עדכון נתונים (בקרוב)': 'Check for data update (coming soon)', 'הוספת מקווה משלי (בקרוב)': 'Add my own mikveh (coming soon)',
    'האפשרות הזו מתוכננת ועדיין לא עובדת. היא מסומנת כאן כדי שיהיה ברור איך תיראה. מחכה לעזרה, הצטרפות:': 'This option is planned and does not work yet. It is shown here so you can see how it will look. Looking for help, join:',
    'הצגה ברשימה': 'Show in list', 'רכיב המפה לא נטען.': 'The map component did not load.', 'הכתובת הועתקה': 'Address copied', 'הרשימה הועתקה': 'List copied', 'הקישור הועתק': 'Link copied', 'הועתק': 'Copied',
    'ללא סוג': 'Unspecified type', 'מקווה חסר': 'Missing mikveh', 'תודה! הדיווח נשלח למפתחת התוסף': 'Thank you! The report was sent to the plugin developer', 'מאתר מיקום…': 'Locating…', 'נוסף ללוח השנה': 'Added to calendar', 'נקבעה התראה': 'Reminder set',
    'ייצוא להעתקה': 'Export for copying', 'ארגונים ומועצות דתיות': 'Organizations and religious councils', 'חורף': 'Winter', 'קיץ': 'Summer',
    // ── בחירת שפה ──
    'שפת ממשק': 'Interface language', 'לפי אוצריא (ברירת מחדל)': 'Follow Otzaria (default)', 'עברית': 'Hebrew',
    // ── סרגל, כרטיסים וחלונות ──
    'תצוגה': 'View', 'תצוגה מקדימה': 'Preview', 'עריכה': 'Edit', 'מחיקה': 'Delete', 'שמירה': 'Save', 'ביטול': 'Cancel', 'שליחה': 'Send',
    'פנייה כללית': 'General inquiry', 'שליחה לכולם': 'Send to all', 'שליחה דרך אוצריא': 'Send through Otzaria', 'שליחה בגיטהאב': 'Send on GitHub',
    'ניווט Waze': 'Waze directions', 'הרבנות באזור': 'Rabbinate in the area', 'במפת התוסף': 'In the plugin map', 'מפת האזור — ': 'Area map: ',
    'הערה': 'Note', 'כתובת': 'Address', 'עיר': 'City', 'שכונה': 'Neighborhood', 'רחוב': 'Street', 'סוג': 'Type', 'שם': 'Name', 'כותרת': 'Title', 'תיאור': 'Description',
    'לא נמצא': 'Not found', 'לא נמצאו תוצאות': 'No results', 'כתבו כאן': 'Type here', 'שמירה בשם': 'Save as', 'מה צריך לתקן': 'What needs to be fixed',
    'עריכת מקווה משלי': 'Edit my mikveh', 'שלי': 'Mine', 'מועדפים שלי': 'My favorites', 'נצפו לאחרונה': 'Recently viewed',
    'אין עדיין מועדפים. לחצו על הכוכב בכרטיס מקווה או בדף עיר.': 'No favorites yet. Click the star on a mikveh card or on a city page.',
    'סינון לפי עיר או שם': 'Filter by city or name', 'למשל: הצעה לסינון לפי שעות': 'For example: a suggestion to filter by hours',
    'למשל: הטלפון השתנה, השעות לא נכונות, השם חסר': 'For example: the phone changed, the hours are wrong, the name is missing',
    '31.78, 35.21 (אפשר להדביק מ-Google Maps)': '31.78, 35.21 (you can paste from Google Maps)',
    'מוקד העירוב': 'Eruv Hotline', 'חנות התוספים של אוצריא': 'Otzaria plugin store',
    'סרגל הקורא': 'Reader toolbar', 'פותח את התוסף מתוך ספר פתוח': 'Opens the plugin from an open book',
    'לא ניתנים להסתרה כאן: כפתורים בשדות החיפוש': 'Cannot be hidden here: buttons in search fields',
    'כל הזכויות שמורות': 'All rights reserved', 'מאת חד בדרא (Hadabadra)': 'By Hadabadra',
    'עדיין אין ארגון שתומך בתוסף.': 'No organization supports this plugin yet.',
    'רוב החומר מאתר ארגון טהרת המשפחה, mikvah.org': 'Most of the material is from the Taharat HaMishpacha organization, mikvah.org',
    '(ועוד: מועצות דתיות, עיריות ודפי זהב)': '(and more: religious councils, municipalities and Yellow Pages)',
    'מדריך מעשי בלבד, יש לאמת שעות בטלפון לפני ההגעה.': 'A practical guide only. Verify the hours by phone before you go.',
    'המפות להתמצאות בלבד.': 'The maps are for orientation only.',
    'פותח את Google Maps בדפדפן — אתר חיצוני': 'Opens Google Maps in the browser: external site',
    'פותח ניווט ב-Waze בדפדפן — אתר חיצוני': 'Opens Waze directions in the browser: external site',
    'מציג את המקווה בלשונית המפה של התוסף (בלי אינטרנט)': 'Shows the mikveh in the plugin map tab (no internet)',
    // ── מה חדש / כפתורים באוצריא (hb-final.js) ──
    'מה חדש': 'What’s new', 'הבנתי': 'Got it', 'קוד המקור': 'Source code',
    'מעוניינים לעזור בפיתוח?': 'Want to help with development?',
    '⭐ לדירוג התוסף בחנות': '⭐ Rate the plugin in the store',
    'כוכב למפתח בגיטהאב': 'Star the developer on GitHub',
    'כפתורים באוצריא': 'Buttons in Otzaria', 'כפתורים באוצריא…': 'Buttons in Otzaria…',
    'אפשר לאשר את ההרשאות ולבחור רק חלק מהכפתורים. מתג דלוק — הכפתור מוצג; כיבוי מסתיר אותו מיד.': 'You can approve the permissions and choose only some of the buttons. Switch on: the button shows. Switch off: it hides at once.',
    'מתג דלוק — הכפתור מוצג באוצריא. כיבוי מסתיר אותו מיד; ההרשאות נשארות כמו שהן.': 'Switch on: the button shows in Otzaria. Switch off: it hides at once. The permissions stay as they are.',
    'התוסף לא מוסיף כפתורים מחוץ לדף שלו.': 'The plugin adds no buttons outside its own page.',
    'אין פירוט נוסף.': 'No more details.',
    'הפיתוח מושהה 🙏': 'Development is paused 🙏',
    'חדש: בוחרים אילו כפתורים יופיעו.': 'New: choose which buttons show.',
    'ארגונים, מועצות דתיות, בתי דין ורבנויות — טלפונים ואתרים': 'Organizations, religious councils, courts and rabbinates: phones and sites',
    'הלכות טבילה וטבילת כלים — מקורות בספריית אוצריא': 'Laws of immersion and utensil immersion: sources in the Otzaria library',
    'אודות, מקורות ועדכון נתונים': 'About, sources and data updates',
  });
  // ── אודות, הלכות, ארגונים, דף עיר ומפה (3.7.0) ──
  Object.assign(W, K, {
    'מקוואות בארץ': 'Mikvaot in Israel', 'כל הערים (לפי מספר מקוואות)': 'All cities (by number of mikvaot)',
    'התוסף אינו עוסק בהלכה.': 'This plugin does not deal with Jewish law.',
    'לכל שאלה — רב הקהילה והאחראית/האחראי במקווה. השעות משתנות; יש לאמת בטלפון לפני ההגעה.': 'For any question, ask your community rabbi and the mikveh attendant. Hours change; verify by phone before you go.',
    'הנתונים שייכים למקורותיהם ומוצגים כאן באישורם. מקווה שמופיע בכמה מקורות מוצג פעם אחת, והמקורות הנוספים מצוינים בכרטיס.': 'The data belongs to its sources and is shown here with their permission. A mikveh listed by several sources is shown once, and the other sources are noted on its card.',
    'אפשר לטעון קובץ נתונים מעודכן (mikvaot-data.json) מדף ההורדות של התוסף.': 'You can load an updated data file (mikvaot-data.json) from the plugin download page.',
    'המפה המשותפת': 'The shared map',
    'לשונית המפה משותפת לארבעה תוספים: כיוון תפילה, מקוואות, גבולות עירוב ועינים למקרא. הקוד במקום אחד (Hadabadra/Mikvaot, תיקייה shared), וכל תיקון מגיע לכולם. בכפתור השכבות שעל המפה פותחים את השכבות של התוספים האחרים באותו מקום.': 'The map tab is shared by four plugins: Prayer Direction, Mikvaot, Eruv Borders and Einayim LaMikra. The code is in one place (Hadabadra/Mikvaot, folder shared), so every fix reaches all of them. The layers button on the map opens the other plugins’ layers at the same place.',
    'הורדת מפת ישראל איכותית (לשימוש בלי אינטרנט)': 'Download a detailed map of Israel (for offline use)', 'הסבר על המפה המשותפת': 'About the shared map',
    'כיוון תפילה בחנות': 'Prayer Direction in the store', 'גבולות עירוב בחנות': 'Eruv Borders in the store', 'עינים למקרא בחנות': 'Einayim LaMikra in the store',
    'המלצה': 'Recommendation', 'אחת שאלתי': 'Achat Shaalti', '— הופך את המחשב לאוצריא ו-Word בלבד, כדי ללמוד בלי להתפזר.': ': turns the computer into Otzaria and Word only, so you can learn without distractions.',
    'להורדה ↗': 'Download ↗', 'להסבר בפורום ↗': 'Explanation in the forum ↗', 'שמור דף הסבר': 'Save info page', 'הצג המלצות': 'Show recommendations',
    'הודעה קטנה על "אחת שאלתי", לכל היותר פעם בשבוע': 'A small note about “Achat Shaalti”, at most once a week',
    'דיווח תקלות': 'Problem reports', 'הצעת דיווח קריסה': 'Offer a crash report',
    'כשמשהו נתקע — הודעה קטנה, פעם אחת בכל הפעלה, שמציעה לשלוח דיווח דרך אוצריא (רק באישורכם)': 'When something gets stuck, a small note (once per session) offers to send a report through Otzaria (only with your approval)',
    'כפתור "מקוואות" בסרגל הקורא': '“Mikvaot” button in the reader toolbar',
    'התוסף אינו שולח את המיקום שלכם לשום שרת. חיפוש כתובת עם מספר בית במפה נשלח ל-OpenStreetMap רק כשאתם מחפשים, ורק כשאוצריא מחוברת. המיקום משמש רק למיון לפי מרחק, ונשאר במכשיר. התוסף עובד בלי אינטרנט. דיווח דרך אוצריא או GitHub נשלח רק אם בחרתם לשלוח.': 'The plugin does not send your location to any server. An address search with a house number on the map is sent to OpenStreetMap only when you search, and only when Otzaria is online. Your location is used only to sort by distance and stays on the device. The plugin works offline. A report through Otzaria or GitHub is sent only if you choose to send it.',
    'דף התוסף:': 'Plugin page:', 'שרשור הדיווחים בפורום אוצריא:': 'Report thread in the Otzaria forum:',
    '© כל הזכויות שמורות — מקוואות, תוסף לאוצריא.': '© All rights reserved. Mikvaot, a plugin for Otzaria.',
    '⭐ תנו כוכב לחיים אליעזר שלמה בגיטהאב': '⭐ Give a star to Chaim Eliezer Shlomo on GitHub',
    'הלכות — מקורות': 'Halacha: sources',
    'מקורות ההלכות נפתחים כאן בספריית אוצריא. התוסף אינו פוסק הלכה: לכל שאלה למעשה — לרב, ובמקווה — לאחראית המקווה.': 'The halachic sources open in the Otzaria library. The plugin does not rule on Jewish law: for any practical question ask a rabbi, and at the mikveh ask the attendant.',
    'טבילת כלים': 'Immersing utensils', 'טבילה': 'Immersion', 'יורחב אחרי קבלת חומר מורחב יותר.': 'Will be expanded when more material arrives.',
    'טלפונים ואתרים מהמקורות הרשמיים, מדפי זהב ומאתרי הגופים עצמם. לפני הגעה כדאי לאמת בטלפון.': 'Phones and websites from official sources, Yellow Pages and the organizations’ own sites. Verify by phone before you go.',
    'הוספה למועדפים': 'Add to favorites', '+ מקווה משלי': '+ My mikveh',
    'סביבה קרובה': 'Nearby', 'כדור': 'Globe', '1000 ק"מ': '1000 km', 'הוספת קובץ: רחובות או שכבה': 'Add a file: streets or a layer'
  });
  // ── טפסים, הודעות ומפה (3.7.1) ──
  Object.assign(W, {
    'חד בדרא, המפתח הראשי, השהה את עבודתו — הפיתוח ממשיך 🙏': 'Hadabadra, the lead developer, has paused his work. Development continues 🙏',
    'חד בדרא, המפתח הראשי של התוסף, השהה את עבודתו, כי היא גזלה מזמן הלימוד. הפיתוח לא נעצר: חיים אליעזר שלמה הצטרף להמשך הפיתוח. ברכות ותודה רבה לו! ומי שעוד רוצה לעזור בפיתוח — מוזמן, הקישורים כאן.': 'Hadabadra, the lead developer of the plugin, has paused his work because it took time from his Torah study. Development has not stopped: Chaim Eliezer Shlomo has joined to continue it. Congratulations and many thanks to him! Anyone else who wants to help is welcome; the links are here.',
    'אפשר לאשר את ההרשאות ולהשאיר רק חלק מהכפתורים שהתוסף מוסיף לאוצריא — בהגדרות התוסף ← „כפתורים באוצריא“.': 'You can approve the permissions and keep only some of the buttons the plugin adds to Otzaria: plugin settings → “Buttons in Otzaria”.',
    'מקוואות בחו"ל': 'Mikvaot abroad',
    'אין מקוואות שמתאימים לסינון. נקו את הסינון למעלה.': 'No mikvaot match the filter. Clear the filter above.',
    'מקווה חסר?': 'Missing mikveh?', 'או "אודות" ← "דיווח על מקווה חסר".': 'or “About” → “Report a missing mikveh”.',
    'הורדה': 'Download', 'העתקה': 'Copy', 'העתקת הכל': 'Copy all', 'שמירה כקובץ': 'Save as file',
    'תאריך ושעה': 'Date and time', 'התראה לפני (דקות)': 'Notify before (minutes)', 'הוספה ללוח השנה של אוצריא': 'Add to the Otzaria calendar', 'התראת מערכת': 'System notification',
    'התזכורת נשמרת רק במחשב שלך. הכותרת ניתנת לשינוי.': 'The reminder is saved only on your computer. You can change the title.',
    'מה צריך לתקן? *': 'What needs to be fixed? *', 'פתיחת דיווח ב-GitHub': 'Open a GitHub report', 'שליחת הפנייה': 'Send the inquiry',
    'דיווח ב-GitHub הוא פומבי וצריך חשבון GitHub; הקישור נפתח בדפדפן.': 'A GitHub report is public and needs a GitHub account; the link opens in the browser.',
    '📜 הפניות ששלחתי': '📜 Reports I sent',
    'שאלה, בקשה, הצעה לשיפור או כל דבר אחר על התוסף. לטעות בפרטי מקווה — הכפתור "דיווח על טעות" בכרטיס המקווה.': 'A question, request, suggestion or anything else about the plugin. For a mistake in a mikveh’s details, use “Report an error” on its card.',
    'נושא': 'Subject', 'הפנייה': 'Your message', 'המשך לשליחה': 'Continue to send',
    'חובה למלא עיר ולפחות פרט אחד נוסף.': 'Fill in the city and at least one more detail.', 'עיר *': 'City *', 'מקור / הערה': 'Source / note', 'נא למלא עיר.': 'Please fill in the city.',
    'רשומה אישית: נשמרת רק במחשב הזה ומופיעה ברשימה, בחיפוש, במועדפים ובמפה (אם הוזנו נקודות ציון). אפשר לשלוח אותה למפתחת כדי שתתווסף לכולם.': 'A personal entry: saved only on this computer and shown in the list, search, favorites and map (if you enter coordinates). You can send it to the developer to add it for everyone.',
    'שם המקווה': 'Mikveh name', 'כתובת *': 'Address *', 'רחוב ומספר': 'Street and number', 'נקודות ציון': 'Coordinates', 'למשל: בני ברק': 'For example: Bnei Brak', 'למשל: א׳–ה׳ 19:00–23:00': 'For example: Sun–Thu 19:00–23:00', 'לא ידוע': 'Unknown',
    'במועדפים': 'In favorites', 'הסרה מהמועדפים': 'Remove from favorites', 'מועדף': 'Favorite', 'העתקת המספר': 'Copy number', 'ממוין לפי מרחק ממך': 'Sorted by distance from you', 'מקוואות שסוגם לא צוין במקור': 'Mikvaot whose type the source does not state',
    // הלכות
    'שולחן ערוך יורה דעה, סימן קכ': 'Shulchan Aruch Yoreh Deah, siman 120', 'קיצור שולחן ערוך, סימן לז': 'Kitzur Shulchan Aruch, siman 37',
    'שולחן ערוך יורה דעה, סימן קצח': 'Shulchan Aruch Yoreh Deah, siman 198', 'שולחן ערוך יורה דעה, סימן קצט': 'Shulchan Aruch Yoreh Deah, siman 199',
    'שולחן ערוך יורה דעה, סימן ר': 'Shulchan Aruch Yoreh Deah, siman 200', 'שולחן ערוך יורה דעה, סימן רא': 'Shulchan Aruch Yoreh Deah, siman 201', 'שולחן ערוך יורה דעה, סימן רב': 'Shulchan Aruch Yoreh Deah, siman 202',
    'קיצור שולחן ערוך — חיפוש "טבילה" בספרייה': 'Kitzur Shulchan Aruch: search “טבילה” in the library',
    // הודעות קצרות
    'ההעתקה נכשלה': 'Copy failed', 'אוצריא במצב מנותק: קישורים חיצוניים כבויים': 'Otzaria is offline: external links are off', 'חובה למלא עיר וכתובת': 'Fill in the city and the address',
    'המקווה נשמר במחשב הזה': 'The mikveh was saved on this computer', 'המקווה האישי נמחק': 'Your mikveh was deleted', 'הדיווח לא נשלח': 'The report was not sent', 'הפרטים הועתקו': 'Details copied', 'הקובץ נשמר': 'File saved',
    'הכפתור יופיע בסרגל הקורא': 'The button will show in the reader toolbar', 'הכפתור הוסתר מסרגל הקורא': 'The button is hidden from the reader toolbar', 'חזרה לנתונים המובנים': 'Back to built-in data',
    'נא לבחור תאריך ושעה': 'Please choose a date and time', 'זמן ההתראה כבר עבר — לא נקבעה התראה': 'The notification time has passed; none was set',
    'לא התקבל מיקום. התקינו את הגשר "אחת שאלתי", בחרו עיר בלוח השנה של אוצריא, או בחרו עיר מהרשימה.': 'No location received. Install the “Achat Shaalti” bridge, choose a city in the Otzaria calendar, or choose a city from the list.',
    // מפה: שכבות, מידע וסרגל
    'יבשות, ארצות, ערים ונהרות': 'Continents, countries, cities and rivers', 'מתקרבים לעיר בזום': 'Zoom in to a city', 'טעינת קובץ מפות…': 'Load a map file…', 'טעינת קובץ מפות (כל הסוגים)': 'Load a map file (all types)', 'הורדת מפת ישראל איכותית': 'Download a detailed map of Israel',
    'נתמכים: MBTiles, PMTiles, sqlitedb, ZIP של אריחים, GeoJSON, KML/KMZ, GPX, CSV. מפות Windows מוצפנות ואי אפשר להציג אותן.': 'Supported: MBTiles, PMTiles, sqlitedb, ZIP of tiles, GeoJSON, KML/KMZ, GPX, CSV. Windows maps are encrypted and cannot be shown.',
    'סגנון המפה': 'Map style', 'צבעוני': 'Colored', 'ארצות בצבעים': 'Countries in colors', 'חום-לבן': 'Brown and white',
    'כיוון תפילה': 'Prayer Direction', 'כיוון לירושלים, בתי כנסת, רחובות, דרכים ונהרות': 'Direction to Jerusalem, synagogues, streets, roads and rivers', 'גבולות עירוב': 'Eruv Borders', 'מפות העירובים והאחראים בכל עיר': 'Eruv maps and contacts in each city',
    'קווי עירוב (בקירוב — לפי מפת המוקד)': 'Eruv lines (approximate, from the hotline map)', 'בתוסף גבולות עירוב': 'In the Eruv Borders plugin', 'עינים למקרא': 'Einayim LaMikra', 'מקומות מהתנ״ך ומחז״ל, לפי תקופות': 'Places from Tanakh and the Sages, by period', 'השכבה של כל תוסף נפתחת בו, באותו מקום במפה.': 'Each plugin’s layer opens in that plugin, at the same place on the map.'
  });
  // תבניות מצומצמות: החלק המשתנה מוגבל לאותיות עבריות/רווחים/מקף, כדי שתבנית לא
  // תתפוס משפט שלם (למשל שורת יומן שינויים שמתחילה ב״מקווה…״).
  const HE = '[\\u05d0-\\u05ea\\u05f3\\u05f4"\'\\s()\\-]{1,40}';
  const combo = s => String(s).split(' · ').map(p => {
    const m = /^(\d+) (.+)$/.exec(p.trim());
    if (!m) return W[p.trim()] || p;
    return m[1] + ' ' + (W[m[2]] || m[2]);
  }).join(' · ');
  const P = [
    [/^לא נמצא "(.*)"\. אפשר לחפש עיר, שכונה, רחוב או שם מקווה\.$/, 'Nothing found for “$1”. You can search for a city, neighborhood, street or mikveh name.'],
    [/^(\d+) ערים · (\d+) מקוואות$/, '$1 cities · $2 mikvaot'], [/^(\d+) במפה$/, '$1 on the map'],
    [/^(\d+) מקוואות מהתצוגה הנוכחית\. אפשר לערוך לפני ההעתקה\.$/, '$1 mikvaot from the current view. You can edit before copying.'],
    [/^מקווה ([A-Za-z].*)$/, (m, a) => /mikv/i.test(a) ? a : 'Mikveh ' + a],
    [/^(\d+) מקוואות · (.+)$/, (m, a, b) => a + ' mikvaot · ' + combo(b)],
    [/^מקוואות (.+) · (\d+)$/, (m, t, n) => (W['מקוואות ' + t] || ('Mikvaot ' + (W[t] || t))) + ' · ' + n],
    [/^הורדת רחובות: (.+)$/, (m, a) => 'Download streets: ' + (window.STREET_CITIES && window.STREET_CITIES[a] ? window.STREET_CITIES[a].en : a)],
    [new RegExp('^(\\d+) מקוואות$'), '$1 mikvaot'], [new RegExp('^(\\d+) ערים$'), '$1 cities'], [new RegExp('^(' + HE + ') ממך$'), '$1 away'],
    [/^מקווה (נשים|גברים|כלים)$/, (m, a) => W[a] + ' mikveh'], [new RegExp('^חורף: (' + HE + ')$'), 'Winter: $1'], [new RegExp('^קיץ: (' + HE + ')$'), 'Summer: $1'],
    [new RegExp('^מקור: (' + HE + ')$'), 'Source: $1'], [new RegExp('^(' + HE + ') \\| מקוואות$'), '$1 | Mikvaot'],
    [/^(ארגונים ומאגרים|מועצות דתיות, מחלקות דת ורבנויות|בתי דין ורבנויות בחו"ל) · (\d+)$/, (m, a, n) => ({ 'ארגונים ומאגרים': 'Organizations and databases', 'מועצות דתיות, מחלקות דת ורבנויות': 'Religious councils, departments and rabbinates', 'בתי דין ורבנויות בחו"ל': 'Courts and rabbinates abroad' })[a] + ' · ' + n],
    [/^מקור: (.+) · נבדק ([\d.]+)( · הפרטים במקור באנגלית)?$/, (m, a, d, en) => 'Source: ' + a + ' · checked ' + d + (en ? ' · details in English in the source' : '')],
    [/^מקוואות ([\d.]+) · מאת (.+) · מיקום אוטומטי דרך הגשר "אחת שאלתי" \(אם מותקן\)$/, 'Mikvaot $1 · by $2 · automatic location through the “Achat Shaalti” bridge (if installed)'],
    [/^מפת האזור — (.{1,40})$/, 'Area map: $1'], [/^תוצאות עבור (.{1,40})$/, 'Results for $1'], [/^תיקון: (.{1,60})$/, 'Fix: $1'],
    [/^מה חדש במקוואות (.{1,12})$/, 'What’s new in Mikvaot $1'],
    [/^(\d+) מקוואות ב-(\d+) ערים\. בחרו עיר מהרשימה, חפשו רחוב או שכונה, או לחצו "המיקום שלי"\.$/, '$1 mikvaot in $2 cities. Choose a city from the list, search a street or neighborhood, or click “My location”.'],
    [/^(\d+) מקוואות ב-(\d+) ערים ב-(\d+) מדינות, מתוך מאגר ארגון טהרת המשפחה \(הפרטים באנגלית כמו במקור\)\.$/, '$1 mikvaot in $2 cities in $3 countries, from the Taharat HaMishpacha organization dataset (details in English as in the source).'],
    [/^(.*) \(בקרוב\)$/, '$1 (coming soon)'],
    [/^מדריך מעשי למקוואות נשים, גברים וכלים: כתובת, טלפון, שעות ונגישות\. (\d+) מקוואות ב-(\d+) ערים, נתונים מ-(.+)\.$/, 'A practical guide to mikvaot for women, men and utensils: address, phone, hours and accessibility. $1 mikvaot in $2 cities, data from $3.'],
    [/^בתי דין ורבנויות ב(.+), מתוך רשימת בתי הדין המוכרים\. טלפון ואימייל מהמקורות הרשמיים\. לשאלות על מקווה — הרב המקומי\.$/, 'Courts and rabbinates in $1, from the list of recognized courts. Phone and email from the official sources. For questions about a mikveh — the local rabbi.'],
    [/^תוצאות עבור "(.+)"$/, 'Results for “$1”'],
    [/^הרבנות באזור · (.+)$/, 'Rabbinate in the area · $1'],
    [/^נפתחה (.+) — ממוין לפי מרחק ממך$/, 'Opened $1 — sorted by distance from you'],
    [/^הקרוב ביותר במאגר: (.+) \(כ-?(\d+) ק"מ\)$/, 'Nearest in the dataset: $1 (about $2 km)'],
    [/^לפי העיר בלוח השנה של אוצריא \((.+)\) — (.*)$/, 'By the city in the Otzaria calendar ($1) — $2'],
    // אחרון: כותרות "ארץ · מספר" (אחרי התבניות הספציפיות, כדי לא לתפוס אותן)
    [/^([א-ת"'׳״ ]+) · (\d+)$/, (m, a, n) => (W[a] || K[a]) ? (W[a] || K[a]) + ' · ' + n : m]
  ];

  // ── בחירת שפה ─────────────────────────────────────────────────────────
  const KEY = 'mikvaot-lang';                 // 'auto' | 'he' | 'en'
  const RELOAD_FLAG = 'mikvaot-lang-reloading';
  const CHOICES = ['auto', 'he', 'en'];

  function readChoice() {
    try {
      const v = localStorage.getItem(KEY);
      return CHOICES.indexOf(v) >= 0 ? v : 'auto';   // אין ערך = לפי אוצריא
    } catch (e) { return 'auto'; }
  }

  let choice = readChoice();
  let lang = 'he';            // השפה שמוחלת בפועל
  let resolved = false;       // האם כבר התקבלה תשובה על שפת אוצריא
  let bootLang = null;        // app.language / app.locale מ-plugin.boot

  const norm = v => (/^en/i.test(String(v || '')) ? 'en' : 'he');

  const trCity = t => { const m = /^(.+), ([א-ת' \-]+)$/.exec(t); return m && K[m[2]] ? m[1] + ', ' + K[m[2]] : null; };
  const tr = s => {
    const t = s.trim(); if (!t || !/[א-ת]/.test(t)) return null;
    if (W[t]) return s.replace(t, W[t]);
    const c = trCity(t); if (c) return s.replace(t, c);
    for (const [re, to] of P) if (re.test(t)) return s.replace(t, t.replace(re, to));
    return null;
  };
  const ATTRS = ['title', 'placeholder', 'aria-label'];
  function apply(root) {
    if (lang !== 'en' || !root) return;
    try {
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
      for (const n of nodes) { if (n.parentElement && n.parentElement.closest('textarea,script,style')) continue; const r = tr(n.nodeValue); if (r !== null && r !== n.nodeValue) n.nodeValue = r; }
      const els = root.querySelectorAll ? root.querySelectorAll('[title],[placeholder],[aria-label]') : [];
      for (const el of els) for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const r = tr(v); if (r !== null && r !== v) el.setAttribute(a, r); } }
    } catch (e) { /* תרגום לא שובר את התוסף */ }
  }

  let observer = null;
  function watch() {
    if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
    let busy = false;
    observer = new MutationObserver(ms => {
      if (busy) return; busy = true;
      try {
        for (const m of ms) {
          if (m.type === 'attributes') apply(m.target);
          for (const n of m.addedNodes) n.nodeType === 1 ? apply(n) : n.nodeType === 3 && n.parentElement && apply(n.parentElement);
        }
      } finally { busy = false; }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  // מחיל שפה בפועל. אין כאן שום רענון — לכן 'auto' לא יכול להיכנס ללופ.
  function applyLang(next) {
    lang = next === 'en' ? 'en' : 'he';
    resolved = true;
    if (lang !== 'en') { syncUi(); return; }
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    document.title = 'Mikvaot';
    apply(document.body);
    watch();
    syncUi();
  }

  // רענון אחד בלבד, ורק כשה-DOM כבר מתורגם ואי-אפשר להחזיר את העברית במקום.
  function reloadOnce() {
    try {
      if (lang !== 'en') return;                                   // אין מה לשחזר
      if (document.documentElement.getAttribute('lang') !== 'en') return;
      if (sessionStorage.getItem(RELOAD_FLAG) === '1') return;      // כבר ניסינו — לא מרעננים שוב
      sessionStorage.setItem(RELOAD_FLAG, '1');
    } catch (e) { return; }                                        // בלי אפשרות הגנה — לא מרעננים
    location.reload();
  }

  function setChoice(v) {
    choice = CHOICES.indexOf(v) >= 0 ? v : 'auto';
    try { localStorage.setItem(KEY, choice); } catch (e) {}
    if (choice === 'en') { applyLang('en'); return; }
    if (choice === 'he') { if (lang === 'en') reloadOnce(); else applyLang('he'); return; }
    // auto שנבחר ידנית — מזהים מחדש ומחילים מיד. בזיהוי שבטעינה אין רענון (זה מה שיצר לופ).
    syncUi();
    detectAuto(l => {
      if (choice !== 'auto') return;
      if (l !== 'en' && lang === 'en') reloadOnce(); else applyLang(l);
    });
  }

  function otzariaLang() {
    const O = window.Otzaria;
    if (!O || typeof O.call !== 'function') return Promise.resolve(null);
    try {
      return Promise.resolve(O.call('app.getLocale')).then(res => {
        const d = res && res.data !== undefined ? res.data : res;
        return (d && (d.locale || d.language)) || (typeof d === 'string' ? d : null);
      }).catch(() => null);
    } catch (e) { return Promise.resolve(null); }
  }

  function detectAuto(done) {
    if (bootLang) { done(norm(bootLang)); return; }
    const hasOtz = !!(window.Otzaria && typeof window.Otzaria.call === 'function');
    if (!hasOtz) { done(norm(navigator.language || 'he')); return; }   // תצוגה מקדימה בדפדפן
    let finished = false;
    const finish = v => { if (finished) return; finished = true; done(norm(v || 'he')); };
    otzariaLang().then(finish);
    setTimeout(() => { if (!finished && !bootLang) finish(navigator.language || 'he'); }, 1500);
  }

  // ── כפתור ובחירה בסרגל ────────────────────────────────────────────────
  function syncUi() {
    const b = document.getElementById('btnLang');
    if (b) {
      b.textContent = lang === 'en' ? 'HE' : 'EN';
      b.title = lang === 'en' ? 'Hebrew' : 'English';
      b.setAttribute('aria-label', 'English / Hebrew');
    }
    const s = document.getElementById('uiLang');
    if (s) s.value = choice;
  }

  function wire() {
    const b = document.getElementById('btnLang');
    if (b && !b.__langWired) {
      b.__langWired = true;
      b.onclick = () => setChoice(document.documentElement.getAttribute('lang') === 'en' ? 'he' : 'en');
    }
    const s = document.getElementById('uiLang');
    if (s && !s.__langWired) {
      s.__langWired = true;
      s.addEventListener('change', () => setChoice(s.value));
    }
  }

  window.MIKVAOT_I18N = {
    get lang() { return lang; },
    get choice() { return choice; },
    setChoice,
    setLang: setChoice,               // תאימות לאחור
    t: s => (lang === 'en' && (tr(String(s || '')) || s)) || s
  };

  function init() {
    try { sessionStorage.removeItem(RELOAD_FLAG); } catch (e) {}   // דגל של רענון קודם — נקי
    wire();
    syncUi();
    if (choice === 'auto') {
      detectAuto(applyLang);
      // plugin.boot יכול להגיע אחרי ה-DOM — אז השפה מתעדכנת במקום, בלי רענון
      if (window.Otzaria && typeof Otzaria.on === 'function') {
        try {
          Otzaria.on('plugin.boot', p => {
            const v = (p && p.app && (p.app.language || p.app.locale)) || (p && (p.locale || p.language)) || null;
            bootLang = v || bootLang;
            if (choice === 'auto' && bootLang) applyLang(norm(bootLang));
          });
        } catch (e) {}
      }
    } else {
      applyLang(choice);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
