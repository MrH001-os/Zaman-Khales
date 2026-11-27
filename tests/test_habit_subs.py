"""زیرمتریکِ عادت‌ها: کلید flexVals در PUT /api/tasks پذیرفته می‌شود و با ذخیره‌ی تایمر گم نمی‌شود."""
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


class TestFlexVals(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='zk-hs-')
        self.port = free_port()
        self.url = 'http://127.0.0.1:%d' % self.port
        env = {'PATH': '/nonexistent', 'ZK_DATA_DIR': os.path.join(self.tmp, 'data'), 'ZK_PORT': str(self.port), 'ZK_PHONE_PORT': '0', 'HOME': self.tmp}
        self.proc = subprocess.Popen([sys.executable, os.path.join(ROOT, 'server.py')], env=env,
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(60):
            try:
                urllib.request.urlopen(self.url + '/api/state', timeout=1)
                break
            except OSError:
                time.sleep(0.1)
        else:
            self.fail('سرور بالا نیومد')

    def tearDown(self):
        self.proc.terminate()
        self.proc.wait(timeout=5)
        shutil.rmtree(self.tmp, ignore_errors=True)

    def put(self, path, body):
        req = urllib.request.Request(self.url + path, data=json.dumps(body).encode(), method='PUT',
                                     headers={'X-ZK': '1', 'Content-Type': 'application/json'})
        try:
            return urllib.request.urlopen(req, timeout=3).status
        except urllib.error.HTTPError as e:
            return e.code

    def state(self):
        return json.loads(urllib.request.urlopen(self.url + '/api/state', timeout=3).read())

    def test_flexvals_roundtrip_and_survives_timer_save(self):
        vals = {'8|2026-10-14': {'p': 2.5, 'r': 20}}
        self.assertEqual(self.put('/api/tasks', {'flexVals': vals}), 204)
        self.assertEqual(self.state().get('flexVals'), vals)
        # ذخیره‌ی تایمر (PUT /api/state) کلیدهای OWNED را بازنویسی نمی‌کند
        self.assertEqual(self.put('/api/state', {'segs': [], 'cur': None, 'sessions': [], 'groups': [], 'flexVals': {}}), 204)
        self.assertEqual(self.state().get('flexVals'), vals)

    def test_flexvals_must_be_a_dict(self):
        self.assertEqual(self.put('/api/tasks', {'flexVals': []}), 400)
        self.assertEqual(self.put('/api/tasks', {'flexVals': 'x'}), 400)


if __name__ == '__main__':
    unittest.main()
