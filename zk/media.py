"""تصویر زمینه‌ی تم و فهرست موسیقی."""
import glob, os, time
from . import store
from .config import BG_DIR, MUSIC_DIR, MUSIC_TYPES
from .db import lock

# ---------------- theme background images ----------------
# نوع فایل از روی بایت‌های اول تشخیص داده می‌شه، نه از اسم یا Content-Type
def _img_ext(b):
    if b[:3] == b'\xff\xd8\xff':
        return 'jpg'
    if b[:8] == b'\x89PNG\r\n\x1a\n':
        return 'png'
    if b[:4] == b'RIFF' and b[8:12] == b'WEBP':
        return 'webp'
    return None

# تصویرهای بی‌استفاده (نه در تم انتخابی/ساخته‌شده) و قدیمی‌تر از ۲۴ ساعت پاک می‌شن
def bg_prune():
    with lock:
        th = (store.STATE or {}).get('theme') or {}
    used = {t.get('img') for t in (th.get('custom') or []) if isinstance(t, dict)}
    for f in glob.glob(os.path.join(BG_DIR, '*')):
        try:
            if os.path.basename(f) not in used and time.time() - os.path.getmtime(f) > 86400:
                os.remove(f)
        except OSError:
            pass

# ---------------- music ----------------
# فهرست آهنگ‌ها (فقط فایل‌های مستقیمِ پوشه با پسوند مجاز)؛ مسیر پخش فقط از روی همین فهرست باز می‌شه، پس path traversal ممکن نیست
def music_list():
    out = []
    try:
        for n in os.listdir(MUSIC_DIR):
            if '.' in n and n.rsplit('.', 1)[-1].lower() in MUSIC_TYPES and os.path.isfile(os.path.join(MUSIC_DIR, n)):
                out.append(n)
    except OSError:
        pass
    return sorted(out, key=str.lower)
