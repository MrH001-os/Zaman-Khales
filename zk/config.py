"""مسیرها، ثابت‌ها و تنظیمات (DEFAULTS، cfg). همه‌ی داده کنار کد، توی data/ (یا ZK_DATA_DIR)."""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # ریشه‌ی پروژه (یک پوشه بالاتر از zk/)
WEB = os.path.join(ROOT, 'web')
PORT = int(os.environ.get('ZK_PORT') or 8765)
# همه‌ی داده‌ها (دیتابیس، config.json، بکاپ‌ها، تصویر زمینه، موسیقی، عکس‌های معنویت) کنار کد، توی data/
# با متغیر محیطی ZK_DATA_DIR می‌شه جای دیگه‌ای گذاشت (تست‌ها از همین استفاده می‌کنن)
DATA_DIR = os.path.abspath(os.environ.get('ZK_DATA_DIR') or os.path.join(ROOT, 'data'))
DB = os.path.join(DATA_DIR, 'data.db')
CFG_PATH = os.path.join(DATA_DIR, 'config.json')
SND = '/usr/share/sounds/freedesktop/stereo/'
FALLBACK_SOUND = SND + 'complete.oga'
# تصویر زمینه‌ی تم‌ها: فایل‌های محتوا-نام‌گذاری‌شده (sha1.ext) کنار دیتابیس
BG_DIR = os.path.join(os.path.dirname(DB), 'bg')
BG_TYPES = {'jpg': 'image/jpeg', 'png': 'image/png', 'webp': 'image/webp'}
BG_MAX = 8_000_000
# موسیقی: فایل‌های محلی داخل پوشه‌ی music کنار دیتابیس (پلیر صفحه‌ی اصلی)
MUSIC_DIR = os.path.join(os.path.dirname(DB), 'music')
MUSIC_TYPES = {'mp3': 'audio/mpeg', 'ogg': 'audio/ogg', 'oga': 'audio/ogg', 'opus': 'audio/ogg',
               'm4a': 'audio/mp4', 'aac': 'audio/aac', 'wav': 'audio/wav', 'flac': 'audio/flac',
               'webm': 'audio/webm'}
# Defaults; the same values are written to CFG_PATH on first run so you can edit them there.
# "sound": path to an audio file ("" = silent). "urgency": low | normal | critical.
DEFAULTS = {
    'task_start': {'sound': SND + 'message.oga', 'urgency': 'normal'},
    'task_end': {'sound': SND + 'complete.oga', 'urgency': 'critical'},
    'break_end': {'sound': SND + 'alarm-clock-elapsed.oga', 'urgency': 'critical'},
    # تایمر فراموش‌شده: بازه‌ی کار/استراحتِ در حال اجرا از این مدت (دقیقه) بلندتر شد ← آلارم «هنوز اینجایی؟»،
    # و تا وقتی تایمر روشنه هر repeat_min دقیقه تکرار می‌شه
    # آدرس‌هایی که از بیرونِ این کامپیوتر فقط می‌تونن «ببینن» (مثلاً ['my-pc.tailnet-name.ts.net'])
    'remote_hosts': [],
    # کنترلِ تایمر از گوشی روی وای‌فای (zk/phone.py): enabled=false یعنی پورت اصلاً باز نشود؛ تغییرش ری‌استارت می‌خواهد
    'phone': {'enabled': True, 'port': 8766, 'ring_sec': 45},
    # یادآورِ جورنالِ شب (با دکمه‌ی حال روی گوشی)؛ at='' یعنی خاموش
    'journal_remind': {'sound': '', 'urgency': 'normal', 'at': '21:30'},
    'long_run': {'sound': SND + 'alarm-clock-elapsed.oga', 'urgency': 'critical',
                 'work_min': 180, 'break_min': 60, 'repeat_min': 30},
    # یادآور بلوک/عادت منعطفِ ناتموم: برای قاعده‌هایی که «ترجیحاً قبل از ساعت» ندارن، همین ساعت (HH:MM)
    'flex_remind': {'sound': SND + 'message.oga', 'urgency': 'normal'},
    'flex_remind_at': '21:00',
    # یادآور سهمیه‌ی امروزِ تسک‌های غیرزمانی (مقدارمحور) که هنوز تموم نشده
    'counter_remind': {'sound': SND + 'message.oga', 'urgency': 'normal'},
    'counter_remind_at': '21:00',
    # آلارمِ فوری (صفحه‌ی /alarm + صدا):
    #   max_sec = صدا بعد از این‌همه ثانیه خودش قطع می‌شود (0 = تا قطع نکنی)
    #   page_gone_sec = صفحه‌ی اصلی (که آلارم را نشان می‌دهد) این‌همه ثانیه ping نداد = بسته شده ← آلارم قطع
    #   group_break_repeat_min = تکرارِ هشدارِ «حدِ استراحتِ گروه» بعد از رسیدن به حد، اگه گروه برای خودش تعیین نکرده باشد
    #   open_page_if_closed = وقتی صفحه‌ی اصلی باز نیست، برای نشان‌دادن/قطع‌کردنِ آلارم بازش کن (آلارم توی خودِ صفحه‌ی اصلی نشان داده می‌شود)
    'alarm': {'max_sec': 120, 'page_gone_sec': 6, 'group_break_repeat_min': 5, 'open_page_if_closed': True},
    'break_repeat_sec': 180,   # repeat the break-over alarm every N seconds (0 = once)
    'break_repeat_max': 10,    # ...ولی حداکثر این‌همه بار
    'grace_sec': 60,           # alarms older than this are skipped (e.g. after suspend)
    'backup': {
        'dir': '',             # '' = <data dir>/backups
        'extra_dir': '',       # optional second copy: another disk / USB / synced folder
        'every_min': 60,       # at most one backup per N minutes, and only if the data changed
        'keep_recent': 24,     # always keep the newest N backups
        'keep_days': 30,       # ...plus the newest backup of each day for N days
        'keep_weeks': 26,      # ...plus the newest backup of each week for N weeks
    },
}

