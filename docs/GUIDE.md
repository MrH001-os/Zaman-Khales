# راهنمای کار

حداقلِ لازم برای اینکه بدونی «برای تغییرِ X کجا برم». جزئیاتِ کد رو از خودِ کد بخون؛ اینجا فقط نقشه است.
هر اسمی که توی ‌`بک‌تیک`‌ این‌جا هست، تست `tests/test_guide.py` چک می‌کنه هنوز وجود داره؛ اگه چیزی رو جابه‌جا کردی، این فایل رو هم درست کن.

## ۱. برای تغییرِ X کجا برم؟

| می‌خوام... | فایل |
|---|---|
| دکمه‌های شروع/استراحت/ادامه/پایان | `act()` در `web/js/index/12-actions-today.js`؛ نوارِ تایمر: `renderTop()` در `web/js/index/10-timer.js` |
| پنجره‌ی «این جلسه چی بود؟»، «کجا موندی؟» | `web/js/index/09-resume.js` |
| گروه‌ها (ساخت، رنگ، ادغام) و تنظیمِ سقف روزانه | `web/js/index/01-groups.js`، `web/js/index/02-group-settings.js` |
| خواندن/ذخیره‌ی وضعیت و به‌روزرسانیِ زنده | `web/js/index/03-state.js` (`save()`) |
| ساعت‌های دایره‌ای، نوارها، tooltip | `web/js/index/05-tasks-bars.js`، `web/js/index/06-tooltips.js`، `web/js/index/07-clock-dials.js` |
| آلارمِ فوری و اعلان‌ها (**داخل خودِ صفحه‌ی اصلی**: overlay + صدا با رویدادهای SSE `alarm` / `alarm_stop` / `notice` روی `/events?alarm=1`؛ صفحه صدا را پخش و ack می‌دهد، ack نیامد ← سرور با `paplay` می‌زند؛ جایگزینی آلارمِ قبلی، سقفِ `alarm.max_sec`، ping هر ۲ ثانیه؛ `/api/alarm/stop`، `/api/alarm/ping` و `/api/alarm/ack` با `?gen=`؛ صدا: `/api/sound/<kind>`) | `alarm_start()`، `alarm_ack()` و `sound_file()` در `zk/alarms.py`؛ `broadcast_event()` در `zk/store.py`؛ `web/js/index/16-alarm-overlay.js` + `web/css/index/25-alarm-overlay.css`؛ `#alarmOv` در `web/pages/index.html`؛ `zk/config.py` (کلید `alarm`)؛ `zk/handler.py` |
| افزودنِ دستیِ جلسه (دکمه‌ی «＋ افزودن جلسه» در کادر جلسه‌های روز؛ `session.man`، حذفِ جلسه‌های دستی در پنجره‌ی ویرایش) | `web/js/index/22-manual-session.js` + `web/css/index/24-manual-session.css`؛ `#amodal` و `#mDel` در `web/pages/index.html`؛ `openModal` در `web/js/index/09-resume.js` |
| پنجره‌ی زیرگروهِ جلسه («این جلسه چیه؟» موقع شروع و سوییچ گروه؛ `S.sub`، `cur.sub`، `seg.sub`؛ تنظیم هر گروه در پنجره‌ی ✎: `g.subs`، `g.nosub`، و هشدارها `g.nolong`/`g.long`/`g.brk`/`g.brkrep` که `tick_long` و `tick_group_break` در `zk/alarms.py` می‌خوانند) | `web/js/index/21-sub-picker.js` + `web/css/index/23-sub-picker.css`؛ `#spop` و `#gmodal` در `web/pages/index.html`؛ تنظیم گروه در `web/js/index/02-group-settings.js`؛ `closeCur`/`finish` در `web/js/index/10-timer.js`؛ `ZK.workIn` در `web/js/zk/03-range-work.js` |
| لیستِ تسک‌ها و جلسه‌های روز | `web/js/index/08-sessions.js` |
| بلوک‌های منعطف، تسک‌های مقداری، هدفِ مادر | `web/js/index/11-flex-counters.js` |
| کارتِ «خلاصه‌ی امروز»، سنجاق | `web/js/index/12-actions-today.js`، `web/js/index/13-pin-cards.js` |
| استایلِ صفحه‌ی اصلی (تکه‌های شماره‌دار؛ ترتیب = اولویتِ cascade) | `web/css/index/` (مثلاً `web/css/index/01-vars.css`) |
| رندرِ کلِ صفحه‌ی اصلی | `render()` در `web/js/index/14-render.js` |
| خروجیِ متنی برای تحلیل | `web/js/index/15-export.js` |
| قفل، چشم، ساعتِ بالای صفحه | `web/js/index/17-controls.js` |
| تحلیلِ هفتگیِ اهداف (کارتِ نمودارها در صفحه‌ی اهداف؛ منطق: `ZK.goalWeek`) | `web/js/goalweek.js` + منطق در `web/js/zk/17-weekly.js` |
| تقویم / اهداف / سطح و XP / چیدمانِ روز / تحلیل | `web/js/calendar.js` / `goals.js` / `xp.js` / `plan.js` / `analysis.js` (+ هر کدوم `.css` هم‌نامِ خودش) |
| منطقِ مشترک (تاریخِ شمسی، flex، شمارنده‌ها، اهداف، XP) | `web/js/zk/` (تکه‌های شماره‌دار؛ شیء سراسری `ZK`) — نقشه‌ی همه‌ی توابع: [docs/ZK-JS.md](ZK-JS.md) |
| رنگ و تم؛ جلوه‌های درخشان (ماه، شفق، برق کادرها، درخشش متن، نفسِ نور) در `theme.live` | `web/js/theme.js` (`liveSet()` و `cleanLive()`؛ پریستِ `zehn`) |
| پلیر موسیقی | `web/js/music.js` |
| دفترِ معنویت (چند عکس برای هر یادداشت: ستونِ `images` به‌صورت JSON؛ پیست با Ctrl+V؛ نمایشگرِ زوم‌پذیر) | `web/js/spirit.js` + توابعِ `sp_*` در `zk/spirit.py` |
| منوی دایره‌ای پاپ‌اپ‌ها (☰)، افزودنِ پاپ‌اپِ تازه، میان‌برها | `web/js/dock.js` (`ZKDock.add`) + `web/css/dock.css`؛ ثبتِ پاپ‌اپ‌ها: انتهای `web/pages/index.html` و `web/js/index/13-pin-cards.js` |
| جورنالِ روزانه (پاپ‌اپِ 📝؛ هر روز یک متن) | `web/js/journal.js` + `jr_write()` در `zk/journal.py`؛ دکمه و iframe در `web/pages/index.html` |
| ذهن‌خوان (پاپ‌اپِ 🧠، کلید Z؛ اهداف + تخلیه‌ی ذهن) | `web/js/zehn.js` + `web/css/zehn.css` + `zn_put()` در `zk/zehn.py`؛ صفحه: `web/pages/zehn.html`؛ ثبت در دوک: انتهای `web/pages/index.html` |
| ویجتِ ذهن‌خوان کنارِ تایمر (اهداف و افکار می‌چرخن؛ ستونِ ۴ نوارِ تایمر، فقط صفحه‌ی عریض) | `web/js/index/18-zehn-widget.js` + `web/css/index/21-zehn-widget.css`؛ دکمه‌ها: `#zw` در `web/pages/index.html`؛ خبرِ ذخیره از `flush()` در `web/js/zehn.js` |
| برنامه‌ی امروز **و روزهای آینده** (تعهد روزانه‌ی هدف‌ها؛ پاپ‌اپِ 🗓️، کلید D؛ نوارِ روزها داخلِ خودِ پاپ‌اپ، یا `?day=YYYY-MM-DD`؛ از کارتِ «خلاصه‌ی روز» با دکمه‌ی «برنامه‌ریزی این روز» برای روزِ دیده‌شده باز می‌شود و `window.__zkDpDay` را به iframe می‌دهد؛ تعهدِ روزِ آینده در خلاصه‌ی همان روز و در `web/js/plan.js` (`/plan?day=`) قابل چیدن است؛ دکمه‌ی «کپی» هر ردیف (یک فعالیت) همان ردیف را روی پیش‌نویسِ N روزِ بعدش می‌ریزد: `copyRow` در `web/js/dayplan.js`) | `web/js/dayplan.js` + `web/css/dayplan.css`؛ صفحه: `web/pages/dayplan.html`؛ منطق: `web/js/zk/16-daypick.js`؛ بازشدنِ خودکارِ روزانه: `web/js/index/19-dayplan.js`؛ ثبت در دوک: انتهای `web/pages/index.html` |
| منوی «☰ صفحه‌ها» در هدر (تنها دکمه‌ی هدر: لینکِ اهداف، تحلیل، چیدمان، XP، دستاوردها، تقویم + دکمه‌های `#exBtn` خروجی، `#barsBtn` نوارها و `#detail` جزئیات؛ برای افزودنِ صفحه‌ی تازه یک `<a>` در `#navPop` اضافه کن؛ شناسه‌ی دکمه‌ها همان قبلی است) | `web/js/index/23-nav-menu.js` + `web/css/index/26-nav-menu.css`؛ `#navm`، `#navBtn` و `#navPop` در `web/pages/index.html` |
| زیرمتریکِ عادت‌های منعطف (بعد از ✓ عادت چند عدد وارد می‌کنی، مثلاً دقیقه‌ی پلانک؛ تعریف در فرمِ تقویم، ثبت زیرِ ردیفِ عادت، نمودار در تحلیل؛ `f.subs` روی قاعده و `flexVals` در state) | `web/js/zk/18-habit-subs.js` (منطق) + `web/js/index/12-actions-today.js` (`fxItem`: ورودی‌ها) + `setHabitVal` در `web/js/index/11-flex-counters.js` + `web/css/index/27-habit-subs.css`؛ فرم: `subRow` و `readSubs` در `web/js/calendar.js`؛ نمودار: `pHabitSubs` در `web/js/analysis.js` و `#hsubs` در `web/pages/analysis.html`؛ خروجیِ متنی: `web/js/zk/12-export.js` |
| سوییچِ نوارهای هدرِ صفحه‌ی اصلی (دکمه‌ی «▤ نوارها»؛ فقط روی همان دستگاه) | `web/js/index/20-bars-toggle.js` + `web/css/index/22-bars-toggle.css`؛ دکمه: `#barsBtn` در `web/pages/index.html` |
| برنامه‌ریزی با هوش مصنوعی: دکمه‌ی «ساختن متن» پرامپت + داده‌ی JSON (هدف‌های ددلاین‌دار، آیتم‌های ثابتِ روزها، ظرفیت، سابقه‌ی ۱۴ روز) می‌سازد؛ فایلِ JSONِ پاسخ اعتبارسنجی و به‌صورت تسک‌هایی با `ai:true` وارد می‌شود (و برنامه‌ی هوشمندِ قبلیِ همان روزها جایگزین) | `web/js/zk/19-aiplan.js` (`ZK.aiPack`، `ZK.aiParse`)؛ صفحه: `web/pages/aiplan.html` + `web/js/aiplan.js` (`/aiplan`)؛ تست: `tests/test_aiplan.py` |
| سرگروه (`p` روی گروه): پوشه‌ی گروه‌ها در چیپ‌های دسکتاپ و پاپ‌آپِ گوشی؛ تنظیمش در پنجره‌ی گروه | `web/js/index/10-timer.js` (`groupChips`)، `web/js/index/02-group-settings.js` (`gmParent`)، `web/js/remote.js` (`renderSheet`) |
| کادر «خلاصه‌ی امروز» در گوشی (فقط‌خواندنی؛ با `ZK` مشترکِ `/zk.js` و `/api/p/full`) | `web/js/remote-today.js` (آینه‌ی `web/js/index/12-actions-today.js` و `web/js/index/13-pin-cards.js`) |
| چیدنِ دستیِ تعهدِ هدف‌ها روی محورِ روز (کلیک یا کشیدنِ چیپ) | `web/js/plan.js` (`placeChip`) |
| صفحه‌ی آلارمِ مستقل (دیگر خودکار باز نمی‌شود؛ فقط برای دیدن/تستِ ظاهرِ قدیمی) | `web/js/alarm.js` + `web/css/alarm.css` |
| کنترلِ تایمر از گوشی روی وای‌فای (سرورِ جدا روی پورتِ `phone.port`؛ جفت‌کردن با کدِ ۶ رقمی، توکن با هدرِ `X-Phone-Token`؛ وضعیت/شروع/استراحت/پایان/گروه، جورنال (`journal_get`/`journal_put`) و هشدارهای تعاملی (`store.feed_add` از `notify()` با دکمه‌های `alarms.ACTIONS`؛ `/api/p/wait` long-poll، `/api/p/do` اجرای دکمه، `/api/p/name` نام‌گذاریِ جلسه؛ لیستِ گروه‌های پرکاربرد `freq`)؛ منطقش آینه‌ی `act()` و کلیکِ چیپ است) | `zk/phone.py` (`act()`، `set_group()`، `start()`)؛ صفحه‌ی گوشی: `web/pages/remote.html` + `web/js/remote.js` + `web/js/remote-day.js` (ساعت‌های AM/PM و آمار؛ آینه‌ی `web/js/index/04-time-stats.js` و `web/js/index/07-clock-dials.js`) + `web/js/remote-themes.js` (پالت‌ها؛ آینه‌ی `web/js/theme.js`) + `web/css/remote.css`؛ اپ اندروید: `android/app/src/main/java/ir/zamankhales/remote/PollService.java` + `android/app/src/main/java/ir/zamankhales/remote/SettingsActivity.java`؛ صفحه‌ی جفت‌کردن روی کامپیوتر: `web/pages/phone.html` + `web/js/phone.js`؛ تست: `tests/test_phone.py` |
| قانونِ هشدارها | `tick()`، `tick_long()`، `tick_flex()`، `tick_counters()` و `notify()` در `zk/alarms.py` |
| آستانه‌ها و تنظیماتِ پیش‌فرض | `DEFAULTS` در `zk/config.py` (مقدارِ واقعی: `data/config.json`؛ توضیحِ همه‌ی کلیدها: `docs/CONFIG.md`) |
| بکاپ | `do_backup()`، `bk_prune()` در `zk/backup.py`؛ بازیابی: `scripts/restore.sh` |
| مسیرهای API | `do_GET`، `do_POST`، `do_PUT`، `do_DELETE` در `zk/handler.py` |

