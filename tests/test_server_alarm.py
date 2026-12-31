"""تست موتور آلارمِ server.py با ساعت جعلی.

اجرا:  python3 -m unittest discover -s tests   (یا: bash test.sh)

سرور با ZK_DATA_DIR موقت import می‌شود، پس هیچ‌وقت به
data.db یا config.json واقعی دست نمی‌زند. `notify` با یک ضبط‌کننده عوض می‌شود
و `srv.time` با یک ساعت قابل تنظیم، پس تست‌ها هم سریع‌اند و هم بی‌اثر روی سیستم.
"""
import datetime
import importlib.util
import os
import sys
import tempfile
import types
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SERVER = os.path.join(ROOT, 'server.py')
HOUR = 3600000

# ساعتِ سرور از زمان محلی حساب می‌شود (datetime.fromtimestamp)، پس fixtureها باید
# روی نیمه‌شبِ محلیِ یک روز واقعی بنشینند تا «۹:۰۰» همان ۹ صبح باشد. قاعده‌ها
# days=[۱]*7 دارند، پس روز هفته‌ی این تاریخ مهم نیست.
BASE_DAY = datetime.date(2030, 6, 15)
BASE = int(datetime.datetime.combine(BASE_DAY, datetime.time()).timestamp() * 1000)


def at(h, m=0):
    """ms از مبدأِ epoch برای ساعت h:m در روزِ fixture."""
    return BASE + h * HOUR + m * 60000


class Facade:
    """نمای یکپارچه روی ماژول‌های پکیج zk، تا تست‌ها مثل قبل `srv.cfg`، `srv.time`، `srv.STATE` را بخوانند و patch کنند.
    خواندن: اولین ماژولی که اون اسم رو داره. نوشتن: توی همه‌ی ماژول‌هایی که اون اسم رو دارن
    (مثلاً `srv.time = ساعت جعلی` در همه‌ی ماژول‌هایی که time را import کرده‌اند؛ `srv.cfg` هم توی هر ماژولی که cfg را import کرده)."""

    def __init__(self, mods):
        object.__setattr__(self, '_mods', mods)

    def __getattr__(self, name):
        for m in self._mods:
            if hasattr(m, name):
                return getattr(m, name)
        raise AttributeError(name)

    def __setattr__(self, name, value):
        hit = [m for m in self._mods if name in vars(m)]
        if hit:
            for m in hit:
                setattr(m, name, value)
        else:
            object.__setattr__(self, name, value)


PACKAGE_MODULES = ('config', 'db', 'store', 'flex', 'alarms', 'backup', 'media', 'handler')


def load_server():
    """پکیج zk را با پوشه‌ی داده‌ی موقت و از نو import کن (بدون سرور/thread واقعی)."""
    tmp = tempfile.mkdtemp(prefix='zk-test-')
    os.environ['ZK_DATA_DIR'] = os.path.join(tmp, 'data')   # هیچ‌وقت به data/ واقعی دست نمی‌زنیم
    if ROOT not in sys.path:
        sys.path.insert(0, ROOT)
    for name in [n for n in sys.modules if n == 'zk' or n.startswith('zk.')]:
        del sys.modules[name]                              # هر load یک نسخه‌ی تازه (با ZK_DATA_DIR تازه)
    srv = Facade([importlib.import_module('zk.' + n) for n in PACKAGE_MODULES])
    srv._tmp = tmp
    return srv


class Clock:
    """جایگزین ماژول `time` داخل سرور: ساعت ثابت، بدون sleep."""

    def __init__(self, mod, now_ms):
        self.t = now_ms / 1000.0
        self.real = mod.time
        mod.time = types.SimpleNamespace(
            time=lambda: self.t,
            sleep=lambda s: None,
            strftime=mod.time.strftime,
            strptime=mod.time.strptime,
            mktime=mod.time.mktime,
            localtime=mod.time.localtime,
            gmtime=mod.time.gmtime,
            struct_time=mod.time.struct_time,
        )

    def set(self, now_ms):
        self.t = now_ms / 1000.0


