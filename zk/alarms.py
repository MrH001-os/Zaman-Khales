"""هشدار و صدا: notify، tick و قاعده‌های آلارم (پایان تسک، استراحت، long_run، flex، شمارنده‌ها)."""
import datetime, os, subprocess, threading, time
from time import sleep as _nap     # خواب واقعی (ماژولِ time در تست‌ها با ساعتِ جعلی عوض می‌شود)
from urllib.parse import quote
from . import store
from .config import FALLBACK_SOUND, MUSIC_TYPES, PORT, cfg
from .db import lock
from .flex import _counter_info, _counters_for, _fa, _flex_for, _flex_target, _flex_work, _hhmm

# ---------------- alarms ----------------
# اجرای یه برنامه‌ی بیرونی (نوتیف، صدا) بدون منتظرماندن
def spawn(cmd):
    try:
        p = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                             start_new_session=True)
        threading.Thread(target=p.wait, daemon=True).start()
    except OSError as e:
        print('spawn failed:', cmd[0], e, flush=True)

# وضعیتِ آلارمِ در حال زنگ. آلارم توی خودِ صفحه‌ی اصلی نشان داده می‌شود (overlay) و صدایش را هم همان صفحه پخش می‌کند:
# سرور فقط رویداد را با SSE می‌فرستد (`alarm` / `alarm_stop` / `notice`) و منتظر «ack» می‌ماند.
# اگه صفحه‌ای باز نیست، یا مرورگر اجازه‌ی پخش نداد (autoplay) و ack نیامد، خودِ سرور با paplay صدا را پخش می‌کند.
# صفحه تا وقتی overlay باز است هر ۲ ثانیه ping می‌دهد؛ ساکت‌شدنش = صفحه بسته شده ← قطع.
ALARM = {'on': False, 'proc': None, 'gen': 0, 'thread': None, 'stops': 0, 'ping': 0.0, 'paged': False,
         'title': '', 'body': '', 'kind': '', 't0': 0.0, 'acked': False, 'nack': False}
ALARM_LOCK = threading.RLock()
ACK_WAIT = 2.5            # ثانیه: بعد از ارسالِ رویداد، اگه صفحه ack نداد صدا را سرور می‌زند
NOTICES = {}              # اعلان‌های ساده: id ← ack شده؟
_NID = [0]

