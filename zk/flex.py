"""منطق خالص بلوک‌های منعطف و تسک‌های مقداری (بدون هشدار). باید با ZK.flex* و ZK.counter* در web/js/zk.js یکی بمونه."""
import datetime, math

# ---------------- flexible blocks / habits ----------------
def _hhmm(txt, default):
    """'HH:MM' -> minutes since midnight (default on garbage)."""
    try:
        h, m = str(txt).split(':')
        h, m = int(h), int(m)
        if 0 <= h < 24 and 0 <= m < 60:
            return h * 60 + m
    except (ValueError, AttributeError):
        pass
    return default

def _flex_for(flex, day, wd):
    """Rules active on `day` ('YYYY-MM-DD'); wd = Saturday-first weekday (same as zk.js).
    Several versions of one id can exist (edits); the newest active one wins."""
    best = {}
    for f in flex:
        try:
            if f.get('from') and day < f['from']:
                continue
            if f.get('until') and day > f['until']:
                continue
            if not (f.get('days') or [])[wd]:
                continue
            fid = f.get('id')
        except (IndexError, TypeError, AttributeError):
            continue
        if fid not in best or (f.get('from') or '') >= (best[fid].get('from') or ''):
            best[fid] = f
    return list(best.values())

def _flex_work(st, fid, a, b, now):
    """ms of work tagged with this block id inside [a, b), including the running segment."""
    ms = 0
    for g in st.get('segs') or []:
        if g.get('t') == 'w' and g.get('fid') == fid:
            ms += max(0, min(g.get('b', 0), b) - max(g.get('a', 0), a))
    c = st.get('cur')
    if c and c.get('t') == 'w' and c.get('fid') == fid:
        ms += max(0, min(now, b) - max(c.get('a', 0), a))
    return ms

def _flex_target(f):
    # عادت هدف ساعتی ندارد (فقط انجام‌شده/نشده)؛ باید با ZK.flexTarget یکی باشد
    if f.get('type') == 'habit':
        return 0
    return max(1, int(f.get('count') or 1)) * max(1, int(f.get('len') or 60)) * 60000


# ---------------- تسک‌های غیرزمانی (مقدارمحور) ----------------
# st.counters = [{id, label, unit, target, from, until, ...}]؛ st.counts = {"<id>|<روز>": n}
# باید با ZK.counterFor / ZK.counterInfo در zk.js یکی باشه
def _fa(n):
    """عدد ← متن با رقم فارسی (صحیح یا حداکثر دو رقم اعشار)."""
    t = '%d' % n if n == int(n) else ('%.2f' % n).rstrip('0')
    return t.translate(str.maketrans('0123456789.', '۰۱۲۳۴۵۶۷۸۹٫'))

def _counters_for(st, day):
    out = []
    for c in st.get('counters') or []:
        try:
            if c.get('from') and day < c['from']:
                continue
            if c.get('until') and day > c['until']:
                continue
            out.append(c)
        except (TypeError, AttributeError):
            continue
    return out

def _counter_info(st, c, day):
    """(total, today, target, quota): quota = سهمیه‌ی امروز = مانده تا قبل از امروز ÷ روزهای باقی‌مانده (با امروز)."""
    counts = st.get('counts') or {}
    pre = '%s|' % c.get('id')
    total = today = 0.0
    for k, v in counts.items():
        if not str(k).startswith(pre):
            continue
        d = str(k)[len(pre):]
        if (c.get('from') and d < c['from']) or (c.get('until') and d > c['until']):
            continue
        try:
            n = float(v)
        except (TypeError, ValueError):
            continue
        total += n
        if d == day:
            today = n
    try:
        target = max(1.0, float(c.get('target') or 1))
    except (TypeError, ValueError):
        target = 1.0
    days_left = 1
    if c.get('until'):
        try:
            a = datetime.date.fromisoformat(day)
            b = datetime.date.fromisoformat(c['until'])
            days_left = max(1, (b - a).days + 1)
        except ValueError:
            pass
    quota = max(0, math.ceil((target - (total - today)) / days_left))
    return total, today, target, quota
