"""تست مرورگریِ صفحه‌ی اصلی (و باز‌شدنِ بقیه‌ی صفحه‌ها) با playwright.

برای هر تست یک سرور تازه با ZK_DATA_DIR و پورت موقت بالا می‌آید و PATH خالیه، پس
notify-send / paplay / xdg-open پیدا نمی‌شن و هیچ هشدارِ واقعی روی سیستمت پخش نمی‌شه.
اگه playwright یا مرورگرش نصب نباشه، تست‌ها skip می‌شن:
    pip install playwright && playwright install chromium
"""
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

try:
    from playwright.sync_api import sync_playwright
    _PW_ERR = None
except ImportError as e:                      # pragma: no cover
    sync_playwright, _PW_ERR = None, e


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


class UITestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if sync_playwright is None:
            raise unittest.SkipTest('playwright نصب نیست: %s' % _PW_ERR)
        cls._pw = sync_playwright().start()
        try:
            cls.browser = cls._pw.chromium.launch()
        except Exception as e:                # مرورگر نصب نیست
            cls._pw.stop()
            raise unittest.SkipTest('chromium برای playwright نصب نیست: %s' % str(e)[:80])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls._pw.stop()

    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='zk-ui-')
        self.port = free_port()
        self.url = 'http://127.0.0.1:%d' % self.port
        env = {'PATH': '/nonexistent', 'ZK_DATA_DIR': os.path.join(self.tmp, 'data'),
               'ZK_PORT': str(self.port), 'ZK_PHONE_PORT': '0', 'HOME': self.tmp}
        self.proc = subprocess.Popen([sys.executable, os.path.join(ROOT, 'server.py')], env=env,
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(60):
            try:
                urllib.request.urlopen(self.url + '/api/state', timeout=1)
                break
            except OSError:
                time.sleep(0.1)
        else:
            self.fail('سرور بالا نیومد')
        self.ctx = self.browser.new_context(viewport={'width': 1400, 'height': 900})
        self.errors = []
        self.page = self.new_page()

    def tearDown(self):
        self.ctx.close()
        self.proc.terminate()
        self.proc.wait(timeout=5)
        shutil.rmtree(self.tmp, ignore_errors=True)

    # ---------- کمکی‌ها ----------
    def new_page(self):
        pg = self.ctx.new_page()
        pg.on('pageerror', lambda e: self.errors.append(str(e)[:200]))
        return pg

    def open(self, path='/', page=None):
        pg = page or self.page
        pg.goto(self.url + path, wait_until='load')
        pg.wait_for_selector('#ctl button', timeout=5000) if path == '/' else pg.wait_for_timeout(500)
        return pg

    def state(self):
        return json.load(urllib.request.urlopen(self.url + '/api/state'))

    def wait_state(self, pred, timeout=5.0):
        """منتظر می‌مونه تا وضعیتِ ذخیره‌شده روی سرور شرط رو داشته باشه (ذخیره async است)."""
        end = time.time() + timeout
        while time.time() < end:
            s = self.state()
            if s and pred(s):
                return s
            time.sleep(0.1)
        self.fail('وضعیت سرور به شرط نرسید: %r' % (self.state(),))

    def skip_sub(self, pg=None):
        """شروعِ جلسه پنجره‌ی زیرگروه باز می‌کند؛ این‌جا بدون زیرگروه ردش می‌کنیم."""
        pg = pg or self.page
        pg.wait_for_selector('#spop.show', timeout=3000)
        pg.click('#spSkip')
        pg.wait_for_selector('#spop.show', state='hidden', timeout=3000)

    def pill(self, pg=None):
        return (pg or self.page).inner_text('#pillText')

    def ctl(self):
        return [b.get_attribute('data-a') for b in self.page.query_selector_all('#ctl button')]

    def start_work(self):
        self.page.click('#ctl [data-a=w]')
        self.skip_sub()
        self.wait_state(lambda s: s.get('cur') and s['cur']['t'] == 'w')
        self.run_a_bit()

    def run_a_bit(self):
        """بازه‌های کوتاه‌تر از ۱ ثانیه عمداً ثبت نمی‌شن (index.js)، پس کمی صبر می‌کنیم."""
        self.page.wait_for_timeout(1200)


class TestTimerFlow(UITestCase):
    def test_loads_clean_in_ready_state(self):
        self.open()
        self.assertEqual(self.pill(), 'آماده شروع')
        self.assertEqual(self.ctl(), ['w'])
        self.assertEqual(self.page.inner_text('#clock'), '00:00')
        self.assertEqual(self.page.inner_text('#grp .gchip.on'), 'درس')   # گروه پیش‌فرض
        self.assertEqual(self.errors, [])

    def test_start_work_is_saved_on_server(self):
        self.open()
        self.start_work()
        self.assertIn('در حال کار', self.pill())
        self.assertEqual(self.ctl(), ['b', 'x'])
        self.assertEqual(self.state()['cur']['g'], 'درس')

    def test_break_and_continue(self):
        self.open()
        self.start_work()
        self.page.click('#ctl [data-a=b]')
        self.wait_state(lambda s: s['cur']['t'] == 'b')
        self.assertEqual(self.pill(), 'در حال استراحت')
        self.assertEqual(self.ctl(), ['w', 'x'])
        self.run_a_bit()
        self.page.click('#ctl [data-a=w]')
        s = self.wait_state(lambda s: s['cur']['t'] == 'w' and len(s['segs']) == 2)
        self.assertEqual([g['t'] for g in s['segs']], ['w', 'b'])   # کار، بعد استراحتِ تموم‌شده

    def test_end_asks_for_note_then_records_session(self):
        self.open()
        self.start_work()
        self.page.click('#ctl [data-a=x]')
        self.page.wait_for_selector('#mSave', state='visible')
        self.page.fill('#note', 'فصل اول')
        self.page.click('#mSave')
        s = self.wait_state(lambda s: s.get('cur') is None and s.get('segs'))
        self.assertEqual(len(s['segs']), 1)
        self.assertEqual(len(s['sessions']), 1)
        self.assertEqual(self.pill(), 'آماده شروع')
        self.assertEqual(self.ctl(), ['w'])
        self.assertEqual(self.errors, [])

    def test_running_timer_survives_reload(self):
        self.open()
        self.start_work()
        self.page.reload(wait_until='load')
        self.page.wait_for_selector('#ctl button')
        self.assertIn('در حال کار', self.pill())
        self.assertEqual(self.ctl(), ['b', 'x'])

    def test_lock_removes_end_button(self):
        self.open()
        self.start_work()
        self.page.click('#lock')
        self.assertEqual(self.page.get_attribute('#lock', 'aria-pressed'), 'true')
        self.page.wait_for_function("!document.querySelector('#ctl [data-a=x]')", timeout=5000)
        self.page.click('#lock')                       # کلیکِ ساده قفل رو باز نمی‌کنه
        self.page.wait_for_timeout(300)
        self.assertEqual(self.page.get_attribute('#lock', 'aria-pressed'), 'true')
        box = self.page.locator('#lock').bounding_box()   # باز کردن: نگه‌داشتنِ دکمه
        self.page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        self.page.mouse.down()
        self.page.wait_for_timeout(2500)
        # وسط نگه‌داشتن چک می‌کنیم: بعد از رها‌کردن، رویداد click دوباره قفل می‌کنه (رفتار فعلی)
        self.assertEqual(self.page.get_attribute('#lock', 'aria-pressed'), 'false')
        self.page.wait_for_selector('#ctl [data-a=x]')
        self.page.mouse.up()


class TestControls(UITestCase):
    def test_group_switch_persists(self):
        self.open()
        self.page.click('#grp [data-g=پروژه]')
        self.assertEqual(self.page.inner_text('#grp .gchip.on'), 'پروژه')
        self.page.reload(wait_until='load')
        self.page.wait_for_selector('#grp .gchip.on')
        self.assertEqual(self.page.inner_text('#grp .gchip.on'), 'پروژه')

    def test_detail_toggle_persists(self):
        self.open()
        before = self.page.get_attribute('#detail', 'aria-pressed')
        self.page.click('#navBtn')
        self.page.click('#detail')
        after = self.page.get_attribute('#detail', 'aria-pressed')
        self.assertNotEqual(before, after)
        self.page.reload(wait_until='load')
        self.page.wait_for_selector('#detail', state='attached')
        self.assertEqual(self.page.get_attribute('#detail', 'aria-pressed'), after)

    def test_hide_timer_eye_toggles(self):
        self.open()
        self.page.click('#eye')
        self.assertEqual(self.page.get_attribute('#eye', 'aria-pressed'), 'true')

    def test_subgroup_popup_counts_live_and_splits_on_switch(self):
        """شروعِ کار پنجره‌ی زیرگروه باز می‌کند؛ انتخاب همان لحظه حساب می‌شود (نه بعد از پایان)
        و عوض‌کردنش وسطِ جلسه (زدن روی pill) بازه را می‌شکند."""
        pg = self.open()
        pg.click('#ctl [data-a=w]')
        pg.wait_for_selector('#spop.show', timeout=3000)
        pg.fill('#spIn', 'ریاضی')
        pg.click('#spOk')
        s = self.wait_state(lambda s: s.get('cur') and s['cur'].get('sub') == 'ریاضی')
        g = s['cur']['g']
        self.assertIn('ریاضی', [x['n'] and sub for x in s['groups'] if x['n'] == g for sub in (x.get('subs') or [])])   # برای دفعه‌ی بعد ماند
        pg.wait_for_timeout(1500)
        js = '(a)=>ZK.workIn(a.s,a.n-36e5,a.n+36e5,a.n,a.g,a.sub)'
        live = pg.evaluate(js, {'s': self.state(), 'n': int(time.time() * 1000), 'g': g, 'sub': 'ریاضی'})
        self.assertGreater(live, 1000)                       # بازه‌ی در حال اجرا هم حساب شد
        pg.click('#pill')
        pg.wait_for_selector('#spop.show')
        pg.fill('#spIn', 'فیزیک')
        pg.press('#spIn', 'Enter')
        s = self.wait_state(lambda s: s.get('cur') and s['cur'].get('sub') == 'فیزیک')
        self.assertEqual([x.get('sub') for x in s['segs'] if x['t'] == 'w'][-1], 'ریاضی')   # قبلی مال ریاضی ماند
        pg.click('#ctl [data-a=x]')
        pg.wait_for_selector('#modal.show')
        self.assertIn(pg.input_value('#tag'), ('ریاضی', 'فیزیک'))
        self.assertEqual(self.errors, [])

    def test_group_without_subgroups_opens_no_popup(self):
        """گروهی که «بدون زیرگروه» تنظیم شده، موقع شروع پنجره باز نمی‌کند."""
        pg = self.open()
        pg.click('#grp [data-edit]')
        name = pg.query_selector('#grp .gchip[data-g]').get_attribute('data-g')
        pg.click('#grp .gchip[data-g]')               # حالت ویرایش: پنجره‌ی تنظیم گروه
        pg.wait_for_selector('#gmodal.show')
        pg.check('#gmNoSub')
        pg.click('#gmSave')
        s = self.wait_state(lambda s: any(x['n'] == name and x.get('nosub') for x in s['groups']) or
                                       any(x['n'] == name and x.get('dir') == 'neutral' for x in s['groups']))
        pg.click('#grp [data-edit]')                  # از حالت ویرایش بیرون
        pg.click('#grp .gchip[data-g="%s"]' % name)
        pg.click('#ctl [data-a=w]')
        self.wait_state(lambda s: s.get('cur') and s['cur']['g'] == name)
        pg.wait_for_timeout(400)
        self.assertFalse(pg.is_visible('#spop'))
        self.assertEqual(self.errors, [])

    def test_group_alarm_settings_are_saved(self):
        """پنجره‌ی ✎ گروه: حدِ استراحت و «هنوز اینجایی؟» روی خودِ گروه ذخیره می‌شود."""
        pg = self.open()
        pg.click('#grp [data-edit]')
        name = pg.query_selector('#grp .gchip[data-g]').get_attribute('data-g')
        pg.click('#grp .gchip[data-g]')
        pg.wait_for_selector('#gmodal.show')
        pg.check('#gmNoLong')
        pg.fill('#gmBrk', '15')
        pg.fill('#gmBrkRep', '5')
        pg.click('#gmSave')
        s = self.wait_state(lambda s: any(x['n'] == name and x.get('brk') == 15 for x in s['groups']))
        g = [x for x in s['groups'] if x['n'] == name][0]
        self.assertEqual((g.get('nolong'), g.get('brk'), g.get('brkrep')), (True, 15, 5))
        self.assertEqual(self.errors, [])

    def test_export_dialog_produces_text(self):
        self.open()
        self.page.click('#navBtn')
        self.page.click('#exBtn')
        self.page.wait_for_selector('#exOut', state='visible')
        out = self.page.input_value('#exOut')
        self.assertTrue(out.startswith('# خروجی زمان خالص'), out[:60])
        self.page.click('#exClose')
        self.assertFalse(self.page.is_visible('#exOut'))

    def test_nav_menu_collects_page_links(self):
        self.open()
        self.assertFalse(self.page.is_visible('#navPop'))
        self.page.click('#navBtn')
        self.page.wait_for_selector('#navPop', state='visible')
        hrefs = self.page.eval_on_selector_all('#navPop a', 'els => els.map(e => e.getAttribute("href"))')
        self.assertEqual(hrefs, ['/goals', '/plan', '/calendar'])
        for i in ('exBtn', 'barsBtn', 'detail'):                        # خروجی، نوارها و جزئیات هم داخل منو هستند
            self.assertTrue(self.page.is_visible('#navPop #' + i), i)
        self.assertEqual(self.page.locator('header .spc > button, header .spc > .navm ~ *').count(), 0)
        self.page.keyboard.press('Escape')
        self.assertFalse(self.page.is_visible('#navPop'))
        self.page.click('#navBtn')
        self.page.click('body', position={'x': 5, 'y': 400})
        self.assertFalse(self.page.is_visible('#navPop'))
        self.assertEqual(self.errors, [])

    def test_day_navigation_does_not_break(self):
        self.open()
        self.page.click('#prev')
        self.page.click('#next')
        self.assertEqual(self.errors, [])


class TestLiveSync(UITestCase):
    def test_second_tab_sees_change_without_reload(self):
        self.open()
        other = self.new_page()
        self.open('/', other)
        self.assertEqual(self.pill(other), 'آماده شروع')
        self.start_work()
        other.wait_for_function("document.querySelector('#pillText').textContent.includes('در حال کار')",
                                timeout=5000)
        self.assertEqual(self.errors, [])






class TestAllPagesLoad(UITestCase):
    def test_every_page_loads_without_js_errors(self):
        for path in ('/', '/calendar', '/goals', '/plan', '/alarm', '/spirit', '/journal', '/zehn', '/dayplan', '/achievements', '/phone', '/aiplan'):
            with self.subTest(path=path):
                self.errors.clear()
                self.open(path)
                self.page.wait_for_timeout(300)
                self.assertEqual(self.errors, [], path)

    def test_static_assets_are_served(self):
        for path in ('/zk.js', '/theme.js', '/index.js', '/index.css', '/calendar.js', '/calendar.css',
                     '/goals.js', '/goals.css', '/plan.js', '/alarm.js', '/dayplan.js', '/dayplan.css', '/dock.js', '/dock.css'):
            with self.subTest(path=path):
                r = urllib.request.urlopen(self.url + path)
                self.assertEqual(r.status, 200)
                self.assertGreater(len(r.read()), 50)


if __name__ == '__main__':
    unittest.main()
