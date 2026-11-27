"""تست مرورگریِ صفحه‌ی گوشی: کار آفلاین (تایمر/جورنال) و ادغام موقعِ وصل‌شدن دوباره."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.request

from test_ui_index import ROOT, free_port, sync_playwright, _PW_ERR


class TestPhoneOffline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if sync_playwright is None:
            raise unittest.SkipTest('playwright نصب نیست: %s' % _PW_ERR)
        cls._pw = sync_playwright().start()
        try:
            cls.browser = cls._pw.chromium.launch()
        except Exception as e:
            cls._pw.stop()
            raise unittest.SkipTest('chromium نصب نیست: %s' % str(e)[:80])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls._pw.stop()

    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='zk-ph-')
        self.port, self.pp = free_port(), free_port()
        env = {'PATH': '/nonexistent', 'ZK_DATA_DIR': os.path.join(self.tmp, 'data'), 'ZK_PORT': str(self.port),
               'ZK_PHONE_PORT': str(self.pp), 'HOME': self.tmp}
        self.proc = subprocess.Popen([sys.executable, os.path.join(ROOT, 'server.py')], env=env,
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.ph = 'http://127.0.0.1:%d' % self.pp
        for _ in range(80):
            try:
                urllib.request.urlopen(self.ph + '/', timeout=1)
                break
            except OSError:
                time.sleep(0.1)
        ri = urllib.request.Request('http://127.0.0.1:%d/api/phone/pin' % self.port, b'{}', {'X-ZK': '1', 'Content-Type': 'application/json'})
        info = json.load(urllib.request.urlopen(ri))
        r = urllib.request.Request(self.ph + '/api/p/pair', json.dumps({'pin': info['pin']}).encode(),
                                   {'X-Phone': '1', 'Content-Type': 'application/json'})
        self.tok = json.load(urllib.request.urlopen(r))['token']
        self.ctx = self.browser.new_context(viewport={'width': 400, 'height': 800})
        self.ctx.add_init_script('localStorage.setItem("zk_phone_token", %s)' % json.dumps(self.tok))
        self.errors = []
        self.pg = self.ctx.new_page()
        self.pg.on('pageerror', lambda e: self.errors.append(str(e)[:200]))

    def tearDown(self):
        self.ctx.close()
        self.proc.terminate()
        self.proc.wait(timeout=5)
        shutil.rmtree(self.tmp, ignore_errors=True)

    def state(self):
        r = urllib.request.Request(self.ph + '/api/p/state', headers={'X-Phone-Token': self.tok})
        return json.load(urllib.request.urlopen(r))

    def test_offline_timer_and_journal_sync_back(self):
        pg = self.pg
        pg.goto(self.ph + '/')
        pg.wait_for_function('window.ZKR && ZKR.off && ZKR.off.L', timeout=8000)   # کپیِ کامل گرفته شد
        self.ctx.set_offline(True)
        pg.wait_for_selector('#net:not([hidden])', timeout=8000)
        self.assertIn('آفلاین', pg.inner_text('#net'))
        pg.evaluate('ZKR.off.act("study", Date.now())')                              # موتورِ محلی
        pg.evaluate('ZKR.off.jrSet(ZKR.key(Date.now()), "یادداشتِ آفلاین", 3)')
        pg.evaluate('ZKR.off.persist()')
        self.assertTrue(pg.evaluate('ZKR.off.dirty()'))
        self.ctx.set_offline(False)
        pg.wait_for_function('!ZKR.off.dirty()', timeout=12000)                      # سینک شد
        self.assertEqual([], self.errors)
        s = self.state()
        self.assertTrue(s.get('cur') or s.get('feed') is not None)


if __name__ == '__main__':
    unittest.main()