class AlarmTestCase(unittest.TestCase):
    # هشدار «هنوز اینجایی؟» (long_run) فقط وقتی روشنه که تست صراحتاً بخواد؛ وگرنه تایمرهای چندساعته‌ی
    # تست‌های دیگه (مثلاً استراحت ۱۰:۰۰ → ۱۲:۰۰) بی‌خود long_run هم شلیک می‌کنن
    LONG_RUN = False

    @classmethod
    def setUpClass(cls):
        cls.srv = load_server()
        cls.srv._real_notify = cls.srv.notify                 # setUp آن را با ضبط‌کننده عوض می‌کند
        cls._real_cfg = staticmethod(cls.srv.cfg)

    def setUp(self):
        real, on = self._real_cfg, self.LONG_RUN

        def cfg():
            c = real()
            if not on:
                c['long_run'].update(work_min=0, break_min=0)
            return c
        self.srv.cfg = cfg
        self.srv.notify_calls = []
        self.srv.notify = lambda kind, title, body, actions=None, ctx=None: self.srv.notify_calls.append(
            (kind, title, body))
        # هر تست «فired» تمیز دارد تا fire_once بین تست‌ها نپرد
        self.srv.fired.clear()
        self.clock = None

    def tick(self, state, now_ms):
        """STATE را بگذار، ساعت را جعل کن، tick() را صدا بزن و آلارم‌ها را برگردان."""
        if self.clock is None:
            self.clock = Clock(self.srv, now_ms)
        else:
            self.clock.set(now_ms)
        self.srv.STATE = state
        self.srv.notify_calls = []
        self.srv.tick()
        return list(self.srv.notify_calls)

    def kinds(self, state, now_ms):
        return [k for k, _t, _b in self.tick(state, now_ms)]


class TestTaskAlarms(AlarmTestCase):
    """شروع و پایان تسک، و بی‌اثر بودنِ رویدادها."""

    def task(self, **kw):
        t = {'id': 5, 'label': 'زیست', 'start': at(9), 'end': at(11),
             'bn': 2, 'bl': 10, 'kind': 'task'}
        t.update(kw)
        return t

    def state(self, **kw):
        st = {'cur': None, 'tasks': [self.task()], 'segs': []}
        st.update(kw)
        return st

    def test_start_and_end_fire_once_each(self):
        self.assertEqual(self.kinds(self.state(), at(9)), ['task_start'])
        self.assertEqual(self.kinds(self.state(), at(11)), ['task_end'])

    def test_silent_inside_the_task(self):
        self.assertEqual(self.kinds(self.state(), at(10)), [])

    def test_grace_window_skips_stale_alarms(self):
        # grace_sec = 60: آلارمی که از ۶۵ ثانیه قبل گذشته (مثلاً بعد از suspend) رد می‌شه
        self.assertEqual(self.kinds(self.state(), at(9) + 65 * 1000), [])
        # ولی ۳۰ ثانیه بعد از شروع، هنوز داخل پنجره‌ی grace می‌خوره
        self.assertEqual(self.kinds(self.state(), at(9) + 30 * 1000),
                         ['task_start'])

    def test_task_start_suppressed_while_working(self):
        st = self.state(cur={'t': 'w', 'a': at(9), 'g': 'زیست'})
        self.assertEqual(self.kinds(st, at(9)), [])

    def test_events_have_no_end_alarm(self):
        st = self.state(tasks=[self.task(kind='event')])
        self.assertEqual(self.kinds(st, at(9)), ['task_start'])
        self.assertEqual(self.kinds(st, at(11)), [])

    def test_malformed_tasks_are_skipped_not_fatal(self):
        st = {'cur': None, 'tasks': [{'id': 1}, {'label': 'x', 'start': None},
                                     'not-a-dict'], 'segs': []}
        self.assertEqual(self.kinds(st, at(10)), [])


