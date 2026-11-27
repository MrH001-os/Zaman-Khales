"""کنترلِ ساده‌ی تایمر از گوشی روی وای‌فای خانه.

یک سرورِ جدا (پورت `phone.port`، پیش‌فرض ۸۷۶۶) که روی شبکه‌ی محلی گوش می‌دهد و فقط این کارها را می‌کند:
نشان‌دادنِ وضعیتِ تایمر، شروع/استراحت/ادامه/پایان، و عوض‌کردنِ گروه. هیچ‌چیزِ دیگری از برنامه (تقویم، جورنال، ...) از این در دیده نمی‌شود.
سرورِ اصلی (۱۲۷.۰.۰.۱:۸۷۶۵) دست‌نخورده و فقط محلی می‌ماند.

دسترسی: جفت‌کردن با کدِ ۶ رقمیِ یک‌بارمصرف (از صفحه‌ی /phone روی کامپیوتر) ← گوشی یک توکنِ بلند می‌گیرد و با هدرِ
`X-Phone-Token` می‌فرستد. فقط هشِ توکن‌ها در `data/phone.json` نگه داشته می‌شود.

منطقِ شروع/استراحت/پایان/عوضِ گروه همان `act()` و کلیکِ چیپِ گروه در `web/js/index/` است (`10-timer.js`، `12-actions-today.js`،
`14-render.js`)؛ اگر آن‌ها عوض شدند، این‌جا هم باید عوض شود (`tests/test_phone.py` رفتارِ اصلی را می‌سنجد).
"""
import hashlib, hmac, json, os, re, secrets, socket, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
from . import store
from .config import DATA_DIR, WEB, cfg
from .db import lock
from . import alarms
from .alarms import ALARM, ALARM_LOCK, alarm_stop
from .journal import JR_MAX_BODY, jr_day, jr_stats, jr_write
from .store import put_state

TOKENS_PATH = os.path.join(DATA_DIR, 'phone.json')
PIN_TTL = 300          # ثانیه: کدِ جفت‌کردن این‌قدر اعتبار دارد
PIN_TRIES = 5          # بعد از این‌همه کدِ غلط، کد باطل می‌شود (باید روی کامپیوتر کدِ تازه بسازی)
MAX_BODY = 2048
J_BODY = JR_MAX_BODY     # بدنه‌ی جورنال بزرگ‌تر از بقیه است
PORT = 0               # پورتی که واقعاً گوش می‌دهد؛ start() پرش می‌کند (۰ = خاموش)
DEFAULT_GROUPS = [{'n': 'درس', 'c': '#a8621f'}, {'n': 'پروژه', 'c': '#6a4fc9'}]   # مثل migrate() در 01-groups.js

# ---------------- توکن‌ها و کدِ جفت‌کردن ----------------
_PLOCK = threading.Lock()
_PIN = {'code': None, 'exp': 0.0, 'tries': 0}


def _hash(tok):
    return hashlib.sha256(tok.encode('utf-8')).hexdigest()


def _load_tokens():
    try:
        with open(TOKENS_PATH, encoding='utf-8') as f:
            d = json.load(f)
        return [h for h in d.get('tokens', []) if isinstance(h, str)]
    except (OSError, ValueError, AttributeError):
        return []


def _save_tokens(hashes):
    tmp = TOKENS_PATH + '.tmp'
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        json.dump({'tokens': hashes}, f)
    os.replace(tmp, TOKENS_PATH)


def token_ok(tok):
    if not tok or len(tok) > 200:
        return False
    h = _hash(tok)
    return any(hmac.compare_digest(h, x) for x in _load_tokens())


def devices():
    return len(_load_tokens())


def forget_all():
    with _PLOCK:
        _save_tokens([])
        _PIN.update(code=None, exp=0.0, tries=0)


def new_pin():
    """کدِ ۶ رقمیِ تازه (قبلی باطل می‌شود)."""
    with _PLOCK:
        _PIN.update(code='%06d' % secrets.randbelow(10 ** 6), exp=time.time() + PIN_TTL, tries=0)
        return _PIN['code']


def current_pin():
    """(کد، ثانیه‌ی باقی‌مانده) یا (None, 0)."""
    with _PLOCK:
        left = int(_PIN['exp'] - time.time())
        if _PIN['code'] and left > 0:
            return _PIN['code'], left
        return None, 0


