"""ذهن‌خوان: اهداف (محور، امروز، هفته، ماه‌ها) و تخلیه‌ی ذهن (فهرست افکار). یک JSON در جدول kv با کلید «zehn»؛ بکاپ خودکار هم شاملش می‌شه."""
import json, time
from . import store
from .db import conn, lock

ZN_KEY = 'zehn'
ZN_MAX_BODY = 2_000_000       # بدنه‌ی درخواست (بایت)
ZN_MAX_TEXT = 20_000          # طول یک فکر یا یک هدف (کاراکتر)
ZN_MAX_THOUGHTS = 5000
ZN_GOALS = ('focus', 'today', 'week', 'months')

def zn_empty():
    return {'goals': {k: '' for k in ZN_GOALS}, 'thoughts': []}

def zn_get():
    with lock:
        r = conn.execute('SELECT v FROM kv WHERE k=?', (ZN_KEY,)).fetchone()
    try:
        d = json.loads(r[0]) if r else None
    except ValueError:
        d = None
    return zn_clean(d)[1] if isinstance(d, dict) else zn_empty()

def zn_clean(d):
    """ورودی را به شکل استاندارد می‌برد؛ خروجی (خطا یا None، دیکشنریِ تمیز). فیلدهای ناشناس دور ریخته می‌شن."""
    if not isinstance(d, dict):
        return 'درخواست نامعتبر', None
    g = d.get('goals', {})
    t = d.get('thoughts', [])
    if not isinstance(g, dict) or not isinstance(t, list):
        return 'ساختار نامعتبر', None
    if len(t) > ZN_MAX_THOUGHTS:
        return 'تعداد افکار خیلی زیاد است', None
    goals = {}
    for k in ZN_GOALS:
        v = g.get(k, '')
        if not isinstance(v, str):
            return 'هدف معتبر نیست', None
        if len(v) > ZN_MAX_TEXT:
            return 'متن خیلی بلند است', None
        goals[k] = v
    out, seen = [], set()
    for x in t:
        if not isinstance(x, dict) or not isinstance(x.get('text'), str):
            return 'فکر معتبر نیست', None
        if len(x['text']) > ZN_MAX_TEXT:
            return 'متن خیلی بلند است', None
        ts, i = x.get('ts'), x.get('id', x.get('ts'))
        if type(ts) not in (int, float) or type(i) not in (int, float):
            return 'زمان فکر معتبر نیست', None
        if i in seen:                         # شناسه‌ی تکراری ← بی‌صدا یکتا شود
            i = max(seen) + 1
        seen.add(i)
        out.append({'id': i, 'text': x['text'], 'ts': ts, 'done': bool(x.get('done')), 'star': bool(x.get('star'))})
    return None, {'goals': goals, 'thoughts': out}

def zn_put(d):
    """جایگزینیِ کلِ وضعیتِ ذهن‌خوان؛ خروجی (کد، دیکشنری)."""
    err, clean = zn_clean(d)
    if err:
        return 400, {'error': err}
    with lock:
        conn.execute('INSERT INTO kv(k,v,updated) VALUES(?,?,?) '
                     'ON CONFLICT(k) DO UPDATE SET v=excluded.v, updated=excluded.updated',
                     (ZN_KEY, json.dumps(clean, ensure_ascii=False), int(time.time())))
        conn.commit()
        store.DIRTY = time.time()
    return 200, {'ok': True}
