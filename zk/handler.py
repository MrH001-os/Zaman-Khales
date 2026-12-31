"""سرور HTTP: نگاشت آدرس‌ها به فایل‌ها (PAGES)، تحویل bundle، و همه‌ی مسیرهای /api."""
import hashlib, json, os, re, select, socket, time
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs
from urllib.parse import unquote
from urllib.parse import urlparse
from . import store
from .config import BG_DIR, BG_MAX, BG_TYPES, SOUND_TYPES, PORT, WEB, cfg
from .db import lock
from .store import MAX_SUBS, SUBSCRIBERS, _reap_subscribers, get_state, put_state
from .alarms import ALARM, ALARM_LOCK, alarm_ack, alarm_ping, alarm_stop, notify, sound_file
from .backup import backup_status, do_backup
from .media import _img_ext, bg_prune

# آدرس عمومی ← فایل داخل web/ (آدرس‌ها ثابت موندن، فقط جای فایل‌ها عوض شده)
PAGES = {
    '/': 'pages/index.html', '/index.html': 'pages/index.html',
    '/alarm': 'pages/alarm.html', '/calendar': 'pages/calendar.html',
    '/goals': 'pages/goals.html', '/plan': 'pages/plan.html',
    '/zk.js': 'js/zk/', '/theme.js': 'js/theme.js', '/index.js': 'js/index/',
    '/dock.js': 'js/dock.js', '/dock.css': 'css/dock.css',
    '/dayplan': 'pages/dayplan.html', '/dayplan.js': 'js/dayplan.js', '/dayplan.css': 'css/dayplan.css',
    '/index.css': 'css/index/', '/fonts.css': 'css/fonts.css',
    '/alarm.css': 'css/alarm.css',
    '/alarm.js': 'js/alarm.js',
    '/calendar.css': 'css/calendar.css',
    '/calendar.js': 'js/calendar.js',
    '/goals.css': 'css/goals.css',
    '/goals.js': 'js/goals.js',
    '/goalweek.js': 'js/goalweek.js',
    '/plan.css': 'css/plan.css',
    '/plan.js': 'js/plan.js',
}


# bundle ها: پوشه‌ای که تکه‌هایش به ترتیب نام پشت‌سرهم چسبانده و به‌صورت یک فایل تحویل داده می‌شود.
#   ext     پسوند تکه‌ها
#   outside تکه‌ای که بیرون از wrapper می‌نشیند (اگه باشه، اول می‌آید)
#   open/close  wrapper اطراف بقیه‌ی تکه‌ها ('' = بدون wrapper)
#   mark    یک خط توضیح قبل از هر تکه (%s = اسم تکه)؛ None = بدون نشانه تا خروجی بایت‌به‌بایت = اتصال ساده‌ی تکه‌ها
BUNDLES = {
    'js/index/': {'ext': '.js', 'outside': '00-boot.js', 'open': '(function () {\n', 'close': '})();\n',
                  'mark': '/* ── %s ── */\n'},
    'js/zk/': {'ext': '.js', 'outside': '00-header.js', 'mark': None,
               'open': '(function (g) {\n', 'close': '})(typeof window !== "undefined" ? window : globalThis);\n'},
    'css/index/': {'ext': '.css', 'outside': None, 'open': '', 'close': '', 'mark': None},
}


def read_web(page):
    """متنِ یک فایل ثابت زیر web/.
    اگه مسیر با «/» تموم بشه، یک «bundle» است (جدولِ BUNDLES بالا): همه‌ی تکه‌های اون پوشه به ترتیب نام
    (۰۰-، ۰۱-، ...) پشت‌سر هم، داخل wrapper خودش (برای js/index یک IIFE، برای js/zk یک IIFE با g)، به‌صورت
    یک فایل تحویل داده می‌شن. یعنی کد مثل قبل یک scope مشترک داره ولی توی سورس چند فایل کوچیکه.
    تکه‌ی «outside» (مثلاً 00-boot.js: جای تزریق وضعیت) بیرون از wrapper می‌شینه."""
    path = os.path.join(WEB, page)
    if not page.endswith('/'):
        with open(path, encoding='utf-8') as f:
            return f.read()
    spec = BUNDLES.get(page)
    if spec is None:
        raise OSError('bundle ناشناخته: ' + page)
    names = sorted(n for n in os.listdir(path) if n.endswith(spec['ext']))
    if not names:
        raise OSError('bundle خالی: ' + page)
    head, body = '', []
    for n in names:
        with open(os.path.join(path, n), encoding='utf-8') as f:
            text = f.read()
        if n == spec['outside']:
            head = text
        else:
            body.append((spec['mark'] % n if spec['mark'] else '') + text)
    return head + spec['open'] + ''.join(body) + spec['close']