## ۲. سرورِ پایتون

`server.py` فقط بالا میاره؛ کد توی پکیجِ `zk/` است. وابستگی‌ها یک‌طرفه‌ان (هر ماژول فقط از بالاترها import می‌کنه):

| ماژول | کار |
|---|---|
| `zk/config.py` | مسیرها، ثابت‌ها، `DEFAULTS`، `cfg()` |
| `zk/db.py` | اتصالِ SQLite، `lock`، ساختِ جدول‌ها |
| `zk/store.py` | وضعیتِ برنامه در حافظه (`STATE`، `REV`، `DIRTY`)، `get_state()`/`put_state()`، پخشِ زنده (SSE) |
| `zk/flex.py` | منطقِ خالصِ بلوک‌های منعطف و تسک‌های مقداری (بدون هشدار) |
| `zk/alarms.py` | `notify()`، `tick()` و قاعده‌های هشدار، `alarm_loop()` |
| `zk/backup.py` | بکاپِ خودکار |
| `zk/media.py` | تصویرِ زمینه‌ی تم، فهرستِ موسیقی |
| `zk/spirit.py` | دفترِ معنویت |
| `zk/journal.py` | جورنالِ روزانه (جدولِ `journal`، کلید = تاریخ) |
| `zk/zehn.py` | ذهن‌خوان (کلیدِ `zehn` در جدولِ `kv`؛ کلِ وضعیت با `PUT /api/zehn` جایگزین می‌شود) |
| `zk/handler.py` | `PAGES`، `read_web()`، کلاسِ `H` و همه‌ی مسیرهای `/api` |

