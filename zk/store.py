"""وضعیت برنامه در حافظه (STATE، REV، DIRTY) + خواندن/نوشتن + پخش زنده به تب‌ها (SSE). متغیرهای تغییرپذیر فقط اینجا تعریف می‌شن؛ بقیه با store.STATE می‌خونن."""
import json, time
from .db import conn, lock

STATE = None
REV = 0
DIRTY = time.time()

# ---------------- live updates (SSE) ----------------
# Every state write bumps REV and wakes each /events subscriber. Subscribers are
# bounded and each has its own deadline so a dead browser tab (or a client that
# stops reading) can never accumulate threads: ThreadingHTTPServer gives every
# live connection a thread, so an unbounded subscriber list would eventually
# exhaust them. Idle connections are reaped here, not by trusting the client.
MAX_SUBS = 32
SUBSCRIBERS = []


def _reap_subscribers():
    """Drop subscribers that overran their deadline or hit the cap (oldest first)."""
    now = time.time()
    dead = [s for s in SUBSCRIBERS if now - s['seen'] > s['ttl']]
    for s in dead:
        if s in SUBSCRIBERS:
            SUBSCRIBERS.remove(s)
    while len(SUBSCRIBERS) > MAX_SUBS:
        SUBSCRIBERS.pop(0)


def _broadcast(obj, rev, src=''):
    """Non-blocking fan-out. Never raises: a broken pipe must not fail a write.
    `src` = id of the client that made the write, so it can recognise its own echo."""
    payload = json.dumps({'rev': rev, 'src': src, 'state': obj}, ensure_ascii=False)
    _push('data: %s\n\n' % payload)


def _push(frame, only_alarm=False):
    """Queue one ready-made SSE frame for every subscriber (or only the alarm-capable ones).
    Returns how many got it. Never raises."""
    n = 0
    for s in list(SUBSCRIBERS):
        if only_alarm and not s.get('alarm'):
            continue
        try:
            s['queue'].put_nowait(frame)
            n += 1
        except Exception:
            # Queue full means a slow reader; drop it rather than grow unbounded.
            if s in SUBSCRIBERS:
                SUBSCRIBERS.remove(s)
    return n


def alarm_clients():
    """Number of live pages that display alarms themselves (the main page, opened from this computer)."""
    _reap_subscribers()
    return sum(1 for s in SUBSCRIBERS if s.get('alarm'))


def broadcast_event(name, obj):
    """Named SSE event (`alarm`, `alarm_stop`, `notice`) to the alarm-capable pages only. Returns the count."""
    return _push('event: %s\ndata: %s\n\n' % (name, json.dumps(obj, ensure_ascii=False)), only_alarm=True)


# ---------------- فیدِ هشدارها برای گوشی ----------------
# notify() هر هشدار را این‌جا هم می‌نویسد؛ گوشی (zk/phone.py) با poll/long-poll آن را می‌خواند. ۱۰۰ تای آخر (حدود یک روز).
# هر مورد: id (صعودی)، kind، title، body، crit (urgency=critical)، gen (آلارمِ سرور که برایش زنگ خورد)،
# actions ([(id، برچسب)]، دکمه‌های گوشی)، ctx (برای اجرای دکمه‌ها؛ به گوشی نمی‌رود)، t (ms)، done (کسی رسیدگی کرد).
FEED = []
FEED_VER = [0]           # با هر افزودن/رسیدگی بالا می‌رود؛ long-poll همین را می‌پاید
_FID = [0]


def feed_add(kind, title, body, crit=False, gen=None, actions=None, ctx=None):
    with lock:
        _FID[0] = max(_FID[0] + 1, int(time.time() * 1000))     # یکتا و صعودی، حتی بعد از ری‌استارت
        item = {'id': _FID[0], 'kind': kind, 'title': title, 'body': body, 'crit': bool(crit), 'gen': gen,
                'actions': [list(a) for a in (actions or [])], 'ctx': ctx or {}, 't': int(time.time() * 1000), 'done': False}
        FEED.append(item)
        del FEED[:-100]
        FEED_VER[0] += 1
        return item


def feed_done(item):
    with lock:
        item['done'] = True
        FEED_VER[0] += 1


# وضعیت فعلی (JSON خام) از دیتابیس
def get_state():
    with lock:
        r = conn.execute("SELECT v FROM kv WHERE k='state'").fetchone()
    return r[0] if r else 'null'


# ذخیره‌ی وضعیت جدید، بالابردن نسخه و خبردادن به همه‌ی تب‌ها
def put_state(txt, obj, src=''):
    global STATE, DIRTY, REV
    DIRTY = time.time()
    with lock:
        conn.execute("INSERT INTO kv VALUES('state',?,?) ON CONFLICT(k) DO UPDATE "
                     "SET v=excluded.v, updated=excluded.updated", (txt, int(time.time())))
        conn.commit()
        STATE = obj
        # Monotonic within the process; seeded from the clock so a restart never
        # re-issues a rev a client already saw.
        REV = max(REV, int(time.time() * 1000))
        rev = REV
    _broadcast(dict(obj, _rev=rev), rev, src)
    return rev
