#!/usr/bin/env python3
"""زمان خالص: local service. Serves the UI, stores state in SQLite, fires desktop alarms.
کد اصلی توی پکیج zk/ است؛ این فایل فقط بالا می‌آورد (اجرا: python3 server.py)."""
import json
import threading
import time
from http.server import ThreadingHTTPServer

from zk import store
from zk.alarms import alarm_loop
from zk.backup import backup_loop
from zk.config import PORT
from zk.handler import H
from zk import phone

if __name__ == '__main__':
    try:
        store.STATE = json.loads(store.get_state())
    except ValueError:
        store.STATE = None
    store.DIRTY = time.time() if store.STATE else 0     # take one backup after every service start
    threading.Thread(target=alarm_loop, daemon=True).start()
    threading.Thread(target=backup_loop, daemon=True).start()
    phone.start()      # کنترلِ گوشی روی وای‌فای (پورتِ جدا؛ اگه خاموش باشد کاری نمی‌کند)
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