os.makedirs(os.path.dirname(DB), exist_ok=True)
os.makedirs(os.path.dirname(CFG_PATH), exist_ok=True)
os.makedirs(MUSIC_DIR, exist_ok=True)

def merge_missing(cur, defaults):
    """کلیدهای جاافتاده را از defaults به cur اضافه می‌کند (تو در تو). مقدارهای تو و کلیدهای ناشناسِ تو دست‌نخورده می‌مانند.
    True اگه چیزی اضافه شد."""
    changed = False
    for k, v in defaults.items():
        if k not in cur:
            cur[k] = json.loads(json.dumps(v))
            changed = True
        elif isinstance(v, dict) and isinstance(cur[k], dict):
            changed = merge_missing(cur[k], v) or changed
    return changed

def sync_cfg_file(path, defaults):
    """config.json همیشه کامل است: بارِ اول با همه‌ی پیش‌فرض‌ها ساخته می‌شود، و بعد از هر به‌روزرسانیِ برنامه
    کلیدهای تازه (با مقدارِ پیش‌فرض) به فایل اضافه می‌شوند تا همه‌چیز همان‌جا قابل‌تغییر باشد."""
    try:
        with open(path, encoding='utf-8') as f:
            cur = json.load(f)
        if not isinstance(cur, dict):
            raise ValueError('config.json must be an object')
    except FileNotFoundError:
        cur = {}
    except (OSError, ValueError):
        return False            # فایلِ خراب را بازنویسی نمی‌کنیم (تنظیماتِ تو را از بین نبریم)؛ cfg() با پیش‌فرض‌ها ادامه می‌دهد
    if not merge_missing(cur, defaults) and os.path.exists(path):
        return False
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(cur, f, indent=2, ensure_ascii=False)
        f.write('\n')
    os.replace(tmp, path)
    return True

sync_cfg_file(CFG_PATH, DEFAULTS)

# معنویت: دفتر مطالعه‌ی شعر و متن (جدول کنار بقیه‌ی داده‌ها؛ بکاپ خودکار هم شاملش می‌شه). عکس‌ها در پوشه‌ی spirit کنار دیتابیس
SPIRIT_DIR = os.path.join(os.path.dirname(DB), 'spirit')
os.makedirs(SPIRIT_DIR, exist_ok=True)

def cfg():
    c = json.loads(json.dumps(DEFAULTS))
    try:
        with open(CFG_PATH, encoding='utf-8') as f:
            for k, v in json.load(f).items():
                if isinstance(v, dict) and isinstance(c.get(k), dict):
                    c[k].update(v)
                else:
                    c[k] = v
    except (OSError, ValueError):
        pass
    return c
