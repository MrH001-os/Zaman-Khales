"""پارتی بین دو پیاده‌سازیِ موتور قاعده‌های منعطف.

قاعده‌های «بلوک‌ها و عادت‌های منعطف» دو بار نوشته شده:

  - `zk/flex.py::_flex_for` / `_flex_target`  → پایتون، برای آلارم‌ها
  - `ZK.flexFor` / `ZK.flexTarget` (تکه‌ی web/js/zk/09-flex.js) → جاوااسکریپت، برای رابط کاربری

این تست fixtureهای تصادفیِ ثابت (seed=7) را از هر دو رد می‌کند و ثابت می‌کند
جواب‌ها یکی است. اگر روزی یکی از دو طرف تغییر کند و دیگری نه، اینجا می‌شکند.

اجرا:  python3 -m unittest discover -s tests   (یا: bash test.sh)
"""
import datetime
import json
import os
import subprocess
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SERVER = os.path.join(ROOT, 'server.py')
NODE = 'zk_flex_parity.js'

sys_path_added = False
import sys
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)
    sys_path_added = True

from test_server_alarm import load_server  # noqa: E402  (همان بارگذاریِ سرور، با ZK_DATA_DIR موقت)


def make_rules():
    """۴۰ قاعده‌ی تصادفی با seed ثابت: هم تست پایدار است، هم پوشش خوب."""
    import random
    rnd = random.Random(7)
    rules = []
    for i in range(40):
        f = {
            'id': rnd.randint(1, 5),                 # چند نسخه‌ی هم‌id (ویرایش‌ها)
            'label': 'L%02d' % i,
            'type': rnd.choice(['block', 'habit']),
            'days': [rnd.randint(0, 1) for _ in range(7)],
            'count': rnd.randint(1, 4),
            'len': rnd.choice([0, 30, 45, 60, 90]),
        }
        if rnd.random() < 0.5:
            f['from'] = '2026-10-%02d' % rnd.randint(1, 20)
        if rnd.random() < 0.5:
            f['until'] = '2026-10-%02d' % rnd.randint(1, 28)
        rules.append(f)
    return rules


DAYS = ['2026-10-%02d' % d for d in range(1, 29)]


class TestFlexParity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = load_server()
        cls.rules = make_rules()
        cls.py = cls._python_side()
        cls.js = cls._javascript_side()

    # ---------- دو طرف ----------
    @classmethod
    def _python_side(cls):
        out = {'for': {}, 'target': {}}
        for d in DAYS:
            wd = (datetime.date.fromisoformat(d).weekday() + 2) % 7
            out['for'][d] = sorted(
                [f['id'], f['label']] for f in cls.srv._flex_for(cls.rules, d, wd))
        for f in cls.rules:
            out['target'][f['label']] = cls.srv._flex_target(f)
        return out

    @classmethod
    def _javascript_side(cls):
        # zk.js توی سورس تکه‌تکه است (web/js/zk/)؛ همان bundle ای که سرور می‌دهد را برای node می‌نویسیم
        bundle = os.path.join(HERE, '_parity_zk.js')
        with open(bundle, 'w', encoding='utf-8') as fh:
            fh.write(cls.srv.read_web('js/zk/'))
        script = (
            "var ZK = require(%r);"
            "var fx = JSON.parse(require('fs').readFileSync(process.argv[1], 'utf8'));"
            "var out = {for: {}, target: {}};"
            "fx.days.forEach(function (d) {"
            "  var st = {flex: fx.rules};"
            "  out.for[d] = ZK.flexFor(st, d).map(function (f) { return [f.id, f.label]; })"
            "    .sort(function (a, b) { return a[0] - b[0] || (a[1] < b[1] ? -1 : 1); });"
            "});"
            "fx.rules.forEach(function (f) { out.target[f.label] = ZK.flexTarget(f); });"
            "console.log(JSON.stringify(out));"
        ) % (bundle,)
        tmp = os.path.join(HERE, '_parity_fixture.json')
        with open(tmp, 'w', encoding='utf-8') as fh:
            json.dump({'days': DAYS, 'rules': cls.rules}, fh)
        try:
            r = subprocess.run(['node', '-e', script, tmp],
                               capture_output=True, text=True, timeout=60)
            if r.returncode != 0:
                raise AssertionError('node failed: %s' % r.stderr[:400])
            return json.loads(r.stdout)
        finally:
            os.remove(tmp)
            os.remove(bundle)

    # ---------- تست‌ها ----------
    def test_flex_for_agrees_on_every_day(self):
        for d in DAYS:
            self.assertEqual(self.js['for'][d], self.py['for'][d],
                             'flexFor disagrees on %s' % d)

    def test_flex_target_agrees_on_every_rule(self):
        for f in self.rules:
            k = f['label']
            self.assertEqual(self.js['target'][k], self.py['target'][k],
                             'flexTarget disagrees on %s (type=%s count=%s len=%s)'
                             % (k, f['type'], f['count'], f['len']))


if __name__ == '__main__':
    unittest.main(verbosity=2)
