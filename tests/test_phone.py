"""کنترل از گوشی (zk/phone.py): جفت‌کردن با کد، توکن، و رفتارِ شروع/استراحت/پایان/عوضِ گروه روی سرورِ واقعی."""
import json, os, shutil, socket, subprocess, sys, tempfile, time, unittest, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


class PhoneTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='zk-ph-')
        self.p1, self.p2 = free_port(), free_port()
        env = {'PATH': '/nonexistent', 'ZK_DATA_DIR': os.path.join(self.tmp, 'data'), 'ZK_PORT': str(self.p1),
               'ZK_PHONE_PORT': str(self.p2), 'HOME': self.tmp}
        self.proc = subprocess.Popen([sys.executable, os.path.join(ROOT, 'server.py')], env=env,
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.pc, self.ph = 'http://127.0.0.1:%d' % self.p1, 'http://127.0.0.1:%d' % self.p2
        for _ in range(60):
            try:
                urllib.request.urlopen(self.pc + '/api/state', timeout=1)
                urllib.request.urlopen(self.ph + '/', timeout=1)
                break
            except OSError:
                time.sleep(0.1)
        else:
            self.fail('سرور بالا نیامد')

    def tearDown(self):
        self.proc.terminate()
        self.proc.wait(timeout=5)
        shutil.rmtree(self.tmp, ignore_errors=True)

    def req(self, base, path, body=None, headers=None, method=None):
        h = dict(headers or {})
        data = json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request(base + path, data=data, headers=h, method=method or ('POST' if data is not None else 'GET'))
        try:
            with urllib.request.urlopen(r, timeout=5) as x:
                return x.status, json.loads(x.read() or b'null')
        except urllib.error.HTTPError as e:
            raw = e.read()
            try:
                return e.code, json.loads(raw)
            except ValueError:
                return e.code, None

    def pair(self):
        pin = self.req(self.pc, '/api/phone/pin', {}, {'X-ZK': '1'})[1]['pin']
        c, j = self.req(self.ph, '/api/p/pair', {'pin': pin}, {'X-Phone': '1'})
        self.assertEqual(c, 200)
        self.tok = {'X-Phone': '1', 'X-Phone-Token': j['token']}
        return pin

    def state(self):
        return self.req(self.ph, '/api/p/state', headers=self.tok)[1]

    def act(self, a):
        return self.req(self.ph, '/api/p/act', {'a': a}, self.tok)

    def test_auth(self):
        self.assertEqual(self.req(self.ph, '/api/p/state')[0], 401)
        self.assertEqual(self.req(self.ph, '/api/p/act', {'a': 'w'}, {'X-Phone': '1'})[0], 401)
        self.assertEqual(self.req(self.ph, '/api/p/act', {'a': 'w'}, {'X-Phone-Token': 'x'})[0], 403)   # بدون X-Phone
        self.assertEqual(self.req(self.ph, '/api/state')[0], 404)        # بقیه‌ی برنامه از پورتِ گوشی دیده نمی‌شود
        self.assertEqual(self.req(self.ph, '/api/p/pair', {'pin': '000000'}, {'X-Phone': '1'})[0], 403)

    def test_pin_single_use_and_lockout(self):
        pin = self.pair()
        self.assertEqual(self.req(self.ph, '/api/p/pair', {'pin': pin}, {'X-Phone': '1'})[0], 403)   # یک‌بارمصرف
        pin = self.req(self.pc, '/api/phone/pin', {}, {'X-ZK': '1'})[1]['pin']
        bad = '%06d' % ((int(pin) + 1) % 10 ** 6)
        for _ in range(5):
            self.req(self.ph, '/api/p/pair', {'pin': bad}, {'X-Phone': '1'})
        self.assertEqual(self.req(self.ph, '/api/p/pair', {'pin': pin}, {'X-Phone': '1'})[0], 403)   # بعد از ۵ غلط باطل شد

    def test_pairing_endpoints_are_local_only(self):
        self.assertEqual(self.req(self.pc, '/api/phone/pin', {}, {'X-ZK': '1', 'Host': 'evil.com'})[0], 403)
        self.assertEqual(self.req(self.pc, '/api/phone', headers={'Host': 'evil.com'})[0], 403)

    def test_start_break_end_and_group(self):
        self.pair()
        s = self.state()
        self.assertIsNone(s['cur'])
        names = [g['n'] for g in s['groups']]
        self.assertTrue(len(names) >= 2)
        c, s = self.act('w')
        self.assertEqual((c, s['cur']['t'], s['cur']['g']), (200, 'w', names[0]))
        self.assertEqual(self.act('w')[1]['cur']['a'], s['cur']['a'])            # تکرار بی‌اثر
        # سرور اصلی همان وضعیت را می‌بیند
        self.assertEqual(self.req(self.pc, '/api/state')[1]['cur']['g'], names[0])
        time.sleep(1.2)
        c, s = self.req(self.ph, '/api/p/group', {'g': names[1]}, self.tok)
        self.assertEqual((s['cur']['g'], s['g']), (names[1], names[1]))          # بازه‌ی تازه با گروه تازه
        full = self.req(self.pc, '/api/state')[1]
        self.assertEqual([x['g'] for x in full['segs']], [names[0]])
        self.assertEqual(self.req(self.ph, '/api/p/group', {'g': 'نیست'}, self.tok)[0], 404)
        time.sleep(1.2)
        self.assertEqual(self.act('b')[1]['cur']['t'], 'b')
        time.sleep(1.2)
        self.assertEqual(self.act('w')[1]['cur']['t'], 'w')
        time.sleep(1.2)
        c, s = self.act('x')
        self.assertIsNone(s['cur'])
        full = self.req(self.pc, '/api/state')[1]
        self.assertEqual(len(full['sessions']), 1)
        self.assertEqual(full['pending'], full['sessions'][0]['id'])
        self.assertEqual([x['t'] for x in full['segs']], ['w', 'w', 'b', 'w'])
        self.assertIsNone(full['sid'])
        self.assertEqual(self.act('x')[0], 200)                                   # پایانِ دوباره بی‌اثر

    def test_break_when_idle_and_lock(self):
        self.pair()
        self.assertEqual(self.act('b')[0], 409)
        self.act('w')
        self.req(self.pc, '/api/tasks', {'lock': {'on': True}}, {'X-ZK': '1'}, 'PUT')
        c, j = self.act('x')
        self.assertEqual(c, 423)
        self.assertEqual(self.state()['cur']['t'], 'w')

    def test_journal(self):
        self.pair()
        j = self.req(self.ph, '/api/p/journal', headers=self.tok)[1]
        self.assertEqual(j['text'], '')
        day = j['today']
        c, r = self.req(self.ph, '/api/p/journal', {'day': day, 'text': 'سلام از گوشی', 'mood': 4}, self.tok)
        self.assertEqual((c, r['text'], r['mood']), (200, 'سلام از گوشی', 4))
        # همان رکورد از سرورِ اصلی (صفحه‌ی جورنالِ کامپیوتر) دیده می‌شود
        self.assertEqual(self.req(self.pc, '/api/journal/entries')[1][0]['text'], 'سلام از گوشی')
        self.assertEqual(self.req(self.ph, '/api/p/journal?day=' + day, headers=self.tok)[1]['mood'], 4)
        # ذخیره‌ی خالی روی روزِ پر، آن را پاک نمی‌کند
        self.assertEqual(self.req(self.ph, '/api/p/journal', {'day': day, 'text': ' '}, self.tok)[0], 400)
        self.assertEqual(self.req(self.ph, '/api/p/journal', {'day': 'x', 'text': 'a'}, self.tok)[0], 400)
        self.assertEqual(self.req(self.ph, '/api/p/journal')[0], 401)

    def test_alerts_feed_and_alarm_stop(self):
        self.pair()
        self.assertEqual(self.state()['feed'], [])
        self.assertIsNone(self.state()['alarm'])
        # یک تسکِ در حال شروع بساز تا موتورِ هشدار (tick) یک اعلان بدهد
        now = int(time.time() * 1000)
        task = {'id': 't1', 'label': 'تسک تست', 'start': now - 1000, 'end': now + 3600000, 'kind': 'task'}
        self.req(self.pc, '/api/tasks', {'tasks': [task]}, {'X-ZK': '1'}, 'PUT')
        for _ in range(40):
            f = self.state()['feed']
            if f:
                break
            time.sleep(0.25)
        self.assertTrue(f, 'هشدار به فید نرسید')
        self.assertEqual(f[-1]['title'], 'شروع تسک')
        self.assertEqual(self.req(self.ph, '/api/p/alarm/stop', {}, self.tok)[0], 200)

    def test_actions_wait_and_naming(self):
        self.pair()
        now = int(time.time() * 1000)
        task = {'id': 't1', 'label': 'تسک تست', 'start': now - 1000, 'end': now + 3600000, 'kind': 'task'}
        self.req(self.pc, '/api/tasks', {'tasks': [task]}, {'X-ZK': '1'}, 'PUT')
        for _ in range(40):
            f = self.state()['feed']
            if f:
                break
            time.sleep(0.25)
        it = f[-1]
        self.assertEqual([a['id'] for a in it['actions']], ['start', 'snooze10'])
        self.assertFalse(it['done'])
        # since: فقط موارد تازه‌تر
        c, j = self.req(self.ph, '/api/p/state?since=%d' % it['id'], headers=self.tok)
        self.assertEqual(j['feed'], [])
        # long-poll با fv قدیمی فوری جواب می‌دهد
        t0 = time.time()
        c, j = self.req(self.ph, '/api/p/wait?since=0&ag=&fv=-1&timeout=5', headers=self.tok)
        self.assertEqual(c, 200)
        self.assertLess(time.time() - t0, 3)
        self.assertEqual(j['feed'][-1]['id'], it['id'])
        # بدون تغییر، تا timeout صبر می‌کند
        t0 = time.time()
        self.req(self.ph, '/api/p/wait?since=%d&fv=%d&timeout=1' % (it['id'], j['fv']), headers=self.tok)
        self.assertGreater(time.time() - t0, 0.8)
        # دکمه‌ی «شروع»
        c, j = self.req(self.ph, '/api/p/do', {'item': it['id'], 'action': 'start'}, self.tok)
        self.assertEqual(c, 200)
        self.assertEqual(j['cur']['t'], 'w')
        self.assertTrue(j['feed'][-1]['done'])
        self.assertEqual(self.req(self.ph, '/api/p/do', {'item': it['id'], 'action': 'start'}, self.tok)[0], 200)   # تکرار بی‌اثر
        self.assertEqual(self.req(self.ph, '/api/p/do', {'item': 99, 'action': 'start'}, self.tok)[0], 404)
        self.assertEqual(self.req(self.ph, '/api/p/do', {'item': it['id'], 'action': 'x'}, self.tok)[0], 200)       # done ← بی‌اثر
        # پایان ← جلسه‌ی در انتظار؛ نام‌گذاری
        time.sleep(1.2)
        self.act('x')
        p = self.state()['pending']
        self.assertTrue(p and 'tags' in p)
        c, j = self.req(self.ph, '/api/p/name', {'id': p['id'], 'sub': 'فصل ۲', 'note': 'ok'}, self.tok)
        self.assertEqual(c, 200)
        self.assertIsNone(j['pending'])
        now = int(time.time() * 1000)
        d = self.req(self.ph, '/api/p/day?from=%d&to=%d' % (now - 86400000, now + 86400000), headers=self.tok)[1]
        self.assertEqual(d['sessions'][-1]['sub'], 'فصل ۲')
        self.assertIn('freq', self.state())

    def test_day_endpoint_and_theme(self):
        self.pair()
        s = self.state()
        self.assertIn('dir', s['groups'][0])
        self.assertEqual(s['theme'], {'id': 'forest'})
        self.act('w')
        time.sleep(1.2)
        self.act('x')
        now = int(time.time() * 1000)
        c, j = self.req(self.ph, '/api/p/day?from=%d&to=%d' % (now - 86400000, now + 86400000), headers=self.tok)
        self.assertEqual(c, 200)
        self.assertEqual([x['t'] for x in j['segs']], ['w'])
        self.assertEqual(self.req(self.ph, '/api/p/day?from=%d&to=%d' % (now, now - 5), headers=self.tok)[0], 400)
        self.assertEqual(self.req(self.ph, '/api/p/day?from=0&to=%d' % (now), headers=self.tok)[0], 400)   # بازه‌ی خیلی بلند
        self.assertEqual(self.req(self.ph, '/api/p/day?from=1&to=2')[0], 401)
        # تمِ ساخته‌شده با پالتِ معتبر برمی‌گردد؛ پالتِ خراب نه
        v = {k: '#112233' for k in ('bg', 'panel', 'ink', 'muted', 'border', 'track', 'study', 'brk', 'prj', 'sec')}
        put = lambda th: self.req(self.pc, '/api/tasks', {'theme': th}, {'X-ZK': '1'}, 'PUT')
        put({'id': 'c1', 'custom': [{'id': 'c1', 'v': v}]})
        self.assertEqual(self.state()['theme'], {'id': 'c1', 'v': v})
        put({'id': 'c1', 'custom': [{'id': 'c1', 'v': dict(v, bg='red')}]})
        self.assertEqual(self.state()['theme'], {'id': 'c1'})

    def test_theme_table_matches_theme_js(self):
        """web/js/remote-themes.js باید همان پالت‌های PRESETS در theme.js باشد (وگرنه رنگ گوشی با کامپیوتر فرق می‌کند)."""
        import re
        src = open(os.path.join(ROOT, 'web/js/theme.js'), encoding='utf-8').read()
        want = {m.group(1): re.findall(r'"(#[0-9a-fA-F]{6})"', m.group(2))
                for m in re.finditer(r'mk\("(\w+)",\s*"[^"]*",\s*pal\(\[([^\]]*)\]\)', src)}
        have = json.loads(open(os.path.join(ROOT, 'web/js/remote-themes.js'), encoding='utf-8').read().split('window.ZK_THEMES =', 1)[1].rstrip().rstrip(';'))
        self.assertEqual(have, want)

    def test_forget_revokes_token(self):
        self.pair()
        self.req(self.pc, '/api/phone/forget', {}, {'X-ZK': '1'})
        self.assertEqual(self.req(self.ph, '/api/p/state', headers=self.tok)[0], 401)


if __name__ == '__main__':
    unittest.main()
