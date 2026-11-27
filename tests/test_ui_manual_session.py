"""تست مرورگریِ افزودنِ دستیِ جلسه (دکمه‌ی «＋ افزودن جلسه» در کادر جلسه‌های روز)."""
import unittest

from test_ui_index import UITestCase


class TestManualSession(UITestCase):
    def add(self, start, end, sub='', note=''):
        pg = self.page
        pg.click('#sesAdd')
        pg.wait_for_selector('#amodal.show', timeout=3000)
        pg.fill('#aStart', start)
        pg.fill('#aEnd', end)
        pg.fill('#aSub', sub)
        pg.fill('#aNote', note)

    def yesterday(self):
        self.open()
        self.page.click('#prev')

    def test_adds_a_work_session_for_the_selected_day(self):
        self.yesterday()
        self.add('09:00', '10:30', sub='ریاضی', note='فصل ۲')
        self.page.click('#aSave')
        self.page.wait_for_selector('#amodal.show', state='hidden', timeout=3000)
        s = self.wait_state(lambda s: any(x.get('man') for x in s.get('sessions', [])))
        x = [x for x in s['sessions'] if x.get('man')][0]
        self.assertEqual((x['b'] - x['a']) // 60000, 90)
        self.assertEqual((x['sub'], x['note']), ('ریاضی', 'فصل ۲'))
        sg = [g for g in s['segs'] if g['sid'] == x['id']]
        self.assertEqual(len(sg), 1)
        self.assertEqual((sg[0]['t'], sg[0]['g'], sg[0]['sub']), ('w', 'درس', 'ریاضی'))
        self.assertEqual((sg[0]['a'], sg[0]['b']), (x['a'], x['b']))
        self.assertEqual(len(self.page.query_selector_all('#ses .srow')), 1)   # توی لیست دیده می‌شود
        self.assertEqual(self.errors, [])

    def test_overlap_is_rejected(self):
        self.yesterday()
        self.add('09:00', '10:00')
        self.page.click('#aSave')
        self.page.wait_for_selector('#amodal.show', state='hidden', timeout=3000)
        self.add('09:30', '11:00')
        self.assertIn('هم‌پوشانی', self.page.inner_text('#aHint'))
        self.page.click('#aSave')
        self.assertTrue(self.page.is_visible('#amodal.show'))                  # بسته نشد
        self.page.click('#aCancel')
        self.assertEqual(len(self.state()['sessions']), 1)

    def test_future_is_rejected(self):
        self.open()                                                            # امروز
        self.add('23:59', '00:00')                                             # تا نیمه‌شبِ فردا ← آینده
        self.assertIn('آینده', self.page.inner_text('#aHint'))
        self.page.click('#aSave')
        self.assertTrue(self.page.is_visible('#amodal.show'))
        self.assertFalse((self.state() or {}).get('sessions'))

    def test_crossing_midnight_ends_next_day(self):
        self.yesterday()
        self.add('23:00', '01:00')
        self.assertIn('روز بعد', self.page.inner_text('#aHint'))
        self.page.click('#aSave')
        s = self.wait_state(lambda s: s.get('sessions'))
        self.assertEqual((s['sessions'][0]['b'] - s['sessions'][0]['a']) // 60000, 120)

    def test_only_manual_sessions_can_be_deleted(self):
        self.yesterday()
        self.add('09:00', '10:00')
        self.page.click('#aSave')
        self.wait_state(lambda s: s.get('sessions'))
        self.page.once('dialog', lambda d: d.accept())
        self.page.click('#ses .srow')
        self.page.wait_for_selector('#modal.show')
        self.assertTrue(self.page.is_visible('#mDel'))
        self.page.click('#mDel')
        s = self.wait_state(lambda s: not s.get('sessions') and not s.get('segs'))
        self.assertEqual(len(self.page.query_selector_all('#ses .srow')), 0)

    def test_real_session_has_no_delete_button(self):
        self.open()
        self.start_work()
        self.page.click('#ctl [data-a=x]')
        self.page.wait_for_selector('#modal.show', timeout=3000)
        self.assertFalse(self.page.is_visible('#mDel'))


if __name__ == '__main__':
    unittest.main()