## ۳. داده

همه‌چیز توی `data/`: `data.db` (SQLite: جدولِ `kv` با کلیدِ `state` که یک JSON بزرگه، و جدول‌های `spirit` و `journal`)،
`config.json`، `backups/`، `bg/`، `music/`، `spirit/`. زمان‌ها همه‌جا میلی‌ثانیه‌ی epoch هستن (`segs[].a`, `.b`).

صفحه‌ها وضعیت رو از `window.__ZK` می‌خونن (سرور موقعِ سرو، `/*__ZK_STATE__*/null` رو با JSON پر می‌کنه) و بعدش با `/api/subs` زنده به‌روز می‌شن.

**دو راهِ نوشتن، با کلیدهای جدا** (`put_state()` در `zk/store.py`، `do_PUT` در `zk/handler.py`):

- `PUT /api/state`: صفحه‌ی اصلی (تایمر): `segs`، `cur`، `sessions`، `groups`، ... . کلیدهای `OWNED` رو **بازنویسی نمی‌کنه**؛ سرور مقدارِ خودش رو نگه می‌داره.
- `PUT /api/tasks`: تقویم و اهداف. فقط کلیدهای `OWNED` رو می‌پذیره: `tasks rules bars goals ui flex flexDone flexVals xp counters counts dayPlan lock theme clog`.
  `clog` فقط با `clogAdd` اضافه می‌شه، هیچ‌وقت بازنویسی نمی‌شه.

