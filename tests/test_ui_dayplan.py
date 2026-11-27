"""تست مرورگریِ برنامه‌ریزیِ روزهای آینده: پاپ‌اپِ «برنامه‌ی روز» ← کارتِ خلاصه‌ی روز ← صفحه‌ی چیدمان."""
import datetime
import json
import unittest
import urllib.request

from test_ui_index import UITestCase


def dk(n):
    return (datetime.date.today() + datetime.timedelta(days=n)).isoformat()


class TestFutureDayPlan(UITestCase):
    def setUp(self):
        super().setUp()
        goal = {'id': 1, 'name': 'امتحان', 'group': 'درس', 'color': '#39a242', 'start': dk(-2), 'deadline': dk(10),
                'metrics': [{'id': 't', 'type': 'time', 'name': 'مطالعه', 'target': 20},
                            {'id': 'p', 'type': 'count', 'name': 'تست', 'unit': 'تست', 'target': 100}]}
        req = urllib.request.Request(self.url + '/api/tasks', method='PUT', headers={'X-ZK': '1'},
                                     data=json.dumps({'goals': [goal]}).encode())
        urllib.request.urlopen(req, timeout=5)

    def plan(self):
        return (self.state().get('dayPlan') or {})

    def fill(self, pg, key, val):
        pg.fill('.mr[data-k="%s"] input[data-in]' % key, val)

    def test_plan_a_future_day_and_it_lowers_later_quotas(self):
        pg = self.open('/dayplan?day=' + dk(1))
        self.assertEqual(pg.inner_text('#ttl'), 'برنامه‌ی روز')
        self.assertTrue(pg.is_visible('#strip .dd.on'))
        self.assertEqual(pg.get_attribute('#strip .dd.on', 'data-d'), dk(1))
        # سهمیه‌ی پیشنهادیِ فردا: ۱۰۰ تست روی ۱۰ روز (فردا تا ددلاین) = ۱۰
        self.assertEqual(pg.input_value('.mr[data-k="1|p"] input[data-in]'), '10')
        self.fill(pg, '1|p', '30')
        self.fill(pg, '1|t', '3')
        pg.click('.mr[data-k="1|t"] [data-slot="pm"]')
        # پس‌فردا: تعهدِ فردا از باقی‌مانده کم شده (۷۰÷۹ ← ۸)
        pg.click('#strip [data-d="%s"]' % dk(2))
        self.assertEqual(pg.input_value('.mr[data-k="1|p"] input[data-in]'), '8')
        pg.click('#save')
        s = self.wait_state(lambda s: s.get('dayPlan'))
        self.assertEqual(set(s['dayPlan']), {dk(1), dk(2)})                  # روزِ باز همیشه ثبت می‌شود؛ امروز نه
        e = s['dayPlan'][dk(1)]['1']
        self.assertEqual((e['p']['v'], e['t']['v'], e['t']['slot']), (30, 3, 'pm'))
        self.assertNotIn(dk(0), s['dayPlan'])
        self.assertEqual(self.errors, [])

    def test_edits_on_two_days_are_saved_together(self):
        pg = self.open('/dayplan?day=' + dk(1))
        self.fill(pg, '1|p', '25')
        pg.click('#strip [data-d="%s"]' % dk(2))
        self.fill(pg, '1|p', '15')
        pg.click('#strip [data-d="%s"]' % dk(1))
        self.assertEqual(pg.input_value('.mr[data-k="1|p"] input[data-in]'), '25')   # پیش‌نویسِ روز نگه داشته می‌شود
        pg.click('#save')
        s = self.wait_state(lambda s: s.get('dayPlan'))
        self.assertEqual((s['dayPlan'][dk(1)]['1']['p']['v'], s['dayPlan'][dk(2)]['1']['p']['v']), (25, 15))

    def test_past_days_are_not_selectable_and_range_ends_at_deadline(self):
        pg = self.open('/dayplan?day=' + dk(-3))                              # گذشته ← امروز
        self.assertEqual(pg.get_attribute('#strip .dd.on', 'data-d'), dk(0))
        self.assertTrue(pg.is_disabled('#dPrev'))
        pg = self.open('/dayplan?day=' + dk(99))                              # بعد از ددلاین ← آخرین روز
        self.assertEqual(pg.get_attribute('#strip .dd.on', 'data-d'), dk(10))
        self.assertTrue(pg.is_disabled('#dNext'))

    def test_summary_box_shows_the_commitment_of_the_selected_future_day(self):
        pg = self.open('/dayplan?day=' + dk(1))
        self.fill(pg, '1|p', '30')
        pg.click('#save')
        self.wait_state(lambda s: s.get('dayPlan'))
        pg = self.open('/')
        self.assertNotIn('تعهد', pg.inner_text('#todaySum'))                  # امروز: چیزی نبسته‌ام
        pg.click('#next')
        pg.wait_for_selector('#todaySum .ts-goal', timeout=3000)               # سنجاق‌نشده هم می‌آید چون تعهد دارد
        txt = pg.inner_text('#todaySum')
        self.assertIn('تعهد این روز', txt)
        self.assertIn('۳۰ تست', txt)
        self.assertEqual(pg.inner_text('#tsTitle'), 'خلاصه‌ی روز')
        self.assertTrue(pg.is_visible('#todaySum [data-dpday]'))
        self.assertEqual(pg.get_attribute('#todaySum a[href^="/plan?day="]', 'href'), '/plan?day=' + dk(1))
        self.assertEqual(self.errors, [])

    def test_open_the_popup_on_the_viewed_day_from_the_summary(self):
        pg = self.open('/')
        pg.click('#next')
        pg.click('#todaySum [data-dpday]')
        pg.wait_for_selector('.ifpop.show iframe', timeout=3000)
        fr = [f for f in pg.frames if '/dayplan' in f.url][0]
        fr.wait_for_selector('#strip .dd.on', timeout=5000)
        self.assertEqual(fr.get_attribute('#strip .dd.on', 'data-d'), dk(1))
        self.assertEqual(fr.inner_text('#ttl'), 'برنامه‌ی روز')

    def test_arrange_a_future_commitment_on_the_day_plan_page(self):
        pg = self.open('/dayplan?day=' + dk(1))
        self.fill(pg, '1|t', '2')
        pg.click('.mr[data-k="1|t"] [data-slot="am"]')
        pg.click('#save')
        self.wait_state(lambda s: s.get('dayPlan'))
        self.assertEqual(pg.get_attribute('#planLink', 'href'), '/plan?day=' + dk(1))
        pg = self.open('/plan?day=' + dk(1))
        chip = pg.wait_for_selector('#chips .ch.pk', timeout=3000)
        self.assertIn('تعهد', chip.inner_text())
        chip.click()                                                           # کلیک ← خودش داخل بازه‌ی «صبح» می‌چیند
        s = self.wait_state(lambda s: any(t.get('goalId') == 1 for t in s.get('tasks', [])))
        t = [t for t in s['tasks'] if t.get('goalId') == 1][0]
        self.assertEqual(t['day'], dk(1))
        self.assertEqual(datetime.date.fromtimestamp(t['start'] / 1000).isoformat(), dk(1))
        self.assertEqual((t['end'] - t['start']) // 60000, 90)                 # تکه‌ی ۹۰ دقیقه‌ای
        h = datetime.datetime.fromtimestamp(t['start'] / 1000).hour
        self.assertTrue(6 <= h < 12)                                           # صبح
        # برگشت به صفحه‌ی برنامه‌ی روز از چیدمان
        self.assertEqual(pg.get_attribute('#dpl', 'href'), '/dayplan?day=' + dk(1))
        self.assertEqual(self.errors, [])

    def test_copy_one_activity_to_the_next_days(self):
        pg = self.open('/dayplan?day=' + dk(1))
        self.fill(pg, '1|p', '25')
        self.fill(pg, '1|t', '2')
        pg.click('.mr[data-k="1|t"] [data-slot="am"]')
        pg.fill('.mr[data-k="1|t"] [data-n]', '3')
        pg.click('.mr[data-k="1|t"] [data-copy]')                      # فقط ردیفِ «مطالعه»
        pg.click('#strip [data-d="%s"]' % dk(3))
        self.assertEqual(pg.input_value('.mr[data-k="1|t"] input[data-in]'), '2')
        self.assertNotEqual(pg.input_value('.mr[data-k="1|p"] input[data-in]'), '25')   # ردیفِ دیگر کپی نشده
        pg.click('#save')
        s = self.wait_state(lambda s: len(s.get('dayPlan') or {}) >= 4)
        self.assertEqual(sorted(s['dayPlan']), [dk(1), dk(2), dk(3), dk(4)])
        for i in (2, 3, 4):
            e = s['dayPlan'][dk(i)]['1']
            self.assertEqual((e['t']['v'], e['t']['slot']), (2, 'am'))
            self.assertNotEqual(e['p']['v'], 25)
        self.assertEqual(s['dayPlan'][dk(1)]['1']['p']['v'], 25)
        self.assertNotIn(dk(5), s['dayPlan'])

    def test_copy_keeps_other_rows_already_edited_on_the_target_day(self):
        pg = self.open('/dayplan?day=' + dk(2))
        self.fill(pg, '1|p', '40')
        pg.click('#strip [data-d="%s"]' % dk(1))
        self.fill(pg, '1|t', '4')
        pg.click('.mr[data-k="1|t"] [data-copy]')
        pg.click('#strip [data-d="%s"]' % dk(2))
        self.assertEqual(pg.input_value('.mr[data-k="1|p"] input[data-in]'), '40')
        self.assertEqual(pg.input_value('.mr[data-k="1|t"] input[data-in]'), '4')

    def test_copy_stops_at_the_deadline(self):
        pg = self.open('/dayplan?day=' + dk(9))
        self.fill(pg, '1|p', '7')
        pg.fill('.mr[data-k="1|p"] [data-n]', '30')
        pg.click('.mr[data-k="1|p"] [data-copy]')
        pg.click('#save')
        s = self.wait_state(lambda s: s.get('dayPlan'))
        self.assertEqual(sorted(s['dayPlan']), [dk(9), dk(10)])
        pg = self.open('/dayplan?day=' + dk(10))
        self.assertEqual(pg.query_selector_all('[data-copy]'), [])

    def test_today_flow_is_unchanged(self):
        pg = self.open('/dayplan')
        self.assertEqual(pg.inner_text('#ttl'), 'برنامه‌ی امروز')
        self.assertEqual(pg.inner_text('#save'), 'ثبت برنامه‌ی امروز')
        self.fill(pg, '1|p', '12')
        pg.click('#save')
        s = self.wait_state(lambda s: s.get('dayPlan'))
        self.assertEqual(s['dayPlan'][dk(0)]['1']['p']['v'], 12)


if __name__ == '__main__':
    unittest.main()
