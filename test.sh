#!/usr/bin/env bash
# همه‌ی تست‌ها: bash test.sh
set -e
cd "$(dirname "$0")"
python3 -m unittest discover -s tests 2>&1 | tail -n 4
for f in web/js/*.js; do node --check "$f"; done && echo "JS syntax OK"