همه‌ی نوشتن‌ها هدرِ `X-ZK: 1` و Host محلی می‌خوان.

## ۴. دام‌ها

1. **موتورِ flex دو بار نوشته شده**: `zk/flex.py` و `ZK.flex*` در `web/js/zk/09-flex.js`. هر تغییر باید هر دو جا باشه؛ `tests/test_flex_parity.py` گیرش می‌ندازه.
2. **متغیرهای مشترکِ تغییرپذیر (`STATE`، `REV`، `DIRTY`) فقط توی `zk/store.py` هستن** و باید همیشه با پیشوند خونده/نوشته بشن: `store.STATE`.
   `from .store import STATE` یک کپیِ مرده می‌ده که هیچ‌وقت به‌روز نمی‌شه.
3. **بازه‌ی کمتر از ۱ ثانیه ثبت نمی‌شه** (عمدی)؛ تست‌ها برای همین ۱٫۲ ثانیه صبر می‌کنن.
4. **`/index.js` یک bundle است**: همه‌ی فایل‌های `web/js/index/` به ترتیبِ نام، توی یک IIFE. ترتیبِ نام = ترتیبِ اجرا. هر تکه باید کامل باشه (وسطِ تابع نبُره). `web/js/index/00-boot.js` بیرونِ IIFE می‌شینه و `/*__ZK_STATE__*/null` رو نباید دست زد.
5. **`/zk.js` هم bundle است** (`web/js/zk/`، یک IIFE با پارامترِ `g`)؛ جزئیات و دام‌هایش در `docs/ZK-JS.md`.
6. **`/index.css` هم bundle است**: فایل‌های `web/css/index/` به ترتیبِ نام پشت‌سرهم چسبانده می‌شن (بدون IIFE). تکه‌ی تازه = `NN-name.css`؛ نباید وسطِ یک قاعده بریده شه (بلوکِ `@media` رو اگه لازم شد ببند و دوباره باز کن).
7. **فایلِ ثابتِ تازه** (صفحه، JS، CSS) باید توی `PAGES` در `zk/handler.py` ثبت بشه، وگرنه ۴۰۴ می‌ده.
8. **کلیدِ تازه در `state` که تقویم/اهداف می‌نویسن**: باید به `OWNED` (و اگه dict بود به `DICTS`) اضافه بشه، وگرنه `PUT /api/tasks` ردش می‌کنه.
9. **بعد از تغییرِ هر فایلِ پایتونی (`server.py` یا `zk/`) باید سرور رو restart کنی**؛ JS/CSS کش نمی‌شن و restart نمی‌خوان.
10. **تست‌ها هیچ‌وقت نباید به `data/` واقعی دست بزنن**: با `ZK_DATA_DIR` موقت اجرا می‌شن. اسکریپتِ تازه‌ای که سرور رو بالا میاره هم همین‌طور.
11. **قفل** عمداً سخت باز می‌شه (نگه‌داشتنِ ۲ ثانیه)، و رها‌کردنِ ماوس بعدش دوباره قفلش می‌کنه (هندلرِ `click` در `web/js/index/17-controls.js`)؛ رفتارِ فعلیه و تست‌ها همین رو فرض می‌گیرن.

