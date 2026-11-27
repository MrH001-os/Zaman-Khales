"""اتصال SQLite و ساخت جدول‌ها (kv، spirit، journal)."""
import sqlite3, threading
from .config import DB

# RLock: do_PUT holds it across read-merge-write and put_state() takes it again
lock = threading.RLock()
conn = sqlite3.connect(DB, check_same_thread=False)
conn.execute('CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL, updated INTEGER NOT NULL)')
conn.commit()
# معنویت: دفتر مطالعه‌ی شعر و متن (جدول کنار بقیه‌ی داده‌ها؛ بکاپ خودکار هم شاملش می‌شه). عکس‌ها در پوشه‌ی spirit کنار دیتابیس
conn.execute("""CREATE TABLE IF NOT EXISTS spirit(
    id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, author TEXT DEFAULT '', source TEXT DEFAULT '',
    text TEXT DEFAULT '', reflection TEXT DEFAULT '', image TEXT DEFAULT '', created_at TEXT, updated_at TEXT)""")
if 'images' not in [r[1] for r in conn.execute('PRAGMA table_info(spirit)')]:
    conn.execute("ALTER TABLE spirit ADD COLUMN images TEXT DEFAULT ''")   # فهرست عکس‌ها (JSON)؛ خالی = فقط ستون قدیمیِ image
conn.execute('CREATE INDEX IF NOT EXISTS idx_spirit_day ON spirit(day)')
conn.commit()
# جورنال روزانه: برای هر روز یک متن (کلید = تاریخ میلادی YYYY-MM-DD به وقت محلی)
conn.execute('''CREATE TABLE IF NOT EXISTS journal(
    day TEXT PRIMARY KEY, text TEXT NOT NULL, created_at TEXT, updated_at TEXT)''')
if 'mood' not in [r[1] for r in conn.execute('PRAGMA table_info(journal)')]:
    conn.execute('ALTER TABLE journal ADD COLUMN mood INTEGER')     # نمره‌ی حال و هوا ۱ تا ۵ (NULL = ثبت نشده)
conn.commit()
