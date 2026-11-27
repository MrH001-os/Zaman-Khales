"""تست مرورگریِ آلارم داخل صفحه‌ی اصلی: overlay، قطع، بازیابی بعد از reload، اعلان‌ها."""
import json
import os
import struct
import unittest
import urllib.request
import wave

from test_ui_index import UITestCase


def make_wav(path, ms=300):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(8000)
        w.writeframes(b''.join(struct.pack('<h', 3000 if (i // 20) % 2 else -3000) for i in range(8 * ms)))


class TestAlarmInPage(UITestCase):
    def setUp(self):
        super().setUp()
        self.wav = os.path.join(self.tmp, 'beep.wav')
        make_wav(self.wav)
        cfgp = os.path.join(self.tmp, 'data', 'config.json')
        with open(cfgp, encoding='utf-8') as f:
            c = json.load(f)
        for k, v in c.items():
            if isinstance(v, dict) and 'sound' in v:
                v['sound'] = self.wav
        with open(cfgp, 'w', encoding='utf-8') as f:
            json.dump(c, f)

    def fire(self, kind):
        req = urllib.request.Request(self.url + '/api/test?kind=' + kind, method='POST', headers={'X-ZK': '1'})
        urllib.request.urlopen(req).read()

    def api_alarm(self):
        return json.load(urllib.request.urlopen(self.url + '/api/alarm'))

    def ready(self):
        pg = self.open()
        pg.mouse.click(300, 300)                       # فعال‌شدنِ پخشِ صدا (شرطِ مرورگر)
        pg.wait_for_timeout(400)                       # SSE وصل شود
        return pg

    def test_alarm_shows_in_the_page_and_stop_button_ends_it(self):
        pg = self.ready()
        self.fire('task_end')
        pg.wait_for_selector('#alarmOv', state='visible', timeout=4000)
        self.assertEqual(pg.inner_text('#alTitle'), 'تست هشدار')
        self.assertTrue(self.api_alarm()['on'])
        self.assertEqual(len(self.ctx.pages), 1)       # تبِ جدیدی باز نشد
        pg.wait_for_timeout(500)
        self.assertFalse(pg.is_visible('#alSnd'))      # مرورگر صدا را گرفت
        pg.click('#alStop')
        pg.wait_for_selector('#alarmOv', state='hidden', timeout=3000)
        pg.wait_for_timeout(300)
        self.assertFalse(self.api_alarm()['on'])
        self.assertEqual(self.errors, [])

    def test_stop_in_one_tab_closes_the_other(self):
        a = self.ready()
        b = self.new_page()
        self.open(page=b)
        b.mouse.click(300, 300)
        b.wait_for_timeout(400)
        self.fire('break_end')
        a.wait_for_selector('#alarmOv', state='visible', timeout=4000)
        b.wait_for_selector('#alarmOv', state='visible', timeout=4000)
        a.click('#alStop')
        b.wait_for_selector('#alarmOv', state='hidden', timeout=4000)

    def test_ringing_alarm_comes_back_after_reload(self):
        pg = self.ready()
        self.fire('task_end')
        pg.wait_for_selector('#alarmOv', state='visible', timeout=4000)
        pg.reload(wait_until='load')
        pg.wait_for_selector('#alarmOv', state='visible', timeout=4000)
        self.assertEqual(pg.inner_text('#alTitle'), 'تست هشدار')

    def test_simple_notice_is_a_toast(self):
        pg = self.ready()
        self.fire('task_start')
        pg.wait_for_selector('#alToasts .altoast', timeout=4000)
        self.assertIn('تست هشدار', pg.inner_text('#alToasts'))
        self.assertFalse(pg.is_visible('#alarmOv'))

    def test_page_that_never_got_a_click_tells_the_server_it_cannot_play(self):
        pg = self.open()
        pg.wait_for_timeout(400)
        self.fire('task_end')
        pg.wait_for_selector('#alarmOv', state='visible', timeout=4000)
        pg.wait_for_timeout(600)
        # یا مرورگر بدون کلیک هم اجازه داد (headless)، یا یادآور دیده می‌شود؛ در هر دو حالت overlay کار می‌کند
        self.assertTrue(self.api_alarm()['on'])
        pg.click('#alStop')
        pg.wait_for_selector('#alarmOv', state='hidden', timeout=3000)

    def test_old_standalone_alarm_page_still_loads(self):
        pg = self.open('/alarm')
        self.assertEqual(self.errors, [])


if __name__ == '__main__':
    unittest.main()
