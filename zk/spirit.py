"""دفتر معنویت (جدول spirit و عکس‌ها)."""
import datetime, json, os, re, time
from . import store
from .config import SPIRIT_DIR
from .db import conn, lock
from .media import _img_ext

# ---------------- معنویت (دفتر مطالعه) ----------------
SP_COLS = ('id', 'day', 'author', 'source', 'text', 'reflection', 'image', 'created_at', 'updated_at', 'images')
SP_MAX_IMAGES = 12
SP_NAME_RE = re.compile(r'[0-9a-f]{32}\.(jpg|png|webp)')
SP_IMG_RE = re.compile(r'data:image/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)')
SP_MAX_BODY = 20_000_000
SP_DAY_RE = re.compile(r'\d{4}-\d{2}-\d{2}')

def sp_names(d):
    """فهرست نام فایل‌های یک ردیف (ستون images، وگرنه ستون قدیمی image)."""
    try:
        L = json.loads(d.get('images') or '[]')
    except ValueError:
        L = []
    L = [n for n in L if isinstance(n, str) and SP_NAME_RE.fullmatch(n)]
    if not L and d.get('image') and SP_NAME_RE.fullmatch(d['image']):
        L = [d['image']]
    return L

def sp_row(r):
    d = dict(zip(SP_COLS, r))
    L = sp_names(d)
    d['images'] = ['/spirit/img/' + n for n in L]
    d['image'] = L[0] if L else ''
    d['image_url'] = d['images'][0] if L else ''
    return d

def sp_save_image(data_url):
    import base64, uuid
    m = SP_IMG_RE.fullmatch(data_url or '')
    if not m:
        raise ValueError('فرمت عکس معتبر نیست')
    raw = base64.b64decode(m.group(2))
    ext = _img_ext(raw)                      # نوع واقعی از روی بایت‌ها، نه ادعای کلاینت
    if not ext:
        raise ValueError('فقط jpg / png / webp')
    name = '%s.%s' % (uuid.uuid4().hex, ext)
    with open(os.path.join(SPIRIT_DIR, name), 'wb') as f:
        f.write(raw)
    return name

def sp_del_image(name):
    if name and re.fullmatch(r'[0-9a-f]{32}\.(jpg|png|webp)', name):
        try:
            os.remove(os.path.join(SPIRIT_DIR, name))
        except OSError:
            pass

def sp_list(q='', day=''):
    sql, args = 'SELECT %s FROM spirit WHERE 1=1' % ','.join(SP_COLS), []
    if day:
        sql += ' AND day=?'
        args.append(day)
    if q:
        like = '%' + q.replace('%', r'\%').replace('_', r'\_') + '%'
        sql += r" AND (text LIKE ? ESCAPE '\' OR reflection LIKE ? ESCAPE '\' OR author LIKE ? ESCAPE '\' OR source LIKE ? ESCAPE '\')"
        args += [like] * 4
    sql += ' ORDER BY day DESC, id DESC LIMIT 2000'
    with lock:
        return [sp_row(r) for r in conn.execute(sql, args).fetchall()]

def sp_stats():
    with lock:
        rows = conn.execute('SELECT day, COUNT(*) FROM spirit GROUP BY day').fetchall()
    days = {d: c for d, c in rows}
    today = datetime.date.today()
    cur = today if today.isoformat() in days else today - datetime.timedelta(days=1)
    streak = 0
    while cur.isoformat() in days:
        streak += 1
        cur -= datetime.timedelta(days=1)
    best = run = 0
    prev = None
    for d in sorted(days):
        dd = datetime.date.fromisoformat(d)
        run = run + 1 if prev and (dd - prev).days == 1 else 1
        best = max(best, run)
        prev = dd
    return {'today': today.isoformat(), 'streak': streak, 'best_streak': best,
            'total_entries': sum(days.values()), 'total_days': len(days), 'days': days}

