"""جورنالِ روزانه: ذخیره/جایگزینی/حذف، اعتبارسنجی، جستجو و آمار."""
import datetime
import unittest

from test_server_alarm import load_server


class TestJournal(unittest.TestCase):
    def setUp(self):
        self.srv = load_server()

    def test_save_replace_and_delete(self):
        code, row = self.srv.jr_write('PUT', '2030-06-15', {'text': '  روز خوبی بود  '})
        self.assertEqual((code, row['text']), (200, 'روز خوبی بود'))
        self.srv.jr_write('PUT', '2030-06-15', {'text': 'ویرایش'})
        rows = self.srv.jr_list()
        self.assertEqual([(r['day'], r['text']) for r in rows], [('2030-06-15', 'ویرایش')])
        self.assertEqual(rows[0]['created_at'] <= rows[0]['updated_at'], True)
        self.srv.jr_write('PUT', '2030-06-15', {'text': '   '})        # متن خالی = حذف
        self.assertEqual(self.srv.jr_list(), [])
        self.srv.jr_write('PUT', '2030-06-16', {'text': 'x'})
        self.assertEqual(self.srv.jr_write('DELETE', '2030-06-16', {})[0], 200)
        self.assertEqual(self.srv.jr_list(), [])

    def test_validation(self):
        for bad in ('2030-13-01', 'abc', '2030-6-1', ''):
            self.assertEqual(self.srv.jr_write('PUT', bad, {'text': 'x'})[0], 400, bad)
        self.assertEqual(self.srv.jr_write('PUT', '2030-06-15', {'text': 5})[0], 400)
        self.assertEqual(self.srv.jr_write('PUT', '2030-06-15', {'text': 'x' * (self.srv.JR_MAX_TEXT + 1)})[0], 413)
        self.assertEqual(self.srv.jr_list(), [])

    def test_mood(self):
        code, row = self.srv.jr_write('PUT', '2030-06-15', {'text': 'x', 'mood': 4})
        self.assertEqual((code, row['mood']), (200, 4))
        self.srv.jr_write('PUT', '2030-06-14', {'text': '', 'mood': 2})      # فقط نمره هم یک ثبت است
        self.assertEqual([(r['day'], r['mood']) for r in self.srv.jr_list()], [('2030-06-15', 4), ('2030-06-14', 2)])
        self.assertEqual(self.srv.jr_write('PUT', '2030-06-15', {'text': 'x'})[1]['mood'], None)
        for bad in (0, 6, 3.5, '3', True):
            self.assertEqual(self.srv.jr_write('PUT', '2030-06-15', {'text': 'x', 'mood': bad})[0], 400, bad)
        self.srv.jr_write('PUT', '2030-06-15', {'text': 'x', 'mood': 5})
        s = self.srv.jr_stats()
        self.assertEqual((s['moods'], s['avg_mood']), ({'2030-06-15': 5, '2030-06-14': 2}, 3.5))
        self.srv.jr_write('PUT', '2030-06-14', {'text': '', 'mood': None})   # هر دو خالی = حذف
        self.assertEqual([r['day'] for r in self.srv.jr_list()], ['2030-06-15'])

    def test_old_table_gets_mood_column(self):
        """دیتابیسی که جدول journal قدیمی (بدون mood) دارد باید بدون از دست رفتن داده مهاجرت کند."""
        import importlib, os, sqlite3, sys, tempfile
        d = tempfile.mkdtemp(prefix='zk-old-')
        c = sqlite3.connect(os.path.join(d, 'data.db'))
        c.execute('CREATE TABLE journal(day TEXT PRIMARY KEY, text TEXT NOT NULL, created_at TEXT, updated_at TEXT)')
        c.execute("INSERT INTO journal VALUES('2030-01-01','قدیمی','a','b')")
        c.commit(); c.close()
        os.environ['ZK_DATA_DIR'] = d
        for n in [n for n in sys.modules if n == 'zk' or n.startswith('zk.')]:
            del sys.modules[n]
        db = importlib.import_module('zk.db')
        j = importlib.import_module('zk.journal')
        try:
            self.assertEqual([(r['text'], r['mood']) for r in j.jr_list()], [('قدیمی', None)])
        finally:
            db.conn.close()

    def test_search_escapes_wildcards(self):
        self.srv.jr_write('PUT', '2030-06-14', {'text': 'تمرکز ۱۰۰٪ خوب بود'})
        self.srv.jr_write('PUT', '2030-06-15', {'text': 'کمی خسته'})
        self.assertEqual([r['day'] for r in self.srv.jr_list('خسته')], ['2030-06-15'])
        self.assertEqual([r['day'] for r in self.srv.jr_list('%')], [])
        self.assertEqual([r['day'] for r in self.srv.jr_list('_')], [])

    def test_streak(self):
        today = datetime.date.today()
        for i in (0, 1, 2, 4):
            self.srv.jr_write('PUT', (today - datetime.timedelta(days=i)).isoformat(), {'text': 'x'})
        s = self.srv.jr_stats()
        self.assertEqual((s['streak'], s['best_streak'], s['total_days']), (3, 3, 4))


if __name__ == '__main__':
    unittest.main()
