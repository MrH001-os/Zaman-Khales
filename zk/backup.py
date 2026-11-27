"""بکاپ خودکار SQLite (نگهداری روزانه/هفتگی، بکاپ دوم)."""
import datetime, glob, os, shutil, sqlite3, time
from . import store
from .config import DB, cfg
from .db import conn, lock
from .alarms import spawn

# ---------------- automatic backups ----------------
BK = {'at': 0.0, 'file': '', 'err': '', 'notified': False}

def bk_dir(c):
    d = os.path.expanduser(c.get('dir') or os.path.join(os.path.dirname(DB), 'backups'))
    os.makedirs(d, exist_ok=True)
    return d

# فهرست فایل‌های بکاپ (فقط اسم‌های خودمون)
def bk_files(d):
    out = []
    for f in glob.glob(os.path.join(d, 'zaman-*.db')):
        try:                                           # only files we made; anything else is never listed or deleted
            time.strptime(os.path.basename(f)[6:-3], '%Y%m%d-%H%M%S')
        except ValueError:
            continue
        out.append(f)
    return sorted(out, reverse=True)                   # newest first

# حذف بکاپ‌های قدیمی طبق سیاست نگهداری
def bk_prune(d, c):
    files, keep, days, weeks, now = bk_files(d), set(), set(), set(), time.time()
    keep.update(files[:int(c['keep_recent'])])
    for f in files:                                    # newest first
        try:
            t = time.strptime(os.path.basename(f)[6:-3], '%Y%m%d-%H%M%S')
        except ValueError:
            keep.add(f)                                # never delete files we don't recognise
            continue
        age = (now - time.mktime(t)) / 86400.0
        day, week = t[:3], datetime.date(*t[:3]).isocalendar()[:2]
        if age <= c['keep_days'] and day not in days:
            days.add(day); keep.add(f)
        if age <= c['keep_weeks'] * 7 and week not in weeks:
            weeks.add(week); keep.add(f)
    for f in files:
        if f not in keep:
            try:
                os.remove(f)
            except OSError:
                pass

# گرفتن یه نسخه‌ی سالم از دیتابیس و بررسی‌اش
def do_backup():
    c = cfg()['backup']
    t0 = time.time()
    name = 'zaman-%s.db' % time.strftime('%Y%m%d-%H%M%S')
    tmp = None
    try:
        d = bk_dir(c)
        path = os.path.join(d, name)
        tmp = path + '.part'
        with lock:                                     # consistent snapshot via SQLite's backup API
            dst = sqlite3.connect(tmp)
            conn.backup(dst)
            dst.close()
        chk = sqlite3.connect(tmp)
        good = chk.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
        chk.close()
        if not good:
            raise RuntimeError('integrity check failed')
        os.replace(tmp, path)
    except Exception as e:
        BK['err'] = str(e)
        if tmp and os.path.exists(tmp):
            os.remove(tmp)
        raise
    err = ''
    if c.get('extra_dir'):                             # a failing second location must not break the first
        try:
            x = os.path.expanduser(c['extra_dir'])
            os.makedirs(x, exist_ok=True)
            shutil.copy2(path, os.path.join(x, name))
            bk_prune(x, c)
        except OSError as e:
            err = 'نسخه‌ی دوم: %s' % e
    bk_prune(d, c)
    BK.update(at=t0, file=path, err=err, notified=False)

# وضعیت آخرین بکاپ برای /api/backup
def backup_status():
    c = cfg()['backup']
    try:
        d = bk_dir(c)
        files = bk_files(d)
    except OSError as e:
        return {'last': 0, 'file': '', 'err': str(e), 'count': 0, 'dir': c.get('dir', '')}
    last = BK['at'] or (os.path.getmtime(files[0]) if files else 0)
    return {'last': int(last), 'file': os.path.basename(BK['file'] or (files[0] if files else '')),
            'err': BK['err'], 'count': len(files), 'dir': d}

# هر ۲۰ ثانیه: اگه داده عوض شده و وقتش رسیده بکاپ بگیر
def backup_loop():
    tried = 0.0
    while True:
        try:
            c = cfg()['backup']
            if store.DIRTY > BK['at'] and time.time() - tried >= max(60, c['every_min'] * 60):
                tried = time.time()
                do_backup()
                print('backup ok', BK['file'], flush=True)
        except Exception as e:
            print('backup error:', repr(e), flush=True)
            if not BK['notified']:
                BK['notified'] = True
                spawn(['notify-send', '-u', 'critical', '-a', 'زمان خالص', 'بکاپ خودکار ناموفق بود', str(e)[:200]])
        time.sleep(20)