class TestBreakAlarms(AlarmTestCase):
    """پایان استراحت: سهمیه، تکرار، و بی‌اثر بودنِ bl=0."""

    def task(self, **kw):
        t = {'id': 5, 'label': 'زیست', 'start': at(9), 'end': at(11),
             'bn': 2, 'bl': 10, 'kind': 'task'}
        t.update(kw)
        return t

    def test_quota_message_on_first_fire(self):
        st = {'cur': {'t': 'b', 'a': at(10, 10), 'g': 'زیست'},
              'tasks': [self.task()], 'segs': []}
        out = self.tick(st, at(10, 20))
        self.assertEqual(len(out), 1)
        self.assertIn('استراحت 1 از 2', out[0][2])

    def test_repeat_message_on_later_fires(self):
        st = {'cur': {'t': 'b', 'a': at(10, 10), 'g': 'زیست'},
              'tasks': [self.task()], 'segs': []}
        self.tick(st, at(10, 20))
        out = self.tick(st, at(10, 23))   # break_repeat_sec = 180
        self.assertEqual(len(out), 1)
        self.assertIn('هنوز داری استراحت', out[0][2])

    def test_over_quota_message(self):
        # یک استراحت قبلی داخل پنجره‌ی تسک ثبت شده، پس bn=1 پر است
        st = {'cur': {'t': 'b', 'a': at(10, 10), 'g': 'زیست'},
              'tasks': [self.task(bn=1)],
              'segs': [{'t': 'b', 'a': at(9, 30),
                        'b': at(9, 40), 'g': 'زیست'}]}
        out = self.tick(st, at(10, 20))
        self.assertIn('بیرونه', out[0][2])

    def test_bl_zero_never_alarms(self):
        st = {'cur': {'t': 'b', 'a': at(10), 'g': 'زیست'},
              'tasks': [self.task(bl=0)], 'segs': []}
        self.assertEqual(self.kinds(st, at(12)), [])

    def test_break_outside_any_task_is_silent(self):
        st = {'cur': {'t': 'b', 'a': at(6), 'g': 'زیست'},
              'tasks': [self.task()], 'segs': []}
        self.assertEqual(self.kinds(st, at(7)), [])

    # ---- استراحتِ بلوک منعطف (bn/bl روی قاعده‌ی flex) ----
    def flex_block(self, **kw):
        f = {'id': 3, 'label': 'کتاب', 'type': 'block', 'count': 2, 'len': 90,
             'days': [1] * 7, 'from': '2000-01-01', 'bn': 2, 'bl': 10}
        f.update(kw)
        return f

    def test_flex_block_break_fires_with_quota(self):
        # هیچ تسکی فعال نیست؛ قاعده‌ی بلوکِ cur.fid جای آن را می‌گیرد
        st = {'cur': {'t': 'b', 'a': at(10, 10), 'g': 'کتاب', 'fid': 3},
              'tasks': [], 'segs': [], 'flex': [self.flex_block()], 'flexDone': {}}
        out = self.tick(st, at(10, 20))
        self.assertEqual(len(out), 1)
        self.assertIn('استراحت 1 از 2', out[0][2])
        self.assertIn('کتاب', out[0][2])

    def test_flex_block_break_repeats(self):
        st = {'cur': {'t': 'b', 'a': at(10, 10), 'g': 'کتاب', 'fid': 3},
              'tasks': [], 'segs': [], 'flex': [self.flex_block()], 'flexDone': {}}
        self.tick(st, at(10, 20))
        out = self.tick(st, at(10, 23))
        self.assertIn('هنوز داری استراحت', out[0][2])

    def test_flex_block_with_bl_zero_is_silent(self):
        st = {'cur': {'t': 'b', 'a': at(10, 10), 'g': 'کتاب', 'fid': 3},
              'tasks': [], 'segs': [],
              'flex': [self.flex_block(bl=0)], 'flexDone': {}}
        self.assertEqual(self.kinds(st, at(12)), [])

    def test_flex_habit_never_alarms(self):
        st = {'cur': {'t': 'b', 'a': at(10, 10), 'g': 'کتاب', 'fid': 9},
              'tasks': [], 'segs': [],
              'flex': [self.flex_block(id=9, type='habit')], 'flexDone': {}}
        self.assertEqual(self.kinds(st, at(12)), [])

    def test_active_task_wins_over_flex_block(self):
        # تسکِ فعال اولویت دارد؛ بلوک منعطف فقط وقتی تسکی نیست وارد می‌شود
        st = {'cur': {'t': 'b', 'a': at(10, 10), 'g': 'زیست'},
              'tasks': [self.task(bn=1)],
              'segs': [], 'flex': [self.flex_block()], 'flexDone': {}}
        out = self.tick(st, at(10, 20))
        self.assertEqual(len(out), 1)
        self.assertIn('زیست', out[0][2])
        self.assertNotIn('کتاب', out[0][2])


