"""تست مرورگریِ زیرمتریکِ عادت‌های منعطف: تعریف در تقویم ← ثبتِ مقدار بعد از ✓ در صفحه‌ی اصلی ← نمودار در تحلیل."""
import datetime
import json
import unittest
import urllib.request

from test_ui_index import UITestCase


def dk(n=0):
    return (datetime.date.today() + datetime.timedelta(days=n)).isoformat()


class TestHabitSubs(UITestCase):
    def put(self, body):
        req = urllib.request.Request(self.url + '/api/tasks', method='PUT', headers={'X-ZK': '1'}, data=json.dumps(body).encode())
        urllib.request.urlopen(req, timeout=5)

    def seed(self, **extra):
        rule = {'id': 7, 'label': 'ورزش', 'type': 'habit', 'color': '#39a242', 'days': [1] * 7, 'from': dk(-10), 'until': None,
                'subs': [{'id': 'p', 'name': 'پلانک', 'unit': 'دقیقه'}, {'id': 'r', 'name': 'شنا', 'unit': 'متر'}]}
        rule.update(extra)
        self.put({'flex': [rule]})

    def open_cards(self):
        """کارت‌ها فقط وقتی سنجاق شده باشند توی «خلاصه‌ی امروز» می‌آیند؛ پس پاپ‌اپِ 🗂️ را باز می‌کنیم."""
        pg = self.open('/')
        pg.keyboard.press('c')
        pg.wait_for_selector('#zpop.show', timeout=3000)
        return pg

    def test_define_subs_in_calendar_form(self):
        pg = self.open('/calendar')
        pg.click('[data-d="%s"]' % dk())
        pg.wait_for_selector('#fL', timeout=3000)
        pg.fill('#fL', 'ورزش')
        self.assertFalse(pg.is_visible('#gSub'))                       # برای نوعِ پیش‌فرض (تسک) دیده نمی‌شود
        pg.select_option('#fK', 'fhabit')
        self.assertTrue(pg.is_visible('#gSub'))
        pg.click('#sbAdd')
        pg.fill('#sbList .sbrow:nth-child(1) .sbn', 'پلانک')
        pg.fill('#sbList .sbrow:nth-child(1) .sbu', 'دقیقه')
        pg.click('#sbAdd')
        pg.fill('#sbList .sbrow:nth-child(2) .sbn', 'شنا')
        pg.click('#sbAdd')                                              # ردیفِ خالی ذخیره نمی‌شود
        pg.click('[data-a="save"]')
        s = self.wait_state(lambda s: s.get('flex'))
        subs = s['flex'][0]['subs']
        self.assertEqual([(m['name'], m['unit']) for m in subs], [('پلانک', 'دقیقه'), ('شنا', '')])
        self.assertTrue(all(m['id'] for m in subs) and len({m['id'] for m in subs}) == 2)
        self.assertEqual(self.errors, [])

    def test_editing_rule_keeps_sub_ids_so_history_stays_linked(self):
        self.seed()
        self.put({'flexDone': {'7|' + dk(-3): 1}, 'flexVals': {'7|' + dk(-3): {'p': 2}}})
        pg = self.open('/calendar')
        pg.click('[data-d="%s"]' % dk())
        pg.click('[data-fe="7"]')
        pg.wait_for_selector('#sbList .sbrow', timeout=3000)
        self.assertEqual(pg.locator('#sbList .sbrow').count(), 2)
        pg.fill('#sbList .sbrow:nth-child(1) .sbn', 'پلانک سنگین')
        pg.click('#sbList .sbrow:nth-child(2) .sbx')                    # «شنا» حذف می‌شود
        pg.click('[data-a="save"]')
        s = self.wait_state(lambda s: len(s.get('flex') or []) == 2)    # نسخه‌ی قبلی بسته + نسخه‌ی تازه از امروز
        new = [f for f in s['flex'] if not f.get('until')][0]
        self.assertEqual(new['id'], 7)
        self.assertEqual([(m['id'], m['name']) for m in new['subs']], [('p', 'پلانک سنگین')])
        self.assertEqual(s['flexVals']['7|' + dk(-3)], {'p': 2})        # مقدارِ قبلی دست‌نخورده
        # در تحلیل: اسمِ جدید، و حذف‌شده‌ها (شنا) با داده‌ی قدیمی‌شان هنوز هستند اگر مقداری داشته باشند
        pg = self.open('/analysis')
        pg.wait_for_selector('#hsubs svg', timeout=3000)
        self.assertIn('پلانک سنگین', pg.inner_text('#hsubs'))
        self.assertEqual(self.errors, [])

    def test_tick_then_enter_values_on_index(self):
        self.seed()
        pg = self.open_cards()
        self.assertFalse(pg.is_visible('#zpop [data-hv]'))             # قبل از ✓ ورودی نیست
        pg.click('#zpop [data-fck="7"]')
        pg.wait_for_selector('#zpop [data-hf="7"] [data-hv="p"]', timeout=3000)
        self.assertEqual(pg.evaluate('document.activeElement.getAttribute("data-hv")'), 'p')   # مکان‌نما روی اولین ورودی
        pg.keyboard.type('2.5')
        pg.wait_for_timeout(2500)                                       # رندرِ دوره‌ای مقدارِ نیمه‌تایپ‌شده را پاک نمی‌کند
        self.assertEqual(pg.input_value('#zpop [data-hv="p"]'), '2.5')
        pg.keyboard.press('Enter')                                      # Enter ← ورودیِ بعدی
        self.assertEqual(pg.evaluate('document.activeElement.getAttribute("data-hv")'), 'r')
        pg.keyboard.type('40')
        pg.keyboard.press('Enter')
        s = self.wait_state(lambda s: (s.get('flexVals') or {}).get('7|' + dk()) == {'p': 2.5, 'r': 40})
        self.assertIn('7|' + dk(), s['flexDone'])
        # پاک‌کردنِ یک مقدار
        pg.fill('#zpop [data-hv="r"]', '')
        pg.press('#zpop [data-hv="r"]', 'Enter')
        self.wait_state(lambda s: s['flexVals'].get('7|' + dk()) == {'p': 2.5})
        # بعد از بارگذاریِ دوباره مقدارها برمی‌گردند
        pg = self.open_cards()
        pg.wait_for_selector('#zpop [data-hv="p"]', timeout=3000)
        self.assertEqual(pg.input_value('#zpop [data-hv="p"]'), '2.5')
        self.assertEqual(self.errors, [])

    def test_habit_without_subs_has_no_inputs(self):
        self.seed(subs=[])
        pg = self.open_cards()
        pg.click('#zpop [data-fck="7"]')
        pg.wait_for_selector('#zpop .fxh.ok', timeout=3000)
        self.assertEqual(pg.locator('#zpop [data-hv]').count(), 0)

    def test_untick_keeps_values(self):
        self.seed()
        self.put({'flexDone': {'7|' + dk(): 1}, 'flexVals': {'7|' + dk(): {'p': 3}}})
        pg = self.open_cards()
        pg.click('#zpop [data-fck="7"]')                           # برداشتنِ ✓
        self.wait_state(lambda s: '7|' + dk() not in (s.get('flexDone') or {}))
        self.assertEqual(self.state()['flexVals']['7|' + dk()], {'p': 3})

    def test_analysis_chart_shows_values(self):
        self.seed()
        vals = {'7|' + dk(-i): {'p': 1 + i * 0.5, 'r': 10 * (i + 1)} for i in (0, 2, 4, 6, 8)}
        self.put({'flexVals': vals, 'flexDone': {k: 1 for k in vals}})
        pg = self.open('/analysis')
        pg.wait_for_selector('#hsubs svg', timeout=3000)
        txt = pg.inner_text('#hsubs')
        self.assertIn('ورزش', txt)
        self.assertIn('پلانک', txt)
        self.assertIn('شنا', txt)
        self.assertEqual(pg.locator('#hsubs svg').count(), 2)
        self.assertEqual(pg.locator('#hsubs svg circle').count(), 10)
        pg.click('#hsubs [data-hr="90"]')
        self.assertTrue(pg.is_visible('#hsubs .seg button.on[data-hr="90"]'))
        self.assertEqual(self.errors, [])

    def test_analysis_hint_when_no_subs(self):
        pg = self.open('/analysis')
        self.assertIn('زیرمتریک', pg.inner_text('#hsubs'))
        self.assertEqual(pg.locator('#hsubs svg').count(), 0)

    def test_export_includes_values(self):
        self.seed()
        self.put({'flexDone': {'7|' + dk(): 1}, 'flexVals': {'7|' + dk(): {'p': 2.5, 'r': 40}}})
        pg = self.open('/')
        pg.click('#navBtn')
        pg.click('#exBtn')
        pg.wait_for_selector('#exOut', state='visible')
        out = pg.input_value('#exOut')
        self.assertIn('مقدارها: پلانک 2.5 دقیقه، شنا 40 متر', out)


if __name__ == '__main__':
    unittest.main()
