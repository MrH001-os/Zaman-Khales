"""ذهن‌خوان: ذخیره/خواندن، اعتبارسنجی، و مسیرهای HTTP (فقط Host محلی + هدر X-ZK)."""
import json
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

from test_server_alarm import load_server


class TestZehnStore(unittest.TestCase):
    def setUp(self):
        self.srv = load_server()

    def test_empty_by_default(self):
        d = self.srv.zn_get()
        self.assertEqual(d['thoughts'], [])
        self.assertEqual(set(d['goals']), {'focus', 'today', 'week', 'months'})

    def test_roundtrip_and_cleaning(self):
        body = {'goals': {'focus': 'ارشد', 'today': 'x', 'junk': 'نباید بماند'},
                'thoughts': [{'id': 1, 'text': 'فکر', 'ts': 5, 'done': 1, 'star': 0, 'evil': 1}]}
        self.assertEqual(self.srv.zn_put(body), (200, {'ok': True}))
        d = self.srv.zn_get()
        self.assertEqual(d['goals'], {'focus': 'ارشد', 'today': 'x', 'week': '', 'months': ''})
        self.assertEqual(d['thoughts'], [{'id': 1, 'text': 'فکر', 'ts': 5, 'done': True, 'star': False}])

    def test_validation(self):
        bad = [[], {'goals': [], 'thoughts': []}, {'goals': {'focus': 3}}, {'thoughts': [{'text': 1, 'ts': 1}]},
               {'thoughts': [{'text': 'a'}]}, {'thoughts': ['a']},
               {'goals': {'focus': 'x' * (self.srv.ZN_MAX_TEXT + 1)}}]
        for b in bad:
            self.assertEqual(self.srv.zn_put(b)[0], 400, b)
        self.assertEqual(self.srv.zn_get()['thoughts'], [])        # هیچ‌کدام ذخیره نشد

    def test_duplicate_ids_made_unique(self):
        t = [{'id': 7, 'text': 'a', 'ts': 1}, {'id': 7, 'text': 'b', 'ts': 2}]
        self.srv.zn_put({'thoughts': t})
        self.assertEqual(len({x['id'] for x in self.srv.zn_get()['thoughts']}), 2)


class TestZehnHttp(unittest.TestCase):
    def setUp(self):
        self.srv = load_server()
        self.httpd = ThreadingHTTPServer(('127.0.0.1', 0), self.srv.H)
        self.port = self.httpd.server_address[1]
        self.srv.PORT = self.port
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.base = 'http://127.0.0.1:%d' % self.port

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()

    def put(self, obj, headers=None):
        h = {'X-ZK': '1'} if headers is None else headers
        req = urllib.request.Request(self.base + '/api/zehn', data=json.dumps(obj).encode(), method='PUT', headers=h)
        try:
            return urllib.request.urlopen(req).status
        except urllib.error.HTTPError as e:
            return e.code

    def test_put_get(self):
        self.assertEqual(self.put({'goals': {'focus': 'سلام'}, 'thoughts': []}), 200)
        d = json.load(urllib.request.urlopen(self.base + '/api/zehn'))
        self.assertEqual(d['goals']['focus'], 'سلام')

    def test_write_needs_header_and_bad_body(self):
        self.assertEqual(self.put({'thoughts': []}, headers={}), 403)
        self.assertEqual(self.put([1]), 400)

    def test_page_is_served(self):
        for p in ('/zehn', '/zehn.js', '/zehn.css'):
            self.assertEqual(urllib.request.urlopen(self.base + p).status, 200, p)


if __name__ == '__main__':
    unittest.main()
