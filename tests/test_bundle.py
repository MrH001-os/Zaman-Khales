"""web/js/index/ است که توی سورس چند تکه است ولی سرور به‌صورت یک اسکریپت (یک IIFE) تحویل می‌ده.
این تست‌ها نگه می‌دارن که تقسیم، کد رو نشکسته باشه."""
import os
import re
import subprocess
import tempfile
import unittest

from test_server_alarm import load_server

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PARTS_DIR = os.path.join(ROOT, 'web', 'js', 'index')


def node_check(code):
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
        f.write(code)
    try:
        return subprocess.run(['node', '--check', f.name], capture_output=True, text=True)
    finally:
        os.unlink(f.name)


class TestIndexBundle(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = load_server()
        cls.parts = sorted(n for n in os.listdir(PARTS_DIR) if n.endswith('.js'))

    def test_route_serves_the_bundle(self):
        self.assertEqual(self.srv.PAGES['/index.js'], 'js/index/')

    def test_parts_are_numbered_and_boot_comes_first(self):
        self.assertEqual(self.parts[0], '00-boot.js')
        for n in self.parts:
            self.assertRegex(n, r'^\d\d-[a-z0-9\-]+\.js$')

    def test_bundle_is_valid_javascript(self):
        r = node_check(self.srv.read_web('js/index/'))
        self.assertEqual(r.returncode, 0, r.stderr)

    def test_each_part_is_valid_inside_a_function(self):
        """یعنی هیچ تکه‌ای وسط یک تابع/بلاک بریده نشده."""
        for n in self.parts[1:]:
            with self.subTest(part=n):
                with open(os.path.join(PARTS_DIR, n), encoding='utf-8') as f:
                    r = node_check('(function(){\n' + f.read() + '\n})();')
                self.assertEqual(r.returncode, 0, r.stderr)

    def test_state_placeholder_survives_exactly_once(self):
        self.assertEqual(self.srv.read_web('js/index/').count('/*__ZK_STATE__*/null'), 1)

    def test_everything_runs_in_one_shared_scope(self):
        code = self.srv.read_web('js/index/')
        self.assertEqual(len(re.findall(r'^\(function \(\) \{$', code, re.M)), 1)
        self.assertTrue(code.rstrip().endswith('})();'))


ZK_DIR = os.path.join(ROOT, 'web', 'js', 'zk')


class TestZkBundle(unittest.TestCase):
    """/zk.js از تکه‌های web/js/zk/ ساخته می‌شود (ترتیبِ نام = ترتیبِ اجرا؛ همه توی یک IIFE با پارامتر g)."""

    @classmethod
    def setUpClass(cls):
        cls.srv = load_server()
        cls.parts = sorted(n for n in os.listdir(ZK_DIR) if n.endswith('.js'))

    def test_route_serves_the_bundle(self):
        self.assertEqual(self.srv.PAGES['/zk.js'], 'js/zk/')

    def test_parts_are_numbered_header_first_export_last(self):
        for n in self.parts:
            self.assertRegex(n, r'^\d\d-[a-z0-9\-]+\.js$')
        self.assertEqual(self.parts[0], '00-header.js')
        self.assertEqual(self.parts[1], '01-core.js')
        self.assertEqual(self.parts[-1], '99-export.js')

    def test_bundle_is_valid_javascript(self):
        r = node_check(self.srv.read_web('js/zk/'))
        self.assertEqual(r.returncode, 0, r.stderr)

    def test_each_part_is_valid_inside_the_wrapper(self):
        """یعنی هیچ تکه‌ای وسط یک تابع/بلاک بریده نشده."""
        for n in self.parts[1:]:
            with self.subTest(part=n):
                with open(os.path.join(ZK_DIR, n), encoding='utf-8') as f:
                    r = node_check('(function(g){\nvar ZK = {};\n' + f.read() + '\n})(globalThis);')
                self.assertEqual(r.returncode, 0, r.stderr)

    def test_single_iife_and_node_export_survive(self):
        code = self.srv.read_web('js/zk/')
        self.assertEqual(len(re.findall(r'^\(function \(g\) \{$', code, re.M)), 1)
        self.assertTrue(code.rstrip().endswith('})(typeof window !== "undefined" ? window : globalThis);'))
        self.assertIn('g.ZK = ZK;', code)
        self.assertIn('module.exports = ZK', code)

    def test_every_part_is_registered_by_name_only_once(self):
        """هر اسم ZK.xxx = ... فقط یک‌بار تعریف می‌شود (تکه‌ی تکراری/جابه‌جاشده را می‌گیرد)."""
        code = self.srv.read_web('js/zk/')
        names = re.findall(r'^\s*ZK\.(\w+) = ', code, re.M)
        dups = sorted({n for n in names if names.count(n) > 1})
        self.assertEqual(dups, [])


CSS_DIR = os.path.join(ROOT, 'web', 'css', 'index')


class TestIndexCssBundle(unittest.TestCase):
    """/index.css هم از تکه‌های web/css/index/ ساخته می‌شود (ترتیبِ نام = ترتیبِ cascade)."""

    @classmethod
    def setUpClass(cls):
        cls.srv = load_server()
        cls.parts = sorted(n for n in os.listdir(CSS_DIR) if n.endswith('.css'))

    def test_route_serves_the_bundle(self):
        self.assertEqual(self.srv.PAGES['/index.css'], 'css/index/')

    def test_parts_are_numbered(self):
        self.assertTrue(self.parts)
        for n in self.parts:
            self.assertRegex(n, r'^\d\d-[a-z0-9\-]+\.css$')

    def test_each_part_has_balanced_braces(self):
        """یعنی هیچ تکه‌ای وسط یک قاعده/@media بریده نشده."""
        for n in self.parts:
            with self.subTest(part=n):
                with open(os.path.join(CSS_DIR, n), encoding='utf-8') as f:
                    t = f.read()
                self.assertEqual(t.count('{'), t.count('}'))

    def test_bundle_is_concatenation_in_name_order(self):
        want = ''
        for n in self.parts:
            with open(os.path.join(CSS_DIR, n), encoding='utf-8') as f:
                want += f.read()
        self.assertEqual(self.srv.read_web('css/index/'), want)


if __name__ == '__main__':
    unittest.main()
