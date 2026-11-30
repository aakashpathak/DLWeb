# Runway for iPhone

Native SwiftUI app, iOS 18 and later (Liquid Glass on iOS 26). No third-party code.
To ship it, follow [TESTFLIGHT.md](TESTFLIGHT.md).

| Folder | What's in it |
| --- | --- |
| `Runway/Core` | Planning logic with no UI: parsing what you say, the offline planner, the smart planner client, the timeline math (`PlanLayout`), the store. Also built as a Swift package for tests. |
| `Runway/Features` | Screens: home (Up Next card, plans, step timeline), capture (type or say), edit, step duration, settings, welcome. |
| `Runway/Services` | Notifications, speech recognition, Keychain, Add to Calendar. |
| `Runway/Design` | Colors, chips, progress ring, the moving gradient on the Up Next card. |
| `Config` | Info.plist keys (permission texts, encryption answer) and entitlements. |
| `Tests` | Unit tests for `Core`. |
| `tools` | `make_icon.py` draws the app icon; `screenshots.sh` takes simulator screenshots. |

## Run the tests
```bash
cd runway/ios && swift test
```
CI (`.github/workflows/ios.yml`) runs the tests, builds for the simulator, archives for devices,
and takes light and dark screenshots on every push.

## Demo mode
Launch with `-RunwayDemo YES` for sample plans and a clock pinned to 6:02 AM (nothing is saved).
Add `-RunwayScreen home|empty|plan|capture|edit|duration|settings|welcome` to open a screen.
In Xcode: Product → Scheme → Edit Scheme → Run → Arguments (the demo argument is there, unticked).

## How planning works
The model (or the offline rules) decides which steps, in what order, and how long each takes.
`PlanLayout` computes every clock time backwards from the anchor, rounds the times you act on to
5-minute marks, and shifts the whole plan if you said "ready by". Models are bad at clock math;
code isn't.
