"""اتصال SQLite و ساخت جدول‌ها (kv)."""
import sqlite3, threading
from .config import DB

# RLock: do_PUT holds it across read-merge-write and put_state() takes it again
lock = threading.RLock()
conn = sqlite3.connect(DB, check_same_thread=False)
conn.execute('CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL, updated INTEGER NOT NULL)')
conn.commit()
