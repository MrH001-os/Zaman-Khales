"""دفتر معنویت: چند عکس برای هر یادداشت، سازگاری با ستونِ قدیمیِ image و پاک‌شدنِ فایل‌ها."""
import base64, os, struct, unittest, zlib

from test_server_alarm import load_server


def png(c):
    def ch(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return 'data:image/png;base64,' + base64.b64encode(
        b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0))
        + ch(b'IDAT', zlib.compress(b'\x00' + bytes(c))) + ch(b'IEND', b'')).decode()


class TestSpiritImages(unittest.TestCase):
    def setUp(self):
        self.srv = load_server()

    def files(self):
        return set(os.listdir(self.srv.SPIRIT_DIR))

    def test_multi_keep_remove_delete(self):
        code, r = self.srv.sp_write('POST', None, {'text': 'a', 'images': [png((1, 2, 3)), png((4, 5, 6))]})
        self.assertEqual((code, len(r['images'])), (201, 2))
        self.assertEqual(r['image_url'], r['images'][0])
        self.assertEqual(len(self.files()), 2)
        code, r2 = self.srv.sp_write('PUT', r['id'], {'images': [r['images'][1], png((7, 8, 9))]})   # یکی بماند، یکی تازه
        self.assertEqual((code, len(r2['images'])), (200, 2))
        self.assertEqual(r2['images'][0], r['images'][1])
        self.assertEqual(len(self.files()), 2)                      # عکسِ برداشته‌شده پاک شد
        self.assertEqual(self.srv.sp_write('PUT', r['id'], {'text': 'b'})[1]['images'], r2['images'])   # بدون images = دست‌نخورده
        self.assertEqual(self.srv.sp_write('PUT', r['id'], {'images': ['/spirit/img/' + '0' * 32 + '.png']})[1]['images'], [])  # نامِ ناشناس نگه داشته نمی‌شود
        self.assertEqual(self.files(), set())
        self.srv.sp_write('PUT', r['id'], {'images': [png((1, 1, 1))]})
        self.srv.sp_write('DELETE', r['id'], {})
        self.assertEqual(self.files(), set())

    def test_legacy_and_validation(self):
        code, r = self.srv.sp_write('POST', None, {'image': png((9, 9, 9))})      # قالبِ قدیمیِ تک‌عکس
        self.assertEqual((code, len(r['images'])), (201, 1))
        self.assertEqual(self.srv.sp_write('PUT', r['id'], {'image': ''})[1]['images'], [])
        self.assertEqual(self.files(), set())
        with self.assertRaises(ValueError):
            self.srv.sp_write('POST', None, {'text': 'x', 'images': [png((1, 1, 1)), 'data:image/png;base64,AAAA']})
        self.assertEqual(self.files(), set())                       # نیمه‌کاره پاک شد
        with self.assertRaises(ValueError):
            self.srv.sp_write('POST', None, {'text': 'x', 'images': [png((1, 1, 1))] * 13})


if __name__ == '__main__':
    unittest.main()
