#!/usr/bin/env bash
set -euo pipefail
export DISPLAY=:99
rm -f /tmp/gestao-demo.mp4 /tmp/gestao-demo.png
Xvfb :99 -screen 0 1280x900x24 >/tmp/gestao-xvfb.log 2>&1 &
XVFB_PID=$!
cleanup() {
  kill "$CHROME_PID" "$XVFB_PID" 2>/dev/null || true
}
trap cleanup EXIT
sleep 1
rm -rf /tmp/gestao-demo-profile
chromium --no-sandbox --disable-gpu --disable-dev-shm-usage --disable-extensions --user-data-dir=/tmp/gestao-demo-profile --window-size=1280,900 --kiosk "http://127.0.0.1:3000/sistema-original.html" >/tmp/gestao-chromium.log 2>&1 &
CHROME_PID=$!
sleep 5
ffmpeg -y -f x11grab -video_size 1280x900 -i :99.0 -frames:v 1 /tmp/gestao-demo.png >/tmp/gestao-ffmpeg.log 2>&1