def pair(pin):
    """کد درست ← توکنِ تازه (یک‌بارمصرف بودنِ کد)؛ غلط/منقضی ← None."""
    pin = str(pin or '').strip()
    with _PLOCK:
        if not _PIN['code'] or time.time() > _PIN['exp']:
            _PIN['code'] = None
            return None
        _PIN['tries'] += 1
        if not hmac.compare_digest(pin, _PIN['code']):
            if _PIN['tries'] >= PIN_TRIES:
                _PIN['code'] = None
            return None
        _PIN['code'] = None
        tok = secrets.token_urlsafe(24)
        _save_tokens(_load_tokens() + [_hash(tok)])
        return tok


def lan_ips():
    """آدرس‌های IPv4 این کامپیوتر روی شبکه (به‌جز loopback)، محتمل‌ترین اول."""
    out = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('10.255.255.255', 1))       # بسته‌ای نمی‌رود؛ فقط می‌پرسد کدام کارت مسیر را می‌دهد
        out.append(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if ip not in out:
                out.append(ip)
    except OSError:
        pass
    return [ip for ip in out if not ip.startswith('127.') and ip != '0.0.0.0']


def info():
    """وضعیتِ جفت‌کردن برای صفحه‌ی /phone روی کامپیوتر."""
    pin, left = current_pin()
    return {'enabled': bool(PORT), 'port': PORT, 'urls': ['http://%s:%d' % (ip, PORT) for ip in lan_ips()] if PORT else [],
            'pin': pin, 'pin_left': left, 'devices': devices()}


# ---------------- وضعیت و کارها ----------------
def _now():
    return int(time.time() * 1000)


def _copy_state():
    """نسخه‌ی قابل‌تغییرِ وضعیت (لیست‌ها کپی می‌شوند تا خطای وسطِ کار چیزی را نیمه‌کاره نگذارد)."""
    st = dict(store.STATE) if isinstance(store.STATE, dict) else {}
    st.pop('_rev', None)
    for k in ('segs', 'sessions', 'groups'):
        st[k] = [dict(x) if isinstance(x, dict) else x for x in (st.get(k) or [])]
    if isinstance(st.get('cur'), dict):
        st['cur'] = dict(st['cur'])
    else:
        st['cur'] = None
    if not st['groups']:
        st['groups'] = [dict(g) for g in DEFAULT_GROUPS]
    if st.get('g') not in [g.get('n') for g in st['groups']]:
        st['g'] = st['groups'][0]['n']
    return st


def _feed_item(x):
    return {'id': x['id'], 'kind': x['kind'], 'title': x['title'], 'body': x['body'], 'crit': x['crit'], 'gen': x.get('gen'),
            'actions': [{'id': a[0], 'label': a[1]} for a in x.get('actions') or []], 't': x['t'], 'done': x['done']}


def _feed(since):
    with lock:
        items = list(store.FEED)
    if since is not None:
        items = [x for x in items if x['id'] > since][-50:]
    else:
        items = items[-10:]
    return [_feed_item(x) for x in items]


def _freq(st, now=None):
    """گروه‌های پرکاربرد: امتیازِ ۱۴ روز اخیر با کاهشِ نمایی (نیمه‌عمر ۴ روز) بر حسبِ دقیقه."""
    now = now or _now()
    sc = {}
    for g in st.get('segs') or []:
        if isinstance(g, dict) and g.get('t') == 'w' and g.get('g') and now - g.get('b', 0) < 14 * 86400000:
            w = 0.5 ** ((now - g['b']) / (4 * 86400000))
            sc[g['g']] = sc.get(g['g'], 0) + (g['b'] - g['a']) / 60000 * w
    names = {x.get('n') for x in st['groups'] if isinstance(x, dict)}
    return [n for n, _ in sorted(sc.items(), key=lambda kv: -kv[1]) if n in names][:5]


def _pending(st):
    pid = st.get('pending')
    if not pid:
        return None
    ss = next((x for x in st.get('sessions') or [] if isinstance(x, dict) and x.get('id') == pid), None)
    if not ss:
        return None
    gm = {}
    for g in st['segs']:
        if isinstance(g, dict) and g.get('sid') == pid and g.get('t') == 'w' and g.get('g'):
            gm[g['g']] = gm.get(g['g'], 0) + g['b'] - g['a']
    grp = max(gm, key=gm.get) if gm else ''
    subs = {}
    for g in st['segs']:
        if isinstance(g, dict) and g.get('g') == grp and g.get('sub'):
            subs[g['sub']] = subs.get(g['sub'], 0) + g['b'] - g['a']
    return {'id': pid, 'a': ss.get('a'), 'b': ss.get('b'), 'group': grp, 'sub': ss.get('sub') or '', 'note': ss.get('note') or '',
            'tags': sorted(subs, key=lambda k: -subs[k])[:8]}


def snapshot(st=None, since=None):
    st = _copy_state() if st is None else st
    cur = st.get('cur')
    g = cur.get('g') if cur and cur.get('g') else st['g']
    return {
        'now': _now(), 'rev': store.REV, 'g': g,
        'cur': {'t': cur.get('t'), 'a': cur.get('a'), 'g': cur.get('g') or '', 'sub': cur.get('sub') or ''} if cur else None,
        'groups': [{'n': x['n'], 'c': x.get('c') or '#888', 'dir': x.get('dir') or 'up', 'cap': x.get('cap') or 0, 'p': str(x.get('p') or '')[:40]}
                   for x in st['groups'] if isinstance(x, dict) and x.get('n')],
        'theme': _theme(st),
        'locked': bool((st.get('lock') or {}).get('on')),
        'pending': _pending(st),
        'alarm': _alarm(),
        'feed': _feed(since), 'fv': store.FEED_VER[0],
        'cfg': {'ring_sec': int((cfg().get('phone') or {}).get('ring_sec') or 45)},
        'freq': _freq(st),
    }


THEME_KEYS = ('bg', 'panel', 'ink', 'muted', 'border', 'track', 'study', 'brk', 'prj', 'sec')
_HEX = re.compile(r'^#[0-9a-fA-F]{6}$')


def _theme(st):
    """تمِ انتخابی روی کامپیوتر: {id} برای پیش‌فرض‌ها (پالتشان در remote-themes.js است) یا {id, v} برای تمِ ساخته‌شده."""
    th = st.get('theme') if isinstance(st.get('theme'), dict) else {}
    tid = str(th.get('id') or 'forest')[:40]
    for c in th.get('custom') or []:
        if isinstance(c, dict) and c.get('id') == tid and isinstance(c.get('v'), dict):
            v = {k: c['v'][k] for k in THEME_KEYS if isinstance(c['v'].get(k), str) and _HEX.match(c['v'][k])}
            if len(v) == len(THEME_KEYS):
                return {'id': tid, 'v': v}
    return {'id': tid}


def full_state():
    """کلِ وضعیتِ برنامه برای ساختنِ «خلاصه‌ی امروز» روی گوشی (فقط‌خواندنی؛ پشتِ توکن)."""
    with lock:
        st = json.loads(json.dumps(store.STATE or {}))
    st['_rev'] = store.REV
    st['now'] = _now()
    return st


def day_segs(frm, to):
    """بازه‌های ثبت‌شده‌ای که با [frm, to) هم‌پوشانی دارند (برای ساعت‌های AM/PM و خلاصه‌ی روز در گوشی)."""
    try:
        frm, to = int(frm), int(to)
    except (TypeError, ValueError):
        raise PhoneError(400, 'بازه‌ی نامعتبر')
    if not 0 < to - frm <= 3 * 86400000:
        raise PhoneError(400, 'بازه‌ی نامعتبر')
    out = []
    with lock:
        for g in (store.STATE or {}).get('segs') or []:
            if isinstance(g, dict) and isinstance(g.get('a'), (int, float)) and isinstance(g.get('b'), (int, float)) \
                    and g['b'] > frm and g['a'] < to:
                out.append({'t': g.get('t'), 'a': g['a'], 'b': g['b'], 'g': g.get('g') or '', 'sid': g.get('sid')})
    ses = []
    for x in (store.STATE or {}).get('sessions') or []:
        if isinstance(x, dict) and isinstance(x.get('a'), (int, float)) and isinstance(x.get('b'), (int, float)) \
                and x['b'] > frm and x['a'] < to:
            ses.append({'id': x.get('id'), 'a': x['a'], 'b': x['b'], 'sub': x.get('sub') or ''})
    return {'segs': out[-3000:], 'sessions': ses[-500:]}


def _alarm():
    """آلارمِ فوریِ در حال زنگ (همان که روی کامپیوتر overlay می‌شود) یا None."""
    with ALARM_LOCK:
        if not ALARM['on']:
            return None
        return {'gen': ALARM['gen'], 'title': ALARM['title'], 'body': ALARM['body'], 'kind': ALARM['kind']}


def journal_get(day):
    day = jr_day(day) or jr_stats()['today']
    st = jr_stats()
    from .db import conn
    with lock:
        r = conn.execute('SELECT text, mood FROM journal WHERE day=?', (day,)).fetchone()
    recent = sorted(st['days'], reverse=True)[:30]
    return {'day': day, 'today': st['today'], 'text': r[0] if r else '', 'mood': r[1] if r else None,
            'streak': st['streak'], 'recent': [{'day': d, 'len': st['days'][d], 'mood': st['moods'].get(d)} for d in recent]}


def journal_put(d):
    """ذخیره‌ی جورنالِ یک روز. متنِ خالی برای روزی که چیزی دارد رد می‌شود (حذف فقط از کامپیوتر)."""
    day = jr_day(d.get('day'))
    if not day:
        raise PhoneError(400, 'تاریخ نامعتبر')
    text = d.get('text', '')
    if isinstance(text, str) and not text.strip() and d.get('mood') is None and journal_get(day)['text']:
        raise PhoneError(400, 'متن خالی ذخیره نمی‌شود؛ برای پاک‌کردن از کامپیوتر استفاده کن')
    code, obj = jr_write('PUT', day, {'text': text, 'mood': d.get('mood')})
    if code != 200:
        raise PhoneError(code, obj.get('error', 'ناموفق'))
    return obj


def _close_cur(st, now):
    """closeCur() در 10-timer.js: بازه‌ی در حال اجرا بسته و در segs ثبت می‌شود (بازه‌ی کمتر از ۱ ثانیه ثبت نمی‌شود)."""
    cur = st.get('cur')
    if cur and now - cur.get('a', now) >= 1000:
        sg = {'t': cur.get('t'), 'a': cur['a'], 'b': now, 'sid': cur.get('sid')}
        if cur.get('g'):
            sg['g'] = cur['g']
        if cur.get('fid') is not None:
            sg['fid'] = cur['fid']
        if cur.get('sub'):
            sg['sub'] = cur['sub']
        st['segs'].append(sg)
    st['cur'] = None


def _flex_latest(st, fid):
    best = None
    for f in st.get('flex') or []:
        if isinstance(f, dict) and f.get('id') == fid and (best is None or (f.get('from') or '') >= (best.get('from') or '')):
            best = f
    return best


def _dom_sub(st, sid):
    m = {}
    for g in st['segs']:
        if isinstance(g, dict) and g.get('sid') == sid and g.get('t') == 'w' and g.get('sub'):
            m[g['sub']] = m.get(g['sub'], 0) + g['b'] - g['a']
    return max(m, key=m.get) if m else ''


def _finish(st):
    """finish() در 10-timer.js: جلسه از بازه‌های هم‌sid ساخته می‌شود. روی جلسه‌ی عادی `pending` می‌نشیند
    تا پنجره‌ی «این جلسه چی بود؟» روی کامپیوتر باز شود؛ برای بلوک منعطف لازم نیست."""
    sid = st.get('sid')
    a = b = None
    if sid is not None:
        for g in st['segs']:
            if isinstance(g, dict) and g.get('sid') == sid:
                a = g['a'] if a is None else min(a, g['a'])
                b = g['b'] if b is None else max(b, g['b'])
    fx = _flex_latest(st, st['fid']) if st.get('fid') else None
    dom = _dom_sub(st, sid)
    st['sid'] = None
    st['fid'] = None
    st['sub'] = ''
    if a is None:
        return
    if fx:
        st['sessions'].append({'id': sid, 'a': a, 'b': b, 'sub': fx.get('label') or '', 'note': ''})
        return
    st['sessions'].append({'id': sid, 'a': a, 'b': b, 'sub': dom, 'note': ''})
    st['pending'] = sid


def _start(st, t, now):
    """بخشِ دومِ act() در 12-actions-today.js: شروع کار یا استراحت."""
    if not st.get('sid'):
        st['sid'] = now
    _close_cur(st, now)
    cur = {'t': t, 'a': now, 'sid': st['sid']}
    if t == 'w':
        cur['g'] = st['g']
        if st.get('sub'):
            cur['sub'] = st['sub']
    if st.get('fid'):
        cur['fid'] = st['fid']
    st['cur'] = cur


class PhoneError(Exception):
    def __init__(self, code, msg):
        Exception.__init__(self, msg)
        self.code, self.msg = code, msg


def _commit(st):
    put_state(json.dumps(st, ensure_ascii=False), st, 'phone')
    return snapshot(st)


def act(a):
    """a: 'w' شروع/ادامه‌ی کار، 'b' استراحت، 'x' پایان. تکرارِ یک دستور (دوبار لمس) بی‌اثر است."""
    if a not in ('w', 'b', 'x'):
        raise PhoneError(400, 'دستور نامعتبر')
    with lock:
        st = _copy_state()
        cur, now = st['cur'], _now()
        if a == 'x':
            if (st.get('lock') or {}).get('on'):
                raise PhoneError(423, 'قفل روشن است؛ پایان فقط از کامپیوتر ممکن است')
            if not cur:
                return snapshot(st)
            _close_cur(st, now)
            _finish(st)
        elif a == 'b':
            if not cur:
                raise PhoneError(409, 'تایمر روشن نیست')
            if cur['t'] == 'b':
                return snapshot(st)
            _start(st, 'b', now)
        else:
            if cur and cur['t'] == 'w':
                return snapshot(st)
            _start(st, 'w', now)
        return _commit(st)


def set_group(name):
    """کلیکِ چیپِ گروه در 14-render.js: وقتی کار می‌کنی و گروه عوض می‌شود، بازه‌ی تازه (با گروهِ تازه) شروع می‌شود؛
    با قفلِ روشن جلسه‌ی قبلی تمام و یک جلسه‌ی تازه شروع می‌شود."""
    with lock:
        st = _copy_state()
        if name not in [g.get('n') for g in st['groups']]:
            raise PhoneError(404, 'گروه پیدا نشد')
        cur, now = st['cur'], _now()
        if (st.get('lock') or {}).get('on') and cur and cur['t'] == 'w' and cur.get('g') != name:
            _close_cur(st, now)
            _finish(st)
            st['g'], st['sid'] = name, now
            st['cur'] = {'t': 'w', 'a': now, 'sid': now, 'g': name}
            return _commit(st)
        if st['g'] != name:
            st['sub'] = ''                     # زیرگروه مالِ گروهِ قبلی بود
        st['g'] = name
        if st.get('fid'):
            fl = _flex_latest(st, st['fid'])
            if not fl or str(fl.get('group') or fl.get('label') or '').strip() != name:
                st['fid'] = None               # گروه عوض شد؛ از این به بعد کارِ بلوک حساب نمی‌شود
        if cur and cur['t'] == 'w' and cur.get('g') != name:
            _start(st, 'w', now)
        return _commit(st)


def name_session(d):
    """اسم/یادداشتِ جلسه‌ی در انتظار (pending) را می‌نشاند و pending را پاک می‌کند."""
    sub = str(d.get('sub') or '')[:60]
    note = str(d.get('note') or '')[:500]
    with lock:
        st = _copy_state()
        pid = st.get('pending')
        if not pid or (d.get('id') is not None and d.get('id') != pid):
            return snapshot(st)
        for x in st['sessions']:
            if isinstance(x, dict) and x.get('id') == pid:
                x['sub'], x['note'] = sub, note
        st['pending'] = None
        return _commit(st)


def do_action(d):
    """دکمه‌ی روی هشدار (alarms.ACTIONS): {item: id، action}. تکرار بی‌اثر است؛ هشدارِ منقضی ۴۰۴."""
    try:
        iid = int(d.get('item'))
    except (TypeError, ValueError):
        raise PhoneError(400, 'درخواست نامعتبر')
    act_id = str(d.get('action') or '')
    with lock:
        item = next((x for x in store.FEED if x['id'] == iid), None)
    if not item:
        raise PhoneError(404, 'این هشدار منقضی شده')
    if item['done']:
        return snapshot()
    ok = [a[0] for a in item.get('actions') or []] + ['dismiss']
    if act_id not in ok:
        raise PhoneError(400, 'دکمه‌ی نامعتبر')
    ctx = item.get('ctx') or {}
    kind = item['kind']
    if act_id == 'start':
        if ctx.get('group'):
            try:
                set_group(ctx['group'])
            except PhoneError:
                pass
        act('w')
    elif act_id == 'work':
        act('w')
    elif act_id == 'break':
        act('b')
    elif act_id == 'end':
        act('x')
    elif act_id == 'here':
        alarms.QUIET[kind] = time.time() * 1000 + 60 * 60000
    elif act_id.startswith('snooze'):
        try:
            alarms.snooze_item(item, int(act_id[6:]))
        except ValueError:
            raise PhoneError(400, 'دکمه‌ی نامعتبر')
    elif act_id.startswith('mood:'):
        try:
            m = int(act_id[5:])
        except ValueError:
            raise PhoneError(400, 'دکمه‌ی نامعتبر')
        if not 1 <= m <= 5:
            raise PhoneError(400, 'دکمه‌ی نامعتبر')
        j = journal_get('')
        journal_put({'day': j['day'], 'text': j['text'], 'mood': m})
    store.feed_done(item)
    if item.get('gen') is not None:
        alarm_stop(item['gen'])
    return snapshot()


def wait(since, ag, fv, timeout):
    """long-poll: تا تغییرِ فید/آلارم (یا timeout) صبر می‌کند و بعد snapshot می‌دهد. ag = gen آلارمی که کلاینت می‌شناسد."""
    end = time.time() + max(0, min(timeout, 25))
    while time.time() < end:
        al = _alarm()
        if store.FEED_VER[0] != fv or (al['gen'] if al else None) != ag:
            break
        time.sleep(0.25)
    return snapshot(None, since)


# ---------------- سرور ----------------
# آدرس ← (فایل زیر web/، نوع). فقط همین‌ها از این پورت تحویل داده می‌شوند.
STATIC = {
    '/': ('pages/remote.html', 'text/html; charset=utf-8'),
    '/remote.js': ('js/remote.js', 'application/javascript; charset=utf-8'),
    '/remote.css': ('css/remote.css', 'text/css; charset=utf-8'),
    '/remote-today.js': ('js/remote-today.js', 'application/javascript; charset=utf-8'),
    '/remote-day.js': ('js/remote-day.js', 'application/javascript; charset=utf-8'),
    '/remote-themes.js': ('js/remote-themes.js', 'application/javascript; charset=utf-8'),
    '/fonts.css': ('css/fonts.css', 'text/css; charset=utf-8'),
    '/fonts/Vazirmatn.woff2': ('fonts/Vazirmatn.woff2', 'font/woff2'),
    '/manifest.webmanifest': ('img/manifest.webmanifest', 'application/manifest+json; charset=utf-8'),
    '/icon-192.png': ('img/icon-192.png', 'image/png'),
    '/icon-512.png': ('img/icon-512.png', 'image/png'),
}


class PhoneHandler(BaseHTTPRequestHandler):
    def _send(self, code, body=b'', ctype='text/plain; charset=utf-8', extra=None):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _json(self, code, obj):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode('utf-8'), 'application/json; charset=utf-8')

    def _authed(self):
        return token_ok(self.headers.get('X-Phone-Token', ''))

    def _body(self, limit=MAX_BODY):
        try:
            n = int(self.headers.get('Content-Length', 0))
            d = json.loads(self.rfile.read(n).decode('utf-8')) if 0 < n <= limit else None
        except (ValueError, UnicodeDecodeError):
            d = None
        return d if isinstance(d, dict) else None

    def do_GET(self):
        u = urlparse(self.path).path
        if u == '/api/p/state':
            if not self._authed():
                return self._json(401, {'error': 'unauthorized'})
            q = dict(x.split('=', 1) for x in urlparse(self.path).query.split('&') if '=' in x)
            try:
                since = int(q.get('since'))
            except (TypeError, ValueError):
                since = None
            return self._json(200, snapshot(None, since))
        if u == '/api/p/full':
            if not self._authed():
                return self._json(401, {'error': 'unauthorized'})
            return self._json(200, full_state())
        if u == '/zk.js':            # همان کتابخانه‌ی مشترکِ دسکتاپ (حساب‌های خلاصه‌ی امروز)
            from .handler import read_web
            return self._send(200, read_web('js/zk/').encode('utf-8'), 'application/javascript; charset=utf-8')
        if u == '/api/p/wait':
            if not self._authed():
                return self._json(401, {'error': 'unauthorized'})
            q = dict(x.split('=', 1) for x in urlparse(self.path).query.split('&') if '=' in x)

            def num(k, dflt=None):
                try:
                    return int(q.get(k))
                except (TypeError, ValueError):
                    return dflt
            ag = num('ag')
            return self._json(200, wait(num('since'), ag, num('fv', -1), num('timeout', 20)))
        if u == '/api/p/day':
            if not self._authed():
                return self._json(401, {'error': 'unauthorized'})
            q = dict(x.split('=', 1) for x in urlparse(self.path).query.split('&') if '=' in x)
            try:
                return self._json(200, day_segs(q.get('from'), q.get('to')))
            except PhoneError as e:
                return self._json(e.code, {'error': e.msg})
        if u == '/api/p/journal':
            if not self._authed():
                return self._json(401, {'error': 'unauthorized'})
            q = urlparse(self.path).query
            day = dict(x.split('=', 1) for x in q.split('&') if '=' in x).get('day', '')
            return self._json(200, journal_get(day))
        spec = STATIC.get(u)
        if not spec:
            return self._send(404)
        try:
            with open(os.path.join(WEB, spec[0]), 'rb') as f:
                data = f.read()
        except OSError:
            return self._send(404)
        extra = {'Cache-Control': 'public, max-age=86400'} if spec[1] in ('font/woff2', 'image/png') else None
        if extra:
            self.send_response(200)
            self.send_header('Content-Type', spec[1])
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', extra['Cache-Control'])
            self.end_headers()
            self.wfile.write(data)
            return
        self._send(200, data, spec[1])

    def do_POST(self):
        u = urlparse(self.path).path
        # هدرِ سفارشی = یک صفحه‌ی وبِ دیگر نمی‌تواند (بدون preflight) به این مسیرها بنویسد
        if self.headers.get('X-Phone') != '1':
            return self._send(403)
        if u == '/api/p/pair':
            d = self._body()
            tok = pair(d.get('pin')) if d else None
            return self._json(200, {'token': tok}) if tok else self._json(403, {'error': 'کد اشتباه یا منقضی است'})
        if u not in ('/api/p/act', '/api/p/group', '/api/p/journal', '/api/p/alarm/stop', '/api/p/do', '/api/p/name'):
            return self._send(404)
        if not self._authed():
            return self._json(401, {'error': 'unauthorized'})
        if u == '/api/p/alarm/stop':
            alarm_stop(None)             # آلارمِ در حال زنگِ کامپیوتر را هم قطع می‌کند
            return self._json(200, snapshot())
        d = self._body(J_BODY if u.endswith('journal') else MAX_BODY)
        if d is None:
            return self._json(400, {'error': 'درخواست نامعتبر'})
        try:
            if u.endswith('journal'):
                return self._json(200, journal_put(d))
            if u.endswith('/do'):
                snap = do_action(d)
            elif u.endswith('/name'):
                snap = name_session(d)
            else:
                snap = act(d.get('a')) if u.endswith('act') else set_group(d.get('g'))
        except PhoneError as e:
            return self._json(e.code, {'error': e.msg, 'state': snapshot()})
        return self._json(200, snap)

    def log_message(self, *a):
        pass


def start():
    """سرورِ گوشی را بالا می‌آورد (thread پس‌زمینه). برمی‌گرداند: شیِ سرور یا None اگه خاموش/پورت پر است.
    ZK_PHONE_PORT پورت را عوض می‌کند و `0` یعنی خاموش (تست‌ها از همین استفاده می‌کنند)."""
    global PORT
    c = cfg().get('phone') or {}
    env = os.environ.get('ZK_PHONE_PORT')
    port = int(env) if env not in (None, '') else int(c.get('port') or 8766)
    if port == 0 or (env in (None, '') and not c.get('enabled', True)):
        return None
    try:
        srv = ThreadingHTTPServer((str(c.get('host') or '0.0.0.0'), port), PhoneHandler)
    except OSError as e:
        print('phone: پورت %d باز نشد (%s)؛ کنترلِ گوشی خاموش است' % (port, e), flush=True)
        return None
    PORT = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv
