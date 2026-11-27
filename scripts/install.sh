#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"   # ریشه‌ی پروژه (این فایل توی scripts/ است)
PY="$(command -v python3)" || { echo "python3 نصب نیست: sudo apt install python3"; exit 1; }
for c in xdg-open notify-send paplay; do
  command -v "$c" >/dev/null || echo "هشدار: $c نصب نیست؛ بدون اون الارم/نوتیف کار نمی‌کنه (sudo apt install xdg-utils libnotify-bin pulseaudio-utils)"
done
mkdir -p ~/.config/systemd/user ~/.local/share/applications
# systemd: «%» توی مسیر معنی خاص داره و فاصله باید داخل کوتیشن باشه
PY_U="${PY//%/%%}"; DIR_U="${DIR//%/%%}"

cat > ~/.config/systemd/user/zaman-khales.service <<UNIT
[Unit]
Description=Zaman Khales (local study timer)
# بعد از بالا اومدن محیط گرافیکی استارت بشه تا DISPLAY/WAYLAND_DISPLAY (برای xdg-open) و
# نوتیف/صدا توی محیط سرویس باشن
After=graphical-session.target
PartOf=graphical-session.target

[Service]
ExecStart="$PY_U" "$DIR_U/server.py"
Restart=always
RestartSec=2

[Install]
WantedBy=graphical-session.target
UNIT

cat > ~/.local/share/applications/zaman-khales.desktop <<DESK
[Desktop Entry]
Type=Application
Name=زمان خالص
Exec=xdg-open http://127.0.0.1:8765
Icon=appointment-soon
Categories=Utility;
DESK

systemctl --user daemon-reload
# محیط گرافیکی جلسه‌ی فعلی رو به systemd بده (اگه از داخل دسکتاپ اجرا شده)
systemctl --user import-environment DISPLAY WAYLAND_DISPLAY XAUTHORITY XDG_CURRENT_DESKTOP 2>/dev/null || true
systemctl --user enable zaman-khales.service
systemctl --user restart zaman-khales.service
echo "آماده است: http://127.0.0.1:8765  (داده‌ها: $DIR/data/data.db)"