class TestFlexAlarms(AlarmTestCase):
    """بلوک‌های منعطف: پایان هر بلوک، و یادآور «ترجیحاً قبل از ساعت»."""

    def block(self, **kw):
        f = {'id': 3, 'label': 'کتاب', 'type': 'block', 'count': 2, 'len': 90,
             'days': [1] * 7, 'from': '2000-01-01'}
        f.update(kw)
        return f

    def seg(self, h0, m0, h1, m1, fid=3, g='کتاب'):
        return {'t': 'w', 'a': at(h0, m0), 'b': at(h1, m1), 'g': g, 'fid': fid}

    def test_block_completion_fires_at_each_multiple(self):
        # بلوک اول: ۹۰ دقیقه‌کارِ ثبت‌شده + بازه‌ی در حال اجرا. آلارم فقط وقتی
        # `cur` با fid در حال اجراست می‌خورد (کارِ گذشته‌ی قدیمی دوباره زنگ نمی‌خورد).
        st = {'cur': {'t': 'w', 'a': at(7, 30), 'g': 'کتاب', 'fid': 3},
              'tasks': [], 'segs': [self.seg(6, 0, 7, 30)],
              'flex': [self.block()], 'flexDone': {}}
        out = self.tick(st, at(7, 30))
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0][0], 'task_end')
        self.assertIn('بلوک 1 از 2', out[0][2])

    def test_second_block(self):
        st = {'cur': {'t': 'w', 'a': at(12, 30), 'g': 'کتاب', 'fid': 3},
              'tasks': [], 'segs': [self.seg(6, 0, 7, 30), self.seg(11, 0, 12, 30)],
              'flex': [self.block()], 'flexDone': {}}
        out = self.tick(st, at(12, 30))
        self.assertEqual(len(out), 1)
        self.assertIn('بلوک 2 از 2', out[0][2])

    def test_old_work_does_not_refire(self):
        # کار ۹۰ دقیقه است + یک ساعت کارِ در حال اجرا = ۱۵۰ دقیقه. مضرب بعدی (۱۸۰)
        # نرسیده و فاصله تا مضرب قبلی از grace بیشتر است، پس آلارمی نیست.
        st = {'cur': {'t': 'w', 'a': at(8), 'g': 'کتاب', 'fid': 3},
              'tasks': [], 'segs': [self.seg(6, 0, 7, 30)],
              'flex': [self.block()], 'flexDone': {}}
        self.assertEqual(self.kinds(st, at(9)), [])

    def test_beyond_count_is_silent(self):
        # سه بلوک از دو: بلوک سوم آلارم نمی‌خورد
        st = {'cur': {'t': 'w', 'a': at(15), 'g': 'کتاب', 'fid': 3},
              'tasks': [], 'segs': [self.seg(6, 0, 7, 30), self.seg(11, 0, 12, 30),
                                    self.seg(14, 0, 15, 30)],
              'flex': [self.block()], 'flexDone': {}}
        self.assertEqual(self.kinds(st, at(15, 30)), [])

    def test_work_without_fid_is_not_a_block(self):
        st = {'cur': {'t': 'w', 'a': at(12), 'g': 'کتاب'},
              'tasks': [], 'segs': [self.seg(6, 0, 7, 30, fid=None)],
              'flex': [self.block()], 'flexDone': {}}
        self.assertEqual(self.kinds(st, at(12, 30)), [])

    def test_habit_type_never_fires_block_alarm(self):
        st = {'cur': {'t': 'w', 'a': at(12), 'g': 'کتاب', 'fid': 9},
              'tasks': [], 'segs': [self.seg(6, 0, 7, 30, fid=9)],
              'flex': [self.block(id=9, type='habit')], 'flexDone': {}}
        self.assertEqual(self.kinds(st, at(12, 30)), [])

    def test_by_reminder_fires_at_the_stated_time(self):
        st = {'cur': None, 'tasks': [], 'segs': [],
              'flex': [self.block(id=4, label='ورزش', type='habit',
                                  count=1, len=0, by='20:00')],
              'flexDone': {}}
        out = self.tick(st, at(20))
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0][0], 'flex_remind')
        self.assertIn('قرار بود قبل از 20:00', out[0][2])

    def test_by_reminder_not_repeated_later(self):
        st = {'cur': None, 'tasks': [], 'segs': [],
              'flex': [self.block(id=4, label='ورزش', type='habit',
                                  count=1, len=0, by='20:00')],
              'flexDone': {}}
        self.tick(st, at(20))
        self.assertEqual(self.kinds(st, at(21)), [])

    def test_done_habit_gets_no_reminder(self):
        st = {'cur': None, 'tasks': [], 'segs': [],
              'flex': [self.block(id=4, label='ورزش', type='habit',
                                  count=1, len=0, by='20:00')],
              'flexDone': {'4|' + self.srv.datetime.datetime.fromtimestamp(
                  at(20) / 1000.0).strftime('%Y-%m-%d'): 1}}
        self.assertEqual(self.kinds(st, at(20)), [])

    def test_default_reminder_for_rules_without_by(self):
        st = {'cur': None, 'tasks': [], 'segs': [],
              'flex': [self.block(id=4, label='ورزش', type='habit', count=1, len=0)],
              'flexDone': {}}
        out = self.tick(st, at(21))          # flex_remind_at = '21:00'
        self.assertEqual(len(out), 1)
        self.assertIn('ورزش', out[0][2])

    def test_finished_block_gets_no_default_reminder(self):
        st = {'cur': None, 'tasks': [], 'segs': [self.seg(6, 0, 9, 30)],
              'flex': [self.block()], 'flexDone': {}}
        self.assertEqual(self.kinds(st, at(21)), [])

    def test_no_flex_rules_means_no_flex_work(self):
        st = {'cur': {'t': 'w', 'a': at(8), 'g': 'کتاب', 'fid': 3},
              'tasks': [], 'segs': [self.seg(6, 0, 7, 30)], 'flex': []}
        self.assertEqual(self.kinds(st, at(9, 30)), [])


class TestHhmmParsing(AlarmTestCase):
    """_hhmm: تنها جایی که یک «ساعت» از config.json خوانده می‌شود."""

    def test_valid(self):
        self.assertEqual(self.srv._hhmm('21:00', 0), 21 * 60)
        self.assertEqual(self.srv._hhmm('00:30', 0), 30)
        self.assertEqual(self.srv._hhmm('9:5', 0), 9 * 60 + 5)

    def test_garbage_falls_back(self):
        for bad in ('', None, 'abc', '25:00', '12:99', '12', ':', '12:', ':30'):
            self.assertEqual(self.srv._hhmm(bad, 1260), 1260, bad)


