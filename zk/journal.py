"""جورنال روزانه: برای هر روز یک متن و یک نمره‌ی حال و هوای ۱ تا ۵ (جدول journal). برای تحلیلِ بعدی؛ بکاپ خودکار هم شاملش می‌شه."""
import datetime, time
from . import store
from .db import conn, lock

JR_COLS = ('day', 'text', 'created_at', 'updated_at', 'mood')
JR_MAX_BODY = 1_000_000      # بدنه‌ی درخواست (بایت)
JR_MAX_TEXT = 200_000        # طول متن یک روز (کاراکتر)

def jr_day(s):
    """رشته‌ی YYYY-MM-DD معتبر یا None."""
    try:
        return datetime.date.fromisoformat(s).isoformat() if isinstance(s, str) and len(s) == 10 else None
    except ValueError:
        return None

def jr_row(r):
    return dict(zip(JR_COLS, r))

def jr_list(q=''):
    sql, args = 'SELECT %s FROM journal' % ','.join(JR_COLS), []
    if q:
        sql += r" WHERE text LIKE ? ESCAPE '\'"
        args.append('%' + q.replace('\\', '\\\\').replace('%', r'\%').replace('_', r'\_') + '%')
    sql += ' ORDER BY day DESC LIMIT 5000'
    with lock:
        return [jr_row(r) for r in conn.execute(sql, args).fetchall()]

def jr_stats():
    with lock:
        rows = conn.execute('SELECT day, LENGTH(text), mood FROM journal').fetchall()
    days = {d: n for d, n, _ in rows}
    moods = {d: m for d, _, m in rows if m}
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
            'total_days': len(days), 'days': days, 'moods': moods,
            'avg_mood': round(sum(moods.values()) / len(moods), 2) if moods else None}

def jr_write(method, day, d):
    """PUT = ذخیره/جایگزینیِ متن و نمره‌ی آن روز (هر دو خالی = حذف)، DELETE = حذف؛ خروجی (کد، دیکشنری)."""
    day = jr_day(day)
    if not day:
        return 400, {'error': 'تاریخ معتبر نیست'}
    text, mood = d.get('text', ''), d.get('mood')
    if method == 'PUT':
        if not isinstance(text, str):
            return 400, {'error': 'متن معتبر نیست'}
        if mood is not None and (type(mood) is not int or not 1 <= mood <= 5):
            return 400, {'error': 'نمره باید بین ۱ تا ۵ باشد'}
        text = text.strip()
        if len(text) > JR_MAX_TEXT:
            return 413, {'error': 'متن خیلی بلند است'}
    now = datetime.datetime.now().isoformat(timespec='seconds')
    with lock:
        if method == 'DELETE' or (not text and mood is None):
            conn.execute('DELETE FROM journal WHERE day=?', (day,))
            conn.commit()
            store.DIRTY = time.time()
            return 200, {'day': day, 'text': '', 'mood': None, 'deleted': True}
        conn.execute('INSERT INTO journal(day,text,mood,created_at,updated_at) VALUES(?,?,?,?,?) '
                     'ON CONFLICT(day) DO UPDATE SET text=excluded.text, mood=excluded.mood, updated_at=excluded.updated_at',
                     (day, text, mood, now, now))
        conn.commit()
        store.DIRTY = time.time()
        r = conn.execute('SELECT %s FROM journal WHERE day=?' % ','.join(JR_COLS), (day,)).fetchone()
    return 200, jr_row(r)
