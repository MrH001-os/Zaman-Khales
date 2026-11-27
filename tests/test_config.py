"""config.json همیشه کامل است: کلیدهای تازه به فایلِ موجود اضافه می‌شوند، مقدارهای کاربر دست‌نخورده می‌مانند."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('ZK_DATA_DIR', tempfile.mkdtemp())
from zk import config  # noqa: E402


class TestConfigSync(unittest.TestCase):
    def path(self):
        return os.path.join(tempfile.mkdtemp(), 'config.json')

    def test_first_run_writes_every_default(self):
        p = self.path()
        self.assertTrue(config.sync_cfg_file(p, config.DEFAULTS))
        self.assertEqual(json.load(open(p, encoding='utf-8')), config.DEFAULTS)

    def test_new_keys_are_added_but_user_values_and_extras_are_kept(self):
        p = self.path()
        user = {'long_run': {'work_min': 45}, 'alarm': {'max_sec': 30}, 'my_extra': 1}
        json.dump(user, open(p, 'w', encoding='utf-8'))
        self.assertTrue(config.sync_cfg_file(p, config.DEFAULTS))
        out = json.load(open(p, encoding='utf-8'))
        self.assertEqual(out['long_run']['work_min'], 45)                  # مقدارِ تو
        self.assertEqual(out['alarm']['max_sec'], 30)
        self.assertEqual(out['alarm']['page_gone_sec'], config.DEFAULTS['alarm']['page_gone_sec'])   # کلیدِ تازه
        self.assertEqual(out['long_run']['repeat_min'], config.DEFAULTS['long_run']['repeat_min'])
        self.assertIn('backup', out)
        self.assertEqual(out['my_extra'], 1)                               # کلیدِ ناشناسِ تو

    def test_complete_file_is_left_alone(self):
        p = self.path()
        config.sync_cfg_file(p, config.DEFAULTS)
        m = os.path.getmtime(p)
        self.assertFalse(config.sync_cfg_file(p, config.DEFAULTS))
        self.assertEqual(os.path.getmtime(p), m)

    def test_broken_file_is_not_overwritten(self):
        p = self.path()
        open(p, 'w', encoding='utf-8').write('{ not json')
        self.assertFalse(config.sync_cfg_file(p, config.DEFAULTS))
        self.assertEqual(open(p, encoding='utf-8').read(), '{ not json')

    def test_every_default_is_documented(self):
        doc = open(os.path.join(config.ROOT, 'docs', 'CONFIG.md'), encoding='utf-8').read()
        missing = []
        for k, v in config.DEFAULTS.items():
            if f'`{k}`' not in doc:
                missing.append(k)
            if isinstance(v, dict) and k not in ('long_run', 'task_start', 'task_end', 'break_end', 'flex_remind', 'counter_remind'):
                missing += [f'{k}.{s}' for s in v if f'`{s}`' not in doc]
        self.assertEqual(missing, [], 'کلیدهایی که در docs/CONFIG.md توضیح داده نشده‌اند')


if __name__ == '__main__':
    unittest.main()