class TestLongRun(AlarmTestCase):
    """«هنوز اینجایی؟»: تایمر فراموش‌شده (کار > work_min، استراحت > break_min) و تکرارش."""
    LONG_RUN = True

    def work(self, started_at):
        return {'cur': {'t': 'w', 'a': started_at, 'g': 'زیست'}, 'tasks': [], 'segs': []}

    def test_silent_before_limit(self):
        st = self.work(at(8))
        self.assertEqual(self.kinds(st, at(10, 59)), [])          # ۲:۵۹ < ۳ ساعت

    def test_fires_once_after_limit_then_repeats(self):
        st = self.work(at(8))
        self.assertEqual(self.kinds(st, at(11, 1)), ['long_run'])
        self.assertEqual(self.kinds(st, at(11, 5)), [])           # همون نوبت دوباره نمی‌ره
        self.assertEqual(self.kinds(st, at(11, 31)), ['long_run'])  # repeat_min=30

    def test_break_has_its_own_limit(self):
        st = {'cur': {'t': 'b', 'a': at(8), 'g': 'زیست'}, 'tasks': [], 'segs': []}
        self.assertEqual(self.kinds(st, at(8, 59)), [])
        self.assertEqual(self.kinds(st, at(9, 1)), ['long_run'])   # break_min=60


class TestGroupAlarmSettings(AlarmTestCase):
    """تنظیمِ هر گروه: بدون «هنوز اینجایی؟»، حدِ مخصوصِ کار، و حدِ استراحت با تکرارِ ۵ دقیقه‌ای."""
    LONG_RUN = True

    def st(self, kind, started, **grp):
        g = dict({'n': 'خواب'}, **grp)
        return {'cur': {'t': kind, 'a': started, 'g': 'خواب'}, 'tasks': [], 'segs': [], 'groups': [g]}

    def test_nolong_group_never_nags(self):
        st = self.st('w', at(0), nolong=True)
        self.assertEqual(self.kinds(st, at(7)), [])              # ۷ ساعت خواب

    def test_neutral_group_is_silent_by_default_unless_overridden(self):
        self.assertEqual(self.kinds(self.st('w', at(0), dir='neutral'), at(7)), [])
        self.assertEqual(self.kinds(self.st('w', at(0), dir='neutral', nolong=False), at(7)), ['long_run'])

    def test_group_specific_work_limit(self):
        st = self.st('w', at(8), long=45)
        self.assertEqual(self.kinds(st, at(8, 44)), [])
        self.assertEqual(self.kinds(st, at(8, 46)), ['long_run'])

    def test_group_work_limit_is_also_the_repeat_interval(self):
        st = self.st('w', at(8), long=45)
        self.assertEqual(self.kinds(st, at(8, 46)), ['long_run'])
        self.assertEqual(self.kinds(st, at(9, 20)), [])              # هنوز ۴۵ دقیقه‌ی بعدی نرسیده
        self.assertEqual(self.kinds(st, at(9, 31)), ['long_run'])    # ۸:۴۵ + ۴۵
        self.assertEqual(self.kinds(st, at(10, 16)), ['long_run'])   # و دوباره ۴۵ دقیقه بعد

    def test_group_break_limit_then_every_five_minutes(self):
        st = self.st('b', at(8), brk=15)
        self.assertEqual(self.kinds(st, at(8, 14)), [])
        self.assertEqual(self.kinds(st, at(8, 15)), ['break_end'])   # بعد از ۱۵ دقیقه
        self.assertEqual(self.kinds(st, at(8, 17)), [])               # همان نوبت دوباره نمی‌رود
        self.assertEqual(self.kinds(st, at(8, 20)), ['break_end'])   # بعدش هر ۵ دقیقه
        self.assertEqual(self.kinds(st, at(8, 25)), ['break_end'])

    def test_group_break_repeat_is_configurable(self):
        st = self.st('b', at(8), brk=10, brkrep=2)
        self.assertEqual(self.kinds(st, at(8, 10)), ['break_end'])
        self.assertEqual(self.kinds(st, at(8, 12)), ['break_end'])

    def test_task_break_rule_wins_over_group_limit(self):
        st = self.st('b', at(8), brk=15)
        st['tasks'] = [{'id': 1, 'label': 'ت', 'start': at(7), 'end': at(9), 'bl': 20, 'bn': 1}]
        self.assertEqual(self.kinds(st, at(8, 15)), [])               # قاعده‌ی تسک (۲۰ دقیقه) هنوز نرسیده
        self.assertEqual(self.kinds(st, at(8, 20)), ['break_end'])    # فقط یک هشدار، نه دوتا


