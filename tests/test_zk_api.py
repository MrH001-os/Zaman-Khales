"""قراردادِ رفتاریِ web/js/zk.js (شیء سراسری ZK).

zk.js توی سورس چند تکه است (web/js/zk/) و سرور به‌صورت یک فایل تحویل می‌دهد. چون کلِ ابزار روی ZK سوار است،
این تست مطمئن می‌شود تقسیم/تغییر چیزی را نشکسته:

  - `tests/zk_probe.js` همه‌ی توابع ZK را با ورودی ثابت (و fetch/EventSource ساختگی برای put/live) اجرا می‌کند؛
  - خروجی با `tests/fixtures/zk_golden.json` مقایسه می‌شود (TZ ثابت، Date.now ثابت)؛
  - فهرستِ API (اسم و نوعِ هر `ZK.*`) هم جدا چک می‌شود، تا هیچ تابعی بی‌صدا گم نشود.

اگر عمداً رفتاری را عوض کردی، fixture را بازتولید کن و diff را با چشم ببین:

    python3 tests/test_zk_api.py --update
"""
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from test_server_alarm import load_server  # noqa: E402  (سرور با ZK_DATA_DIR موقت)

PROBE = os.path.join(HERE, 'zk_probe.js')
GOLDEN = os.path.join(HERE, 'fixtures', 'zk_golden.json')


def run_probe(bundle_text):
    """bundle را در یک فایل موقت می‌نویسد، پروب را با TZ ثابت اجرا می‌کند و JSON را برمی‌گرداند."""
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'zk.js')
        with open(p, 'w', encoding='utf-8') as f:
            f.write(bundle_text)
        env = dict(os.environ, TZ='Asia/Tehran')
        r = subprocess.run(['node', PROBE, p], capture_output=True, text=True, timeout=120, env=env)
    if r.returncode != 0:
        raise AssertionError('probe failed: ' + r.stderr[:600])
    return json.loads(r.stdout)


class TestZkContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = load_server()
        cls.got = run_probe(cls.srv.read_web('js/zk/'))
        with open(GOLDEN, encoding='utf-8') as f:
            cls.want = json.load(f)
            # بخش «برنامه با AI» حذف شده
            def strip(x):
                if isinstance(x, dict):
                    return {k: strip(v) for k, v in x.items() if k not in ('aiPack', 'aiParse', 'AI_SCHEMA')}
                if isinstance(x, list):
                    return [strip(v) for v in x if not (isinstance(v, str) and v.split(':')[0] in ('aiPack', 'aiParse', 'AI_SCHEMA'))]
                return x
            cls.want = strip(cls.want)
            cls.got = strip(cls.got)

    def test_public_api_is_unchanged(self):
        self.assertEqual(self.got['api'], self.want['api'])

    def test_no_probe_section_threw(self):
        threw = [k for k, v in self.got.items() if isinstance(v, dict) and 'threw' in v]
        self.assertEqual(threw, [])

    def test_every_section_matches_golden(self):
        self.assertEqual(sorted(self.got), sorted(self.want))
        for k in sorted(self.want):
            with self.subTest(section=k):
                self.assertEqual(self.got[k], self.want[k])

    def test_probe_touches_every_api_name(self):
        """اگر تابع تازه به ZK اضافه شد، باید توی پروب هم بیاید (وگرنه بی‌پوشش می‌ماند)."""
        with open(PROBE, encoding='utf-8') as f:
            src = f.read()
        names = [a.split(':')[0] for a in self.want['api']]
        missing = [n for n in names if 'ZK.' + n not in src]
        self.assertEqual(missing, [])


if __name__ == '__main__':
    if '--update' in sys.argv:
        out = run_probe(load_server().read_web('js/zk/'))
        with open(GOLDEN, 'w', encoding='utf-8') as f:
            json.dump(out, f, ensure_ascii=False, indent=1)
            f.write('\n')
        print('updated', GOLDEN)
    else:
        unittest.main()