def sp_resolve(lst, old):
    """فهرست ورودی: data-URL = عکس تازه ، نام/نشانیِ عکسِ فعلیِ همین یادداشت = نگه‌داشتن. خروجی: فهرست نام‌ها."""
    if not isinstance(lst, list) or len(lst) > SP_MAX_IMAGES:
        raise ValueError('فهرست عکس‌ها معتبر نیست')
    out, made = [], []
    try:
        for it in lst:
            if not isinstance(it, str):
                raise ValueError('فهرست عکس‌ها معتبر نیست')
            if it.startswith('data:'):
                n = sp_save_image(it); made.append(n); out.append(n)
            else:
                n = it.rsplit('/', 1)[-1]
                if n in old and n not in out:
                    out.append(n)
    except ValueError:
        for n in made:
            sp_del_image(n)
        raise
    return out

def _sp_str(d, k, old=''):
    v = d.get(k, old)
    return v.strip() if isinstance(v, str) else old

def sp_write(method, eid, d):
    """ایجاد/ویرایش/حذف؛ خروجی (کد، دیکشنری)."""
    now = datetime.datetime.now().isoformat(timespec='seconds')
    with lock:
        if method == 'DELETE':
            r = conn.execute('SELECT %s FROM spirit WHERE id=?' % ','.join(SP_COLS), (eid,)).fetchone()
            if not r:
                return 404, {'error': 'یادداشت پیدا نشد'}
            for n in sp_names(dict(zip(SP_COLS, r))):
                sp_del_image(n)
            conn.execute('DELETE FROM spirit WHERE id=?', (eid,))
            conn.commit()
            store.DIRTY = time.time()
            return 200, {'deleted': eid}
        if method == 'POST':
            day = _sp_str(d, 'day') or datetime.date.today().isoformat()
            if not SP_DAY_RE.fullmatch(day):
                return 400, {'error': 'تاریخ معتبر نیست'}
            text, refl = _sp_str(d, 'text'), _sp_str(d, 'reflection')
            src = d['images'] if 'images' in d else ([d['image']] if d.get('image') else [])
            imgs = sp_resolve(src, ())
            if not (text or refl or imgs):
                return 400, {'error': 'حداقل یکی از متن، عکس یا یادداشت لازم است'}
            cur = conn.execute('INSERT INTO spirit(day,author,source,text,reflection,image,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
                               (day, _sp_str(d, 'author'), _sp_str(d, 'source'), text, refl, imgs[0] if imgs else '', now, now))
            conn.execute('UPDATE spirit SET images=? WHERE id=?', (json.dumps(imgs), cur.lastrowid))
            conn.commit()
            store.DIRTY = time.time()
            eid = cur.lastrowid
        else:                                                    # PUT
            old = conn.execute('SELECT %s FROM spirit WHERE id=?' % ','.join(SP_COLS), (eid,)).fetchone()
            if not old:
                return 404, {'error': 'یادداشت پیدا نشد'}
            o = dict(zip(SP_COLS, old))
            day = _sp_str(d, 'day', o['day']) or o['day']
            if not SP_DAY_RE.fullmatch(day):
                return 400, {'error': 'تاریخ معتبر نیست'}
            oldn = sp_names(o)
            imgs = oldn
            if 'images' in d:                                    # فهرست کامل: تازه‌ها data-URL ، قدیمی‌ها نامشان
                imgs = sp_resolve(d['images'], oldn)
            elif 'image' in d:                                   # سازگاری قدیمی: '' = حذف همه ، data-URL = جایگزینی
                imgs = sp_resolve([d['image']] if d['image'] else [], ())
            for n in oldn:
                if n not in imgs:
                    sp_del_image(n)
            img = imgs[0] if imgs else ''
            conn.execute('UPDATE spirit SET day=?,author=?,source=?,text=?,reflection=?,image=?,images=?,updated_at=? WHERE id=?',
                         (day, _sp_str(d, 'author', o['author']), _sp_str(d, 'source', o['source']),
                          _sp_str(d, 'text', o['text']), _sp_str(d, 'reflection', o['reflection']), img, json.dumps(imgs), now, eid))
            conn.commit()
            store.DIRTY = time.time()
        r = conn.execute('SELECT %s FROM spirit WHERE id=?' % ','.join(SP_COLS), (eid,)).fetchone()
    return (201 if method == 'POST' else 200), sp_row(r)