def _play(snd):
    return subprocess.Popen(['paplay', snd], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def _kill(p):
    if p is not None and p.poll() is None:
        try:
            p.terminate()
        except OSError:
            pass

def _halt():
    """صدا را قطع کن (قفل را دارد). gen بالا می‌رود تا حلقه‌ی صدای قبلی و ping/stopِ صفحه‌ی قبلی بی‌اعتبار شوند."""
    ALARM['on'] = False
    ALARM['paged'] = False
    ALARM['gen'] += 1
    _kill(ALARM['proc'])
    ALARM['proc'] = None

# پخش مکرر صدا تا وقتی آلارم قطع نشده؛ سه شرطِ پایان: قطعِ صریح، بسته‌شدنِ صفحه، گذشتنِ max_sec
def _alarm_loop(snd, gen, max_s, gone_s=6, owner=True):
    fails = 0
    t0 = time.time()
    try:
        while ALARM['on'] and ALARM['gen'] == gen:
            try:
                p = _play(snd)
            except OSError as e:
                print('alarm: cannot run paplay:', e, flush=True)
                break
            with ALARM_LOCK:
                if not ALARM['on'] or ALARM['gen'] != gen:   # قطع بین Popen و اینجا رسید
                    _kill(p)
                else:
                    ALARM['proc'] = p
            p.wait()
            if ALARM['gen'] != gen:
                break
            if p.returncode and p.returncode > 0:   # خود paplay خطا داد (قطعِ ما کد منفی می‌دهد)
                fails += 1
                print('alarm: paplay failed, code', p.returncode, flush=True)
                if fails >= 3:
                    break
            else:
                fails = 0
            with ALARM_LOCK:
                if ALARM['gen'] != gen:
                    break
                now = time.time()
                if ALARM['paged'] and now - ALARM['ping'] > gone_s:
                    _stop_all('page closed, stopping')
                    break
                if max_s > 0 and now - t0 >= max_s:
                    _stop_all('max duration reached, stopping')
                    break
            time.sleep(0)
    finally:
        with ALARM_LOCK:
            if ALARM['gen'] == gen:           # به هر دلیلی تموم شد، وضعیت گیر نکنه
                ALARM['proc'] = None
                if owner:                     # وقتی فقط صدایارِ ناظرِ صفحه بود، خودِ آلارم (overlay) می‌ماند
                    ALARM['on'] = False

def sound_file(kind):
    """مسیر فایل صدای یک نوع هشدار (برای /api/sound/<kind>)؛ None اگه آن نوع صدا ندارد."""
    c = cfg().get(kind)
    if not isinstance(c, dict) or not c.get('sound'):
        return None
    snd = c['sound']
    if not os.path.exists(snd):
        snd = FALLBACK_SOUND
    if not os.path.exists(snd) or snd.rsplit('.', 1)[-1].lower() not in MUSIC_TYPES:
        return None
    return snd

def _alarm_payload(gen):
    return {'gen': gen, 'title': ALARM['title'], 'body': ALARM['body'], 'kind': ALARM['kind'],
            't0': int(ALARM['t0'] * 1000), 'sound': '/api/sound/%s' % ALARM['kind'],
            'max_sec': int((cfg().get('alarm') or {}).get('max_sec') or 0)}

# قطع به‌خاطر سقف یا بسته‌شدن صفحه (قفل را دارد): صدا و overlay هر دو بسته شوند
def _stop_all(why):
    print('alarm:', why, flush=True)
    gen = ALARM['gen']                 # قبل از _halt (که gen را بالا می‌برد): صفحه با همین gen می‌شناسد
    _halt()
    ALARM['stops'] += 1
    store.broadcast_event('alarm_stop', {'gen': gen})

# ناظرِ آلارمِ صفحه‌ای: ack نیامد ← صدای سرور؛ سقفِ max_sec؛ بسته‌شدنِ صفحه
def _page_supervisor(snd, gen, max_s, gone_s):
    t0, server = time.time(), False
    while True:
        _nap(0.25)
        with ALARM_LOCK:
            if not ALARM['on'] or ALARM['gen'] != gen:
                return
            now = time.time()
            if not server and not ALARM['acked'] and (ALARM['nack'] or now - t0 >= ACK_WAIT):
                server = True
                print('alarm: page did not take the sound, playing it from the server', flush=True)
                left = max(1, max_s - (now - t0)) if max_s > 0 else 0
                threading.Thread(target=_alarm_loop, args=(snd, gen, left, gone_s, False), daemon=True).start()
            if ALARM['paged'] and now - ALARM['ping'] > gone_s:
                return _stop_all('page closed, stopping')
            if max_s > 0 and now - t0 >= max_s:
                return _stop_all('max duration reached, stopping')

# شروع آلارم. آلارمِ در حال زنگ جایگزین می‌شود، نه رد؛ وگرنه یک آلارمِ گیرکرده جلوی همه‌ی بعدی‌ها را می‌گرفت.
#   صفحه‌ی اصلی باز است ← overlay + صدا توی خودِ صفحه (ناظر اگه لازم شد صدا را به سرور می‌دهد)
#   صفحه‌ای باز نیست   ← صدای سرور، و (اگه alarm.open_page_if_closed) صفحه‌ی اصلی باز می‌شود تا بشود قطعش کرد
def alarm_start(snd, title, body, kind='task_end'):
    ac = cfg().get('alarm', {})
    max_s = int(ac.get('max_sec') or 0)
    gone_s = float(ac.get('page_gone_sec') or 6)      # صفحه‌ای که قبلاً ping می‌داد و این‌همه ثانیه ساکت ماند = بسته شده
    with ALARM_LOCK:
        if ALARM['on']:
            print('alarm: replacing the ringing one with:', title, flush=True)
            _halt()
        ALARM['gen'] += 1
        gen = ALARM['gen']
        ALARM.update(on=True, paged=False, title=title, body=body, kind=kind, t0=time.time(), acked=False, nack=False)
        page = store.broadcast_event('alarm', _alarm_payload(gen)) > 0
        if page:
            t = threading.Thread(target=_page_supervisor, args=(snd, gen, max_s, gone_s), daemon=True)
        else:
            t = threading.Thread(target=_alarm_loop, args=(snd, gen, max_s, gone_s), daemon=True)
        ALARM['thread'] = t
        t.start()
    print('alarm: started:', title, '(in page)' if page else '(server sound)', flush=True)
    if not page and ac.get('open_page_if_closed', True):
        spawn(['xdg-open', 'http://127.0.0.1:%d/' % PORT])

# ack صفحه: gen = آلارمِ فوری، nid = اعلانِ ساده. ok=False یعنی مرورگر اجازه‌ی پخش نداد ← سرور خودش بزند.
def alarm_ack(gen=None, nid='', ok=True):
    if nid:
        if nid in NOTICES and ok:
            NOTICES[nid] = True
        return
    with ALARM_LOCK:
        if ALARM['on'] and (gen is None or gen == ALARM['gen']):
            if ok:
                ALARM['acked'] = True
            else:
                ALARM['nack'] = True

# ping صفحه‌ی آلارم: «هنوز بازم». gen اگه داده شود باید با آلارمِ فعلی بخواند.
def alarm_ping(gen=None):
    with ALARM_LOCK:
        if ALARM['on'] and (gen is None or gen == ALARM['gen']):
            ALARM['paged'] = True
            ALARM['ping'] = time.time()

# قطع صدا (دکمه‌ی صفحه، بسته‌شدنِ صفحه با gen، یا /api/alarm/stop)
def alarm_stop(gen=None):
    with ALARM_LOCK:
        if gen is not None and gen != ALARM['gen']:
            return                 # صفحه‌ی قدیمی؛ آلارمِ فعلی مالِ او نیست
        was = ALARM['gen']
        _halt()
        ALARM['stops'] += 1        # the alarm page watches this to reset itself
        store.broadcast_event('alarm_stop', {'gen': was})   # همه‌ی تب‌ها overlay را ببندند
    print('alarm: stopped', flush=True)

# اعلانِ ساده (نه آلارمِ فوری): کارتِ کوچک توی صفحه + صدای کوتاه؛ ack نیامد ← paplay از سرور
def _notice(kind, title, body, snd):
    _NID[0] += 1
    nid = '%d-%d' % (int(time.time()), _NID[0])
    NOTICES[nid] = False
    for k in list(NOTICES)[:-50]:
        del NOTICES[k]
    ev = {'id': nid, 'kind': kind, 'title': title, 'body': body, 'sound': '/api/sound/%s' % kind if snd else ''}
    if not store.broadcast_event('notice', ev):
        NOTICES.pop(nid, None)
        return False

    def late():
        if snd and not NOTICES.get(nid):
            spawn(['paplay', snd])
    if snd:
        t = threading.Timer(ACK_WAIT, late)
        t.daemon = True
        t.start()
    return True

# دکمه‌های عملِ هر نوع هشدار روی گوشی (اجرایشان در zk/phone.py: do_action)
ACTIONS = {
    'task_start': [('start', 'شروع'), ('snooze10', '۱۰ دقیقه بعد')],
    'task_end': [('break', 'استراحت'), ('end', 'پایان جلسه'), ('snooze5', '۵ دقیقه بعد')],
    'break_end': [('work', 'ادامه کار'), ('snooze5', '۵ دقیقه دیگر'), ('end', 'پایان')],
    'long_run': [('here', 'هستم'), ('break', 'استراحت'), ('end', 'پایان')],
    'flex_remind': [('snooze30', '۳۰ دقیقه بعد')],
    'counter_remind': [('snooze30', '۳۰ دقیقه بعد')],
    'journal_remind': [('mood:%d' % i, e) for i, e in enumerate(['😞', '😕', '😐', '🙂', '😄'], 1)],
}
QUIET = {}                # kind ← تا کی (ms) این نوع هشدار ساکت است («هستم» روی «هنوز اینجایی؟»)
SNOOZED = []              # هشدارهای «بعداً»؛ {due, kind, title, body, ctx}. فقط در حافظه‌اند (با ری‌استارت پاک می‌شوند)

def snooze_item(item, minutes):
    SNOOZED.append({'due': time.time() * 1000 + minutes * 60000, 'kind': item['kind'], 'title': item['title'],
                    'body': item['body'], 'ctx': item.get('ctx') or {}})
    del SNOOZED[:-50]

def tick_snoozed(now):
    due = [x for x in SNOOZED if x['due'] <= now]
    for x in due:
        SNOOZED.remove(x)
        notify(x['kind'], x['title'], x['body'], ctx=x['ctx'])

# نوتیفیکیشن دسکتاپ + صدا، طبق تنظیمات هر نوع هشدار
def notify(kind, title, body, actions=None, ctx=None):
    c = cfg().get(kind, {})
    spawn(['notify-send', '-a', 'زمان خالص', '-u', c.get('urgency', 'normal'), title, body])
    snd = c.get('sound', '')
    gen = None
    if snd:
        if not os.path.exists(snd):
            snd = FALLBACK_SOUND
        if os.path.exists(snd):
            if c.get('urgency') == 'critical':
                alarm_start(snd, title, body, kind)
                with ALARM_LOCK:
                    gen = ALARM['gen'] if ALARM['on'] else None
            elif not _notice(kind, title, body, snd):
                spawn(['paplay', snd])
    # بعد از آلارم تا gen را داشته باشد. حتی اگه صدا تنظیم/پیدا نشد، گوشی هشدار را می‌گیرد (قبلاً این‌جا گم می‌شد)
    store.feed_add(kind, title, body, c.get('urgency') == 'critical', gen,
                   ACTIONS.get(kind, []) if actions is None else actions, ctx)

fired = {}
# هر هشدار با یه کلید فقط یک‌بار می‌ره
def fire_once(key, kind, title, body, ctx=None):
    if key in fired:
        return
    fired[key] = time.time()
    if QUIET.get(kind, 0) > time.time() * 1000:
        return
    print('alarm', kind, title, body, flush=True)
    notify(kind, title, body, ctx=ctx)
    if len(fired) > 2000:
        for k in sorted(fired, key=fired.get)[:1000]:
            del fired[k]


# ── تنظیمِ هر گروه (از پنجره‌ی ✎ گروه‌ها): nolong / long / brk / brkrep ──
def _group_cfg(st, name):
    for g in st.get('groups') or []:
        if isinstance(g, dict) and g.get('n') == name:
            return g
    return {}

def _pos_min(v):
    try:
        v = int(v)
    except (TypeError, ValueError):
        return 0
    return v if 0 < v <= 24 * 60 else 0

def _no_long(G):
    """«هنوز اینجایی؟» برای این گروه خاموش است؟ پیش‌فرض: گروه‌های خنثی (خواب و...) بله."""
    return bool(G.get('nolong')) if 'nolong' in G else G.get('dir') == 'neutral'

def _cur_group(st, cur):
    """گروهِ بازه‌ی در حال اجرا. استراحتِ جدید g ندارد؛ از آخرین کارِ همین جلسه یا گروهِ انتخاب‌شده می‌گیریم."""
    g = str(cur.get('g') or '').strip()
    if g:
        return g
    for x in reversed(st.get('segs') or []):
        if x.get('sid') == cur.get('sid') and x.get('t') == 'w' and x.get('g'):
            return str(x['g']).strip()
    return str(st.get('g') or '').strip()

# حدِ استراحتِ گروه: بعد از brk دقیقه یک‌بار هشدار، و تا وقتی استراحت ادامه دارد هر brkrep (پیش‌فرض ۵) دقیقه
def tick_group_break(st, now):
    cur = st.get('cur')
    if not cur or cur.get('t') != 'b':
        return
    g = _cur_group(st, cur)
    G = _group_cfg(st, g)
    limit = _pos_min(G.get('brk')) * 60000
    if limit <= 0 or now - cur['a'] < limit:
        return
    rep = (_pos_min(G.get('brkrep')) or int(cfg().get('alarm', {}).get('group_break_repeat_min') or 5)) * 60000
    n = min(int((now - cur['a'] - limit) // rep), 200)
    if n == 0:
        msg = 'استراحت از %d دقیقه گذشت؛ برگرد سر کار' % (limit // 60000)
    else:
        msg = 'هنوز داری استراحت می‌کنی (%d دقیقه)؛ برگرد سر کار' % ((now - cur['a']) // 60000)
    fire_once('gb:%s:%d' % (cur['a'], n), 'break_end', 'پایان استراحت', g + ' — ' + msg)

# تایمر فراموش‌شده: بازه‌ی در حال اجرا از حدِ مجاز بلندتر شد ← «هنوز اینجایی؟» (هر repeat_min دقیقه تکرار)
def tick_long(st, c, now):
    cur, lr = st.get('cur'), c.get('long_run') or {}
    if not cur or not lr:
        return
    try:
        a, kind = cur['a'], cur.get('t')
    except (KeyError, TypeError):
        return
    g = _cur_group(st, cur)
    G = _group_cfg(st, g)
    if _no_long(G):
        return          # مثلاً خواب: ۷ ساعت طول کشیدنش مهم نیست
    limit = (lr.get('work_min' if kind == 'w' else 'break_min') or 0) * 60000
    if kind == 'w' and _pos_min(G.get('long')):
        limit = _pos_min(G['long']) * 60000          # حدِ مخصوصِ این گروه (حتی اگه حدِ کلی خاموش باشد)
    if kind == 'b' and _pos_min(G.get('brk')):
        return          # استراحتِ این گروه حدِ خودش را دارد (tick_group_break)
    if limit <= 0 or now - a < limit:
        return
    # خواب (عادت ثابتی با همین گروه) داخل پنجره‌ی برنامه‌اش طبیعیه که طولانی باشه؛
    # بعد از پایانش (با تلورانس) معافیت تموم می‌شه، پس خواب‌موندن هم آلارم می‌گیره
    for t in st.get('tasks') or []:
        try:
            if t.get('kind') == 'habit' and str(t.get('group') or t.get('label') or '').strip() == g:
                tol = (t['tol'] if t.get('tol') is not None else 30) * 60000
                if t['start'] - tol <= now <= t['end'] + tol:
                    return
        except (KeyError, TypeError):
            continue
    rep = (lr.get('repeat_min') or 0) * 60000
    n = int((now - a - limit) // rep) if rep > 0 else 0
    h, m = divmod(int((now - a) // 60000), 60)
    dur = ('%d ساعت و ' % h if h else '') + '%d دقیقه' % m
    fire_once('lr:%s:%d' % (a, n), 'long_run', 'هنوز اینجایی؟',
              'تایمر %s «%s» %s است که روشنه. اگه فراموش کردی، متوقفش کن.' % ('کار' if kind == 'w' else 'استراحت', g, dur))

def _task_group(st, t):
    """گروهِ یک تسک: فیلد group یا خودِ برچسب اگه نامِ یک گروه باشد؛ وگرنه '' (دکمه‌ی «شروع» گروه را عوض نمی‌کند)."""
    names = [g.get('n') for g in st.get('groups') or [] if isinstance(g, dict)]
    for v in (t.get('group'), t.get('label')):
        if v and str(v).strip() in names:
            return str(v).strip()
    return ''

def tick_journal(st, c, now):
    """ساعتِ journal_remind.at اگه جورنالِ امروز هنوز نوشته نشده، یادآور (با دکمه‌ی حال) می‌رود."""
    jr = c.get('journal_remind') or {}
    at = _hhmm(jr.get('at'), None) if jr.get('at') else None
    if at is None:
        return
    nowd = datetime.datetime.fromtimestamp(now / 1000.0)
    secs = nowd.hour * 3600 + nowd.minute * 60 + nowd.second
    if not 0 <= secs - at * 60 <= c['grace_sec']:
        return
    day = nowd.strftime('%Y-%m-%d')
    try:
        from .journal import jr_stats
        if day in jr_stats()['days']:
            return
    except Exception:
        pass
    fire_once('jn:%s' % day, 'journal_remind', 'جورنال امروز', 'امروز چطور بود؟ حالت را بزن یا چند خط بنویس')

def tick_group_break_if_free(st, now):
    """قاعده‌ی استراحتِ تسک/بلوک (bl) اولویت دارد؛ فقط اگه چنین قاعده‌ای برای این استراحت نیست، حدِ گروه کار می‌کند."""
    cur = st.get('cur')
    if cur and cur.get('t') == 'b':
        a = cur['a']
        for t in st.get('tasks') or []:
            try:
                if t['start'] <= a < t['end'] and int(t.get('bl') or 0) > 0:
                    return
            except (KeyError, TypeError, ValueError):
                continue
        fid = cur.get('fid')
        if fid:
            for f in st.get('flex') or []:
                if f.get('id') == fid and f.get('type') != 'habit' and int(f.get('bl') or 0) > 0:
                    return
    tick_group_break(st, now)

# هر ثانیه: چک می‌کنه کدام هشدار (شروع/پایان تسک، پایان استراحت) موعدش رسیده
def tick():
    with lock:
        st = store.STATE
    if not st:
        return
    c = cfg()
    now = time.time() * 1000
    nowd = datetime.datetime.fromtimestamp(now / 1000.0)
    grace = c['grace_sec'] * 1000
    cur = st.get('cur')
    tasks = st.get('tasks') or []
    working = bool(cur and cur.get('t') == 'w')
    for t in tasks:
        try:
            s, e = t['start'], t['end']
        except (KeyError, TypeError):
            continue
        label = t.get('label') or 'تسک'
        if 0 <= now - s <= grace and not working:
            fire_once('ts:%s:%s' % (t.get('id'), s), 'task_start', 'شروع تسک', label,
                      ctx={'group': _task_group(st, t)})
        if 0 <= now - e <= grace and t.get('kind') != 'event':
            fire_once('te:%s:%s' % (t.get('id'), e), 'task_end', 'پایان تسک', label)
    if cur and cur.get('t') == 'b':
        a = cur['a']
        act = None
        for t in tasks:
            if t['start'] <= a < t['end'] and (act is None or t['start'] > act['start']):
                act = t
        # بلوک منعطف هم می‌تواند استراحتِ مجاز داشته باشد (bn/bl)؛ اگر تسکی در
        # این لحظه فعال نیست، قاعده‌ی بلوکِ در حال اجرا (cur.fid) جای آن را می‌گیرد.
        fx = None
        fid = cur.get('fid')
        if act is None and fid:
            for f in st.get('flex') or []:
                if f.get('id') == fid and f.get('type') != 'habit':
                    fx = f
                    break
        src = act if act is not None else fx
        if src is not None:
            bl = int(src.get('bl') or 0) * 60000
            bn = int(src.get('bn') or 0)
            if bl > 0 and now - a >= bl:
                rep = c['break_repeat_sec'] * 1000
                n = 1 if rep <= 0 else min(1 + int((now - a - bl) // rep), int(c.get('break_repeat_max') or 10))
                if fx is not None:
                    # استراحت‌های همین بلوک، در بازه‌ی روزِ جاری
                    d0 = nowd.replace(hour=0, minute=0, second=0, microsecond=0).timestamp() * 1000
                    used = 1 + sum(1 for g in st.get('segs', [])
                                   if g.get('t') == 'b' and g.get('fid') == fid
                                   and d0 <= g.get('a', 0) < d0 + 24 * 3600 * 1000)
                    where = 'بلوک'
                else:
                    used = 1 + sum(1 for g in st.get('segs', [])
                                   if g.get('t') == 'b' and act['start'] <= g['a'] < act['end'])
                    where = 'تسک'
                if n > 1:
                    msg = 'هنوز داری استراحت می‌کنی؛ برگرد سر کار'
                elif bn and used <= bn:
                    msg = 'استراحت %d از %d تموم شد' % (used, bn)
                else:
                    msg = 'این استراحت از سهمیه‌ی %s بیرونه' % where
                fire_once('br:%s:%d' % (a, n), 'break_end', 'پایان استراحت',
                          (src.get('label') or where) + ' — ' + msg)
    tick_group_break_if_free(st, now)
    tick_flex(st, c, now)
    tick_counters(st, c, now)
    tick_long(st, c, now)
    tick_journal(st, c, now)
    tick_snoozed(now)


def tick_flex(st, c, now):
    """1) alarm when the running flexible block has just completed another block of work;
       2) reminder for flexible blocks/habits still unfinished at their «before HH:MM» time
          (or at flex_remind_at for the ones without it)."""
    flex = st.get('flex') or []
    if not flex:
        return
    grace = c['grace_sec'] * 1000
    nowd = datetime.datetime.fromtimestamp(now / 1000.0)
    day = nowd.strftime('%Y-%m-%d')
    a = nowd.replace(hour=0, minute=0, second=0, microsecond=0).timestamp() * 1000
    b = a + 24 * 3600 * 1000
    wd = (nowd.weekday() + 2) % 7          # Python: Mon=0..Sun=6 -> Sat=0..Fri=6
    active = _flex_for(flex, day, wd)
    done_map = st.get('flexDone') or {}

    cur = st.get('cur')
    if cur and cur.get('t') == 'w' and cur.get('fid'):
        for f in active:
            if f.get('id') != cur['fid'] or f.get('type') == 'habit':
                continue
            L = max(1, int(f.get('len') or 60)) * 60000
            cnt = max(1, int(f.get('count') or 1))
            work = _flex_work(st, f['id'], a, b, now)
            n = int(work // L)
            # only right after the block was completed (not for old work, e.g. after a restart)
            if 1 <= n <= cnt and work - n * L <= grace:
                fire_once('fb:%s:%s:%d' % (f['id'], day, n), 'task_end', 'پایان بلوک',
                          '%s — بلوک %d از %d' % (f.get('label') or 'بلوک', n, cnt))

    mins = nowd.hour * 60 + nowd.minute
    secs = mins * 60 + nowd.second
    default_at = _hhmm(c.get('flex_remind_at'), 21 * 60)
    late = []
    for f in active:
        if f.get('type') == 'habit':
            finished = bool(done_map.get('%s|%s' % (f.get('id'), day)))
        else:
            finished = _flex_work(st, f.get('id'), a, b, now) >= _flex_target(f)
        if finished:
            continue
        label = f.get('label') or 'بلوک'
        if f.get('by'):
            at = _hhmm(f['by'], None)
            if at is not None and 0 <= secs - at * 60 <= grace // 1000:
                fire_once('fr:%s:%s' % (f.get('id'), day), 'flex_remind', 'ترجیحاً تا الان',
                          '%s هنوز مونده (قرار بود قبل از %s باشه)' % (label, f['by']))
        else:
            late.append(label)
    if late and 0 <= secs - default_at * 60 <= grace // 1000:
        fire_once('fe:%s' % day, 'flex_remind', 'هنوز %d مورد مونده' % len(late), '، '.join(late))


def tick_counters(st, c, now):
    """در counter_remind_at (پیش‌فرض ۲۱:۰۰) اگه سهمیه‌ی امروزِ تسک‌های غیرزمانی ناتمومه، یه یادآور می‌ره."""
    if not st.get('counters'):
        return
    nowd = datetime.datetime.fromtimestamp(now / 1000.0)
    day = nowd.strftime('%Y-%m-%d')
    secs = nowd.hour * 3600 + nowd.minute * 60 + nowd.second
    at = _hhmm(c.get('counter_remind_at'), 21 * 60)
    if not 0 <= secs - at * 60 <= c['grace_sec']:
        return
    late = []
    for ct in _counters_for(st, day):
        total, today, target, quota = _counter_info(st, ct, day)
        if total >= target or today >= quota:
            continue
        late.append('%s %s از سهمیه‌ی «%s» مونده' % (
            _fa(quota - today), ct.get('unit') or '', ct.get('label') or 'تسک'))
    if late:
        fire_once('cr:%s' % day, 'counter_remind',
                  'سهمیه‌ی امروز' if len(late) == 1 else 'هنوز %d سهمیه مونده' % len(late),
                  '، '.join(' '.join(x.split()) for x in late))

# حلقه‌ی همیشه‌روشن که tick را هر ثانیه صدا می‌زند
def alarm_loop():
    while True:
        try:
            tick()
        except Exception as e:
            print('alarm error:', repr(e), flush=True)
        time.sleep(1)