class FakeProc:
    """جایگزینِ Popen: wait()/communicate() تا terminate() یا finish() بلاک می‌شود."""

    def __init__(self, out='', rc=0, on_wait=None):
        import threading
        self.ev = threading.Event()
        self.out, self.rc, self.on_wait = out, rc, on_wait
        self.returncode = None
        self.terminated = False

    def poll(self):
        return self.returncode

    def terminate(self):
        self.terminated = True
        self.returncode = -15
        self.ev.set()

    def finish(self, out='', rc=0):
        self.out, self.returncode = out, rc
        self.ev.set()

    def wait(self, timeout=None):
        if self.on_wait:
            self.on_wait()
            self.returncode = 0
            return 0
        self.ev.wait(5)
        return self.returncode

    def communicate(self, timeout=None):
        self.ev.wait(5)
        return self.out, ''


class TestAlarmLifecycle(AlarmTestCase):
    """دو باگِ آلارم: (۱) آلارمِ گیرکرده جلوی بعدی‌ها را می‌گرفت، (۲) بستنِ صفحه صدا را قطع نمی‌کرد."""

    def setUp(self):
        super().setUp()
        a = self.srv
        self.sounds, self.spawned = [], []
        a._play = lambda snd: self.sounds.append(FakeProc()) or self.sounds[-1]
        a.spawn = lambda cmd: self.spawned.append(cmd)
        a.ALARM.update(on=False, proc=None, thread=None, ping=0.0, paged=False)

    def tearDown(self):
        self.srv.alarm_stop()

    def wait_for(self, cond, what=''):
        import time as _t
        for _ in range(300):
            if cond():
                return
            _t.sleep(0.01)
        self.fail('timeout: ' + what)

    def page_url(self):
        return [c[1] for c in self.spawned if c[0] == 'xdg-open'][-1]

    def test_without_an_open_page_it_opens_the_main_page(self):
        """صفحه‌ای باز نیست: صدا از سرور + صفحه‌ی اصلی باز می‌شود (آلارم دیگر صفحه‌ی جدا ندارد)."""
        self.srv.alarm_start('x.oga', 'عنوان', 'متن')
        self.assertEqual(self.page_url(), 'http://127.0.0.1:%d/' % self.srv.PORT)
        a = self.srv.ALARM
        self.assertEqual((a['on'], a['title'], a['body']), (True, 'عنوان', 'متن'))

    def test_open_page_if_closed_can_be_turned_off(self):
        real = self.srv.cfg
        def cfg():
            c = real()
            c['alarm']['open_page_if_closed'] = False
            return c
        self.srv.cfg = cfg
        try:
            self.srv.alarm_start('x.oga', 'a', 'b')
        finally:
            self.srv.cfg = real
        self.assertEqual([c for c in self.spawned if c[0] == 'xdg-open'], [])

    def test_new_alarm_replaces_the_ringing_one(self):
        self.srv.alarm_start('x.oga', 'اول', 'ب1')
        self.wait_for(lambda: self.sounds, 'sound')
        self.srv.alarm_start('x.oga', 'دوم', 'ب2')                 # قبلاً «skipped» می‌شد و برای همیشه گیر می‌کرد
        self.wait_for(lambda: self.sounds[0].terminated, 'old sound killed')
        self.wait_for(lambda: len(self.sounds) == 2, 'new sound')
        self.assertTrue(self.srv.ALARM['on'])
        self.assertEqual(len([c for c in self.spawned if c[0] == 'xdg-open']), 2)   # بدون صفحه‌ی باز، هر بار صفحه‌ی اصلی

    def test_closing_the_page_stops_the_sound_via_stop(self):
        self.srv.alarm_start('x.oga', 'عنوان', 'متن')
        self.wait_for(lambda: self.sounds, 'sound')
        gen = self.srv.ALARM['gen']
        self.srv.alarm_stop(gen)                                     # pagehide با keepalive
        self.assertFalse(self.srv.ALARM['on'])
        self.wait_for(lambda: self.sounds[0].terminated, 'sound killed')

    def test_stale_page_cannot_stop_a_newer_alarm(self):
        self.srv.alarm_start('x.oga', 'اول', 'ب')
        old_gen = self.srv.ALARM['gen']
        self.srv.alarm_start('x.oga', 'دوم', 'ب')
        self.srv.alarm_stop(old_gen)                                 # تبِ قدیمی بسته شد
        self.assertTrue(self.srv.ALARM['on'])
        self.srv.alarm_ping(old_gen)                                 # و ping هم اثر ندارد
        self.assertFalse(self.srv.ALARM['paged'])

    def test_button_without_gen_stops_whatever_rings(self):
        self.srv.alarm_start('x.oga', 'a', 'b')
        before = self.srv.ALARM['stops']
        self.srv.alarm_stop()
        self.assertFalse(self.srv.ALARM['on'])
        self.assertEqual(self.srv.ALARM['stops'], before + 1)

    def test_page_that_stops_pinging_is_treated_as_closed(self):
        """تب کرش کرد یا بدون رویدادِ بسته‌شدن بسته شد: ping قطع می‌شود ← صدا خودش قطع می‌شود."""
        self.clock = Clock(self.srv, at(8))
        c = self.clock
        self.srv._play = lambda snd: self.sounds.append(FakeProc(on_wait=lambda: c.set(c.t * 1000 + 3000))) or self.sounds[-1]
        self.srv.alarm_start('x.oga', 'a', 'b')
        self.srv.alarm_ping(self.srv.ALARM['gen'])                   # صفحه باز بود و ping داد
        self.wait_for(lambda: not self.srv.ALARM['on'], 'auto stop after page gone')
        self.assertGreater(self.srv.ALARM['stops'], 0)

    def test_without_any_page_it_keeps_ringing_until_max_sec(self):
        """اگه صفحه‌ای هیچ‌وقت باز نشد (xdg-open خراب) آلارم را نشنیده نمی‌گذاریم؛ فقط سقفِ max_sec قطعش می‌کند."""
        self.clock = Clock(self.srv, at(8))
        c = self.clock
        ticks = []
        def adv():
            ticks.append(1)
            c.set(c.t * 1000 + 50000)
        self.srv._play = lambda snd: self.sounds.append(FakeProc(on_wait=adv)) or self.sounds[-1]
        self.srv.alarm_start('x.oga', 'a', 'b')                      # max_sec پیش‌فرض ۱۲۰
        self.wait_for(lambda: not self.srv.ALARM['on'], 'max_sec stop')
        self.assertGreaterEqual(len(ticks), 3)                       # چند بار زد تا ۱۲۰ ثانیه تمام شد


