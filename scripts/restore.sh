#!/usr/bin/env bash
# bash scripts/restore.sh      -> list the newest backups
# bash scripts/restore.sh FILE.db -> restore it (the current data is kept as data.db.before-restore-<time>)
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATA="${ZK_DATA_DIR:-$ROOT/data}"
BK="${ZK_BACKUPS:-$DATA/backups}"
if [ -z "$1" ]; then
  ls -1t "$BK"/zaman-*.db 2>/dev/null | head -40
  echo; echo "برای بازیابی: bash scripts/restore.sh <مسیر فایل>"; exit 0
fi
[ -f "$1" ] || { echo "فایل پیدا نشد: $1"; exit 1; }
python3 - "$1" <<'PY' || { echo "این فایل بکاپ سالمی نیست؛ چیزی تغییر نکرد."; exit 1; }
import sqlite3, sys, json
c = sqlite3.connect(sys.argv[1])
assert c.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
json.loads(c.execute("SELECT v FROM kv WHERE k='state'").fetchone()[0])
PY
systemctl --user stop zaman-khales.service
cp "$DATA/data.db" "$DATA/data.db.before-restore-$(date +%Y%m%d-%H%M%S)"
cp "$1" "$DATA/data.db"; rm -f "$DATA/data.db-wal" "$DATA/data.db-shm"
systemctl --user start zaman-khales.service
echo "بازیابی شد: $1"