# ---------------- http ----------------
class H(BaseHTTPRequestHandler):
    # درخواستِ محلی (از خودِ این کامپیوتر): تنها حالتی که اجازه‌ی نوشتن داره
    def _local(self):
        return self.headers.get('Host', '') in ('127.0.0.1:%d' % PORT, 'localhost:%d' % PORT)

    # دسترسیِ فقط‌خواندنی از بیرون: اسم‌هایی که توی config.json زیر remote_hosts نوشتی (مثلاً آدرس tailscale serve)
    def _remote(self):
        h = self.headers.get('Host', '').split(':')[0].lower()
        return h in [str(x).lower() for x in (cfg().get('remote_hosts') or [])]

    # فقط Hostهای شناخته‌شده (جلوگیری از DNS rebinding)؛ نوشتن جداگانه فقط با _local مجازه
    def _host_ok(self):
        if self._local() or self._remote():
            return True
        print('host rejected:', self.headers.get('Host', ''), flush=True)
        return False

    # ارسال پاسخ (بدون کش)
    def _send(self, code, body=b'', ctype='text/plain; charset=utf-8', extra=None):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        if 'Cache-Control' not in (extra or {}):
            self.send_header('Cache-Control', 'no-store')
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    # GET: صفحه‌ها، فایل‌های ثابت و API خواندنی
    def do_GET(self):
        if not self._host_ok():
            return self._send(403)
        u = urlparse(self.path).path
        if u == '/events':
            # alarm=1: the main page asks to display alarms itself; only for requests from this computer
            alarm = self._local() and (parse_qs(urlparse(self.path).query).get('alarm') or [''])[0] == '1'
            return self._stream(alarm)
        m = re.fullmatch(r'/api/sound/([a-z_]+)', u)
        if m:
            return self._sound(m.group(1))
        if u.startswith('/bg/'):
            m = re.fullmatch(r'[0-9a-f]{40}\.(jpg|png|webp)', u[4:])
            if not m:
                return self._send(404)
            try:
                with open(os.path.join(BG_DIR, u[4:]), 'rb') as f:
                    data = f.read()
            except OSError:
                return self._send(404)
            return self._send(200, data, BG_TYPES[m.group(1)],
                              {'Cache-Control': 'private, max-age=31536000, immutable',
                               'X-Content-Type-Options': 'nosniff'})
        if u == '/fonts/Vazirmatn.woff2':
            # فونت دودویی است و کش‌پذیر (برخلاف صفحه‌ها که no-store‌اند)؛ هر بار دانلودش بی‌معنی است
            try:
                with open(os.path.join(WEB, 'fonts', 'Vazirmatn.woff2'), 'rb') as f:
                    data = f.read()
            except OSError:
                return self._send(404)
            return self._send(200, data, 'font/woff2',
                              {'Cache-Control': 'public, max-age=31536000, immutable',
                               'X-Content-Type-Options': 'nosniff'})
        page = PAGES.get(u)
        if page:
            try:
                body = read_web(page)
            except OSError:
                return self._send(404)
            # وضعیت به index.js تزریق می‌شود (نه HTML)؛ `</` باید فرار شود تا
            # داخل رشته‌ی JSON تگ بسته‌ی اسکریپت ساخته نشود.
            state = get_state().replace('</', '<\\/')
            body = body.replace('/*__ZK_STATE__*/null', state, 1)
            if u.endswith('.js'):
                ctype = 'application/javascript; charset=utf-8'
            elif u.endswith('.css'):
                ctype = 'text/css; charset=utf-8'
            else:
                ctype = 'text/html; charset=utf-8'
            # فایل‌های ثابت نباید کش شوند: بدون این هدر، مرورگر CSS/JS قدیمی را
            # نگه می‌دارد و بعد از هر تغییرِ ظاهری، صفحه بی‌تغییر می‌ماند (و
            # گمان می‌کنی قاعده‌ات اعمال نشده). `no-store` مطمئن‌ترین گزینه است.
            self.send_response(200)
            self.send_header('Content-Type', ctype)
            self.send_header('Cache-Control', 'no-store, must-revalidate')
            self.send_header('Pragma', 'no-cache')
            self.send_header('Expires', '0')
            self.end_headers()
            self.wfile.write(body.encode('utf-8'))
            return
        if self.path == '/api/backup':
            return self._send(200, json.dumps(backup_status()).encode('utf-8'), 'application/json')
        if self.path == '/api/subs':
            _reap_subscribers()
            return self._send(200, json.dumps({'rev': store.REV, 'subs': len(SUBSCRIBERS),
                                               'max': MAX_SUBS}).encode('utf-8'), 'application/json')
        if u == '/api/alarm':
            with ALARM_LOCK:
                a = {'on': ALARM['on'], 'stops': ALARM['stops'], 'gen': ALARM['gen'], 'title': ALARM['title'],
                     'body': ALARM['body'], 'kind': ALARM['kind'], 't0': int(ALARM['t0'] * 1000),
                     'max_sec': int((cfg().get('alarm') or {}).get('max_sec') or 0)}
            return self._send(200, json.dumps(a, ensure_ascii=False).encode('utf-8'), 'application/json')
        if self.path == '/api/state':
            return self._send(200, get_state().encode('utf-8'), 'application/json')
        self._send(404)

    # PUT: نوشتن وضعیت (فقط با هدر X-ZK و Host درست)
    def do_PUT(self):
        # custom header + Host check: other websites can't write to this service
        if not self._local() or self.path not in ('/api/state', '/api/tasks') or self.headers.get('X-ZK') != '1':
            return self._send(403)
        try:
            n = int(self.headers.get('Content-Length', 0))
        except ValueError:
            return self._send(400)
        if n <= 0 or n > 50_000_000:
            return self._send(413)
        try:
            obj = json.loads(self.rfile.read(n))
        except ValueError:
            return self._send(400)
        if not isinstance(obj, dict):
            return self._send(400)
        obj.pop('_rev', None)
        src = (self.headers.get('X-Client') or '')[:64]
        OWNED = ('tasks', 'rules', 'bars', 'goals', 'ui', 'flex', 'flexDone', 'flexVals', 'xp', 'counters', 'counts', 'dayPlan', 'lock', 'theme', 'clog')   # edited by calendar/goals/timer pages
        DICTS = ('ui', 'flexDone', 'flexVals', 'xp', 'counts', 'dayPlan', 'lock', 'theme')                          # the rest are lists
        # read-merge-write must be one atomic step, or two simultaneous PUTs
        # (timer + calendar) can silently undo each other's keys
        with lock:
            cur = dict(store.STATE) if isinstance(store.STATE, dict) else {}
            if self.path == '/api/tasks':
                # clogAdd: ثبت‌های متریک‌ها فقط «اضافه» می‌شن (clog هیچ‌وقت از کلاینت بازنویسی نمی‌شه)، برای تحلیل
                add = obj.pop('clogAdd', None)
                if add is not None:
                    if not isinstance(add, list) or len(add) > 200 or 'clog' in obj:
                        return self._send(400)
                    keep = ('t', 'g', 'm', 'mn', 'u', 'd', 'v', 'dv')
                    add = [{k: e[k] for k in keep if k in e} for e in add if isinstance(e, dict)]
                    old = cur.get('clog')
                    cur['clog'] = (old if isinstance(old, list) else []) + add
                if (not obj and add is None) or any(k not in OWNED or k == 'clog' for k in obj):
                    return self._send(400)
                for k, v in obj.items():
                    if not isinstance(v, dict if k in DICTS else list):
                        return self._send(400)
                cur.update(obj)
                obj = cur
            else:                                  # the timer page never overwrites them
                for k in OWNED:
                    if k in cur:
                        obj[k] = cur[k]
            rev = put_state(json.dumps(obj, ensure_ascii=False), obj, src)
        self._send(204, extra={'X-Rev': str(rev)})

    # POST: بکاپ فوری، تست هشدار، قطع آلارم
    def do_POST(self):
        u = urlparse(self.path)
        if not self._local() or self.headers.get('X-ZK') != '1':
            return self._send(403)
        if u.path == '/api/backup':
            try:
                do_backup()
            except Exception as e:
                return self._send(500, str(e).encode('utf-8'))
            return self._send(200, json.dumps(backup_status()).encode('utf-8'), 'application/json')
        if u.path == '/api/test':
            kind = (parse_qs(u.query).get('kind') or [''])[0]
            if kind not in ('task_start', 'task_end', 'break_end'):
                return self._send(400)
            notify(kind, 'تست هشدار', kind)
            return self._send(204)
        if u.path == '/api/bg':
            try:
                n = int(self.headers.get('Content-Length', 0))
            except ValueError:
                return self._send(400)
            if n <= 0 or n > BG_MAX:
                return self._send(413)
            data = self.rfile.read(n)
            ext = _img_ext(data)
            if not ext:
                return self._send(415)
            name = '%s.%s' % (hashlib.sha1(data).hexdigest(), ext)
            try:
                os.makedirs(BG_DIR, exist_ok=True)
                path = os.path.join(BG_DIR, name)
                if not os.path.exists(path):
                    with open(path + '.part', 'wb') as f:
                        f.write(data)
                    os.replace(path + '.part', path)
                else:
                    os.utime(path)
                bg_prune()
            except OSError as e:
                return self._send(500, str(e).encode('utf-8'))
            return self._send(200, json.dumps({'name': name}).encode('utf-8'), 'application/json')
        if u.path in ('/api/alarm/stop', '/api/alarm/ping'):
            try:
                gen = int(parse_qs(u.query).get('gen', [''])[0])
            except ValueError:
                gen = None          # بدون gen = دکمه‌ی صفحه: هر چه زنگ می‌زند قطع شود
            (alarm_stop if u.path.endswith('stop') else alarm_ping)(gen)
            return self._send(204)
        if u.path == '/api/alarm/ack':
            # صفحه می‌گوید «صدا را خودم پخش می‌کنم» (ok=1) یا «مرورگر اجازه نداد» (ok=0)؛ gen = آلارم، n = اعلانِ ساده
            q = parse_qs(u.query)
            try:
                gen = int((q.get('gen') or [''])[0])
            except ValueError:
                gen = None
            alarm_ack(gen, (q.get('n') or [''])[0], (q.get('ok') or ['1'])[0] == '1')
            return self._send(204)
        self._send(404)

    def do_DELETE(self):
        self._send(403)

    # نوشتنِ جورنال: مثل بقیه‌ی نوشتن‌ها فقط از Host محلی و با هدر X-ZK؛ کلید = تاریخِ همان روز
    # نوشتنِ ذهن‌خوان: کلِ وضعیت (اهداف + افکار) یک‌جا جایگزین می‌شود؛ مثل بقیه فقط از Host محلی و با هدر X-ZK
    # نوشتنِ معنویت: مثل بقیه‌ی نوشتن‌ها فقط از Host محلی و با هدر X-ZK
    # پخش یک فایل موسیقی با پشتیبانی از Range (برای seek و پخش جریانی)
    # صدای هشدار برای پخش در خودِ صفحه؛ فقط فایلِ صدای تنظیم‌شده‌ی همان نوع هشدار (نه مسیر دلخواه)
    def _sound(self, kind):
        path = sound_file(kind)
        if not path:
            return self._send(404)
        try:
            with open(path, 'rb') as f:
                data = f.read()
        except OSError:
            return self._send(404)
        ext = path.rsplit('.', 1)[-1].lower()
        return self._send(200, data, SOUND_TYPES.get(ext, 'application/octet-stream'),
                          {'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff'})

    def _stream(self, alarm=False):
        """Server-Sent Events: push the whole state on every write.

        Holds this request's thread until the client goes away, so the deadline
        and the queue bound are what keep that thread from accumulating.
        """
        import queue as _q
        sub = {'queue': _q.Queue(maxsize=8), 'seen': time.time(), 'ttl': 300.0, 'alarm': alarm}
        _reap_subscribers()
        if len(SUBSCRIBERS) >= MAX_SUBS:      # still full after reaping: refuse politely
            self._send(503, b'server busy')
            return
        SUBSCRIBERS.append(sub)
        try:
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Connection', 'keep-alive')
            self.send_header('X-Accel-Buffering', 'no')
            self.end_headers()
            # Tell the browser to retry quickly; it also proves the stream opened.
            self.wfile.write(b': connected\n\n')
            self.wfile.flush()
            # Immediate first frame so the client can diff against what it rendered.
            with lock:
                cur_rev, cur_state = store.REV, store.STATE
            self.wfile.write(('data: %s\n\n' % json.dumps(
                {'rev': cur_rev, 'state': cur_state}, ensure_ascii=False)).encode('utf-8'))
            self.wfile.flush()
            while time.time() - sub['seen'] < sub['ttl']:
                try:
                    payload = sub['queue'].get(timeout=15.0)
                except _q.Empty:
                    if self._drop_if_gone(sub):
                        break                      # client hung up while idle
                    self.wfile.write(b': ping\n\n')    # keep proxies from idling us out
                    self.wfile.flush()
                    # The ping is a successful write, so it must count as liveness.
                    # Without this, `seen` only advances on data frames and an idle
                    # dashboard (no writes for ttl) gets dropped from SUBSCRIBERS
                    # while its TCP connection stays open and silent — EventSource
                    # sees no error, so it never reconnects and live push is dead
                    # until the user refreshes.
                    sub['seen'] = time.time()
                    continue
                if self._drop_if_gone(sub):
                    break
                sub['seen'] = time.time()
                self.wfile.write(payload.encode('utf-8'))      # فریمِ آماده (data: یا event:)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass                                   # client navigated away; expected
        finally:
            if sub in SUBSCRIBERS:
                SUBSCRIBERS.remove(sub)

    def _drop_if_gone(self, sub):
        """A dead client's socket shows up as readable-with-zero-bytes (EOF).
        Without this the connection lingers until its TTL, so a browser that
        closed a tab keeps a thread (and a subscriber slot) pinned for minutes."""
        try:
            r, _, _ = select.select([self.connection], [], [], 0)
            if r:
                peek = self.connection.recv(1, socket.MSG_PEEK)
                if peek == b'':
                    return True                   # EOF: the peer is gone
        except Exception:
            return True                           # unreadable socket: treat as gone
        return False

    def log_message(self, *a):
        pass
