"""docs/GUIDE.md نباید کهنه بشه: هر فایل یا تابعی که اون‌جا اسم برده شده باید هنوز وجود داشته باشه."""
import glob
import os
import re
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GUIDE = open(os.path.join(ROOT, 'docs', 'GUIDE.md'), encoding='utf-8').read()
TOKENS = re.findall(r'`([^`\n]+)`', GUIDE)
CODE = ''.join(open(p, encoding='utf-8').read()
               for p in [os.path.join(ROOT, 'server.py')] + glob.glob(os.path.join(ROOT, 'zk', '*.py'))
               + glob.glob(os.path.join(ROOT, 'web', 'js', '**', '*.js'), recursive=True))
SEARCH = ('', 'zk', 'web/js', 'web/css', 'web/pages', 'scripts', 'tests', 'docs')


def exists(name):
    return any(os.path.exists(os.path.join(ROOT, d, name)) for d in SEARCH)


class TestGuideIsFresh(unittest.TestCase):
    def test_mentioned_files_exist(self):
        files = [t for t in TOKENS if re.fullmatch(r'[\w./\-]+\.(py|js|css|html|sh|md|json|db)', t)]
        self.assertGreater(len(files), 15)
        # نادیده: داده‌ی زمان اجرا (data/...)، آدرس‌های URL (/index.js) و نمونه‌های جانشین (NN-name، X)
        skip = lambda f: (f in ('config.json', 'data.db') or f.startswith(('data/', '/'))
                          or re.search(r'NN-|/X\.', f))
        missing = [f for f in files if not skip(f) and not exists(f)]
        self.assertEqual(missing, [])

    def test_mentioned_functions_exist(self):
        funcs = {m.group(1) for t in TOKENS for m in [re.fullmatch(r'(\w+)\(\)', t)] if m}
        self.assertGreater(len(funcs), 8)
        missing = [f for f in sorted(funcs)
                   if not re.search(r'(def|function) %s\b' % re.escape(f), CODE)]
        self.assertEqual(missing, [])

    def test_owned_keys_match_server(self):
        m = re.search(r"OWNED = \(([^)]*)\)", open(os.path.join(ROOT, 'zk', 'handler.py'), encoding='utf-8').read())
        server_keys = set(re.findall(r"'(\w+)'", m.group(1)))
        line = [t for t in TOKENS if t.startswith('tasks rules')][0]
        self.assertEqual(set(line.split()), server_keys)


if __name__ == '__main__':
    unittest.main()