class FakeSub:
    """یک تبِ صفحه‌ی اصلی که به /events?alarm=1 وصل است: فریم‌های SSE را جمع می‌کند."""

    def __init__(self, store):
        import queue
        self.store, self.q = store, queue.Queue()
        self.sub = {'queue': self.q, 'seen': __import__('time').time(), 'ttl': 300.0, 'alarm': True}
        store.SUBSCRIBERS.append(self.sub)

    def close(self):
        if self.sub in self.store.SUBSCRIBERS:
            self.store.SUBSCRIBERS.remove(self.sub)

    def events(self):
        import json
        out = []
        while not self.q.empty():
            f = self.q.get_nowait()
            if f.startswith('event: '):
                name, data = f.split('\n', 2)[:2]
                out.append((name[7:], json.loads(data[6:])))
        return out


class TestAlarmInPage(AlarmTestCase):
    """آلارم توی خودِ صفحه‌ی اصلی: رویدادِ SSE + ack؛ و بازگشت به صدای سرور وقتی صفحه صدا را نگرفت."""

    def setUp(self):
        super().setUp()
        a = self.srv
        self.sounds, self.spawned = [], []
        a._play = lambda snd: self.sounds.append(FakeProc()) or self.sounds[-1]
        a.spawn = lambda cmd: self.spawned.append(cmd)
        a.ALARM.update(on=False, proc=None, thread=None, ping=0.0, paged=False, acked=False, nack=False)
        a.ACK_WAIT = 0.3
        a.notify = a._real_notify                              # اینجا خودِ notify را می‌سنجیم
        self.clock = Clock(a, at(8))                           # ساعتِ جعلیِ تازه؛ تست‌های قبلی ساعتِ فریز باقی می‌گذارند
        # فایل‌های صدای سیستم همه‌جا نیستند؛ یک فایل واقعی (خالی) برای همه‌ی نوع‌ها می‌گذاریم
        self.snd = os.path.join(a._tmp, 'beep.oga')
        open(self.snd, 'wb').close()
        base = a.cfg

        def cfg():
            c = base()
            for v in c.values():
                if isinstance(v, dict) and 'sound' in v:
                    v['sound'] = self.snd
            return c
        self._base_cfg, a.cfg = base, cfg
        self.sub = FakeSub(a.store)

    def tearDown(self):
        self.srv.alarm_stop()
        self.sub.close()
        self.srv.cfg = self._base_cfg
        self.srv.ACK_WAIT = 2.5

    def wait_for(self, cond, what=''):
        import time as _t
        for _ in range(400):
            if cond():
                return
            _t.sleep(0.01)
        self.fail('timeout: ' + what)

    def pause(self, sec):
        import time as _t
        _t.sleep(sec)

    def test_event_goes_to_the_page_and_no_new_tab_opens(self):
        self.srv.alarm_start('x.oga', 'عنوان', 'متن', 'break_end')
        (name, d), = self.sub.events()
        self.assertEqual(name, 'alarm')
        self.assertEqual((d['title'], d['body'], d['sound']), ('عنوان', 'متن', '/api/sound/break_end'))
        self.assertEqual(d['gen'], self.srv.ALARM['gen'])
        self.assertEqual([c for c in self.spawned if c[0] == 'xdg-open'], [])

    def test_acked_page_keeps_the_sound_to_itself(self):
        self.srv.alarm_start('x.oga', 'a', 'b')
        self.srv.alarm_ack(self.srv.ALARM['gen'], '', True)
        self.clock.set(at(8) + 5000)                                  # خیلی بیشتر از ACK_WAIT
        self.pause(0.8)
        self.assertEqual(self.sounds, [])                            # سرور صدا نزد
        self.assertTrue(self.srv.ALARM['on'])

    def test_no_ack_hands_the_sound_to_the_server(self):
        self.srv.alarm_start('x.oga', 'a', 'b')
        self.clock.set(at(8) + 5000)                                  # ack نیامد و ACK_WAIT گذشت
        self.wait_for(lambda: self.sounds, 'server sound after ack timeout')
        self.assertTrue(self.srv.ALARM['on'])                        # overlay هنوز باز است

    def test_blocked_autoplay_hands_the_sound_over_at_once(self):
        self.srv.ACK_WAIT = 60                                        # بدون nack تا یک دقیقه صبر می‌کرد
        self.srv.alarm_start('x.oga', 'a', 'b')
        self.srv.alarm_ack(self.srv.ALARM['gen'], '', False)
        self.wait_for(lambda: self.sounds, 'server sound after nack')

    def test_stop_tells_every_page_with_the_ringing_gen(self):
        self.srv.alarm_start('x.oga', 'a', 'b')
        gen = self.srv.ALARM['gen']
        self.sub.events()
        self.srv.alarm_stop(gen)
        (name, d), = self.sub.events()
        self.assertEqual((name, d['gen']), ('alarm_stop', gen))
        self.assertFalse(self.srv.ALARM['on'])

    def test_stale_ack_is_ignored(self):
        self.srv.alarm_start('x.oga', 'a', 'b')
        self.srv.alarm_ack(self.srv.ALARM['gen'] - 1, '', True)
        self.assertFalse(self.srv.ALARM['acked'])

    def test_max_sec_closes_the_overlay_too(self):
        self.clock = Clock(self.srv, at(8))
        c = self.clock
        self.srv.alarm_start('x.oga', 'a', 'b')
        gen = self.srv.ALARM['gen']
        self.sub.events()
        self.srv.alarm_ack(gen, '', True)
        c.set(c.t * 1000 + 130000)                                    # بیشتر از max_sec=120
        self.wait_for(lambda: not self.srv.ALARM['on'], 'max_sec')
        self.assertIn(('alarm_stop', {'gen': gen}), self.sub.events())

    def test_page_that_stops_pinging_ends_the_alarm(self):
        self.clock = Clock(self.srv, at(8))
        c = self.clock
        self.srv.alarm_start('x.oga', 'a', 'b')
        gen = self.srv.ALARM['gen']
        self.srv.alarm_ack(gen, '', True)
        self.srv.alarm_ping(gen)
        c.set(c.t * 1000 + 10000)                                     # بیشتر از page_gone_sec
        self.wait_for(lambda: not self.srv.ALARM['on'], 'page gone')

    def test_simple_notice_goes_to_the_page_not_to_paplay(self):
        self.srv.notify('task_start', 'شروع تسک', 'ریاضی')
        (name, d), = self.sub.events()
        self.assertEqual((name, d['title'], d['body']), ('notice', 'شروع تسک', 'ریاضی'))
        self.srv.alarm_ack(None, d['id'], True)
        self.pause(0.7)
        self.assertEqual([c for c in self.spawned if c[0] == 'paplay'], [])
        self.assertTrue([c for c in self.spawned if c[0] == 'notify-send'])   # نوتیفِ دسکتاپ سر جایش

    def test_unacked_notice_falls_back_to_paplay(self):
        self.srv.notify('task_start', 'شروع تسک', 'ریاضی')
        self.wait_for(lambda: [c for c in self.spawned if c[0] == 'paplay'], 'paplay fallback')

    def test_notice_without_any_page_plays_at_once(self):
        self.sub.close()
        self.srv.notify('task_start', 'شروع تسک', 'ریاضی')
        self.assertTrue([c for c in self.spawned if c[0] == 'paplay'])

    def test_sound_file_only_serves_configured_sounds(self):
        self.assertTrue(self.srv.sound_file('task_end'))
        self.assertIsNone(self.srv.sound_file('grace_sec'))          # کلید صدا ندارد
        self.assertIsNone(self.srv.sound_file('nope'))


if __name__ == '__main__':
    unittest.main(verbosity=2)