## ۵. دستورها

    python3 server.py                          # اجرا (http://127.0.0.1:8765)
    bash test.sh                               # همه‌ی تست‌ها (~۱ دقیقه)
    systemctl --user restart zaman-khales      # بعد از تغییرِ کدِ پایتون
    bash scripts/install.sh                    # نصبِ سرویس
    bash scripts/restore.sh [FILE.db]          # فهرست / بازیابیِ بکاپ

متغیرهای محیطی: `ZK_DATA_DIR` (پوشه‌ی داده)، `ZK_PORT` (پورت).

## ۶. اضافه‌کردنِ چیزِ تازه

- **بخشِ تازه به صفحه‌ی اصلی**: فایلِ `web/js/index/NN-name.js` بساز (شماره = جای اجرا).
- **صفحه‌ی تازه**: `web/pages/X.html` + `web/js/X.js` + `web/css/X.css`، سه خط در `PAGES`، و اسمش رو به فهرستِ `test_every_page_loads_without_js_errors` در `tests/test_ui_index.py` اضافه کن.
- **قاعده‌ی هشدارِ تازه**: تابعِ `tick_*` توی `zk/alarms.py` و صدا زدنش از `tick()`؛ منطقِ خالصش (که تست بشه) توی `zk/flex.py`.
- **تنظیمِ تازه**: مقدارِ پیش‌فرض توی `DEFAULTS`، و با `cfg()` بخونش (هر بار از `config.json` ادغام می‌شه، پس کلیدِ جدید روی نصب‌های قدیمی هم کار می‌کنه؛ `sync_cfg_file` هم موقع بالا آمدن کلیدِ تازه را به خودِ فایل اضافه می‌کنه). توضیحش را هم به `docs/CONFIG.md` اضافه کن.
