#!/bin/bash
# Boots a simulator, opens each screen of the app in demo mode (sample plans,
# clock pinned to 6:02 AM, nothing saved) and saves light and dark screenshots.
#   tools/screenshots.sh path/to/Runway.app out-dir
set -euo pipefail
APP="$1"
OUT="$2"
BUNDLE="fyi.vaak.runway"
mkdir -p "$OUT"

RUNTIME=$(xcrun simctl list runtimes -j | python3 -c '
import json, sys
runtimes = [r for r in json.load(sys.stdin)["runtimes"] if r.get("platform") == "iOS" and r.get("isAvailable")]
runtimes.sort(key=lambda r: [int(p) for p in r["version"].split(".")])
print(runtimes[-1]["identifier"])')
DEVICE=$(xcrun simctl list devicetypes -j | python3 -c '
import json, sys
types = {t["name"]: t["identifier"] for t in json.load(sys.stdin)["devicetypes"]}
for name in ["iPhone 17 Pro", "iPhone 16 Pro", "iPhone 15 Pro"]:
    if name in types:
        print(types[name]); break
else:
    print(next(i for n, i in types.items() if n.startswith("iPhone")))')
echo "Runtime $RUNTIME, device $DEVICE"

UDID=$(xcrun simctl create "Runway Screenshots" "$DEVICE" "$RUNTIME")
trap 'xcrun simctl shutdown "$UDID" >/dev/null 2>&1 || true; xcrun simctl delete "$UDID" >/dev/null 2>&1 || true' EXIT
xcrun simctl boot "$UDID"
xcrun simctl bootstatus "$UDID" -b > /dev/null
xcrun simctl status_bar "$UDID" override --time "6:02" --batteryState charged --batteryLevel 100 \
  --cellularMode active --cellularBars 4 --wifiBars 3 --dataNetwork wifi
xcrun simctl install "$UDID" "$APP"

shoot() { # appearance screen [extra args...]
  local appearance="$1" screen="$2" file
  shift 2
  file="$OUT/$appearance-$screen.png"
  xcrun simctl launch --terminate-running-process "$UDID" "$BUNDLE" -RunwayDemo YES -RunwayScreen "$screen" "$@" > /dev/null
  sleep 6
  # A blank frame (app still launching on a slow CI machine) compresses to almost nothing.
  for attempt in 1 2 3 4; do
    xcrun simctl io "$UDID" screenshot --type=png "$file" > /dev/null 2>&1
    [ "$(stat -f%z "$file")" -gt 120000 ] && break
    echo "  $appearance-$screen looked blank, waiting"
    sleep 4
  done
  echo "saved $appearance-$screen ($(stat -f%z "$file") bytes)"
}

# Warm-up launch so the first real screenshot isn't caught mid-launch.
xcrun simctl launch "$UDID" "$BUNDLE" -RunwayDemo YES > /dev/null
sleep 8

for appearance in light dark; do
  xcrun simctl ui "$UDID" appearance "$appearance"
  shoot "$appearance" home
  shoot "$appearance" empty
  shoot "$appearance" plan
  shoot "$appearance" capture -RunwayDemoTranscript "Dentist at 8 tomorrow at Bright Smile, it's 20 minutes away"
  shoot "$appearance" edit
  shoot "$appearance" duration
  shoot "$appearance" settings
  shoot "$appearance" welcome
done

# Small JPEG copies in the log too, in case the artifact can't be fetched.
for f in "$OUT"/*.png; do
  name=$(basename "$f" .png)
  sips -Z 900 -s format jpeg -s formatOptions 70 "$f" --out "/tmp/$name.jpg" > /dev/null
  echo "=====BEGIN $name====="
  base64 -i "/tmp/$name.jpg" -b 100
  echo "=====END $name====="
done
