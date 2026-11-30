# Runway on TestFlight

About 30 minutes, most of it waiting. You need the Mac Mini with **Xcode 26 or newer**
(App Store Connect only accepts builds from it), your Apple Developer account, and your iPhone.

## 1. Open the project
In **Terminal** on the Mac:

```bash
git clone https://github.com/aakashpathak/DLWeb.git
open DLWeb/runway/ios/Runway.xcodeproj
```

Already cloned it before? Run `cd DLWeb && git pull` first, then the `open` line.

## 2. Sign it (once)
1. In Xcode's left sidebar, click the blue **Runway** project icon, then the **Runway** target.
2. Open the **Signing & Capabilities** tab.
3. **Team**: pick your developer account. (Not listed? Xcode → Settings → Accounts → **+** → sign in.)
4. **Bundle Identifier** is `fyi.vaak.runway`. If Xcode says it isn't available, change it to
   something like `com.yourname.runway`.

## 3. Try it on your iPhone (optional, 2 min)
Plug the iPhone in, pick it in the device menu at the top of Xcode, press **▶**.
The first time, the iPhone needs **Settings → Privacy & Security → Developer Mode** turned on.

## 4. Create the app in App Store Connect (once)
[appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **Apps** → **+** → **New App**:
- Platform **iOS**, Name **Runway** (if taken: *Runway: Plan Backwards*)
- Language **English (U.S.)**, Bundle ID: the one from step 2, SKU: `runway`
  (Xcode registers the Bundle ID when you pick your Team. Not in the list yet? Wait a minute and reload.)

## 5. Upload a build
1. Device menu at the top of Xcode → **Any iOS Device (arm64)**.
2. Menu **Product → Archive**. Takes 1–2 minutes.
3. In the Organizer window that opens: **Distribute App → App Store Connect → Distribute**.
4. Apple processes it for 5–20 minutes and emails you when it's ready.

The encryption question is already answered inside the app (it uses none), so nothing to fill in.

## 6. Install it
1. App Store Connect → **Runway → TestFlight → Internal Testing → +** → add yourself.
2. On the iPhone, install **TestFlight** from the App Store, open it, tap **Install** next to Runway.

## 7. Turn on smart planning (optional)
Runway plans on the phone with built-in rules out of the box. For plans that understand anything
you say: in the app, tap the **gear → API key**, paste your Anthropic key, tap **Test Connection**.
The key stays in the iPhone's Keychain.

## What to test
- [ ] First launch: welcome screen, **Continue**, allow notifications.
- [ ] Tap **Say it**, say *"Dentist tomorrow at 9, it's 20 minutes away"*, pause. It plans on its own.
- [ ] Tap the plan to open its steps. Tap a step's minutes (e.g. Shower), make it longer: the wake-up time moves earlier.
- [ ] Tick steps off. The big card at the top always shows the one thing to do now.
- [ ] Plan something 10 minutes out and lock the phone: the reminder arrives, and **Done** on it ticks the step.
- [ ] **Calendar** on a plan adds it to your calendar with wake-up and leave alarms.
- [ ] Say something with no time (*"get my oil changed"*): small steps, and **Set time** when you know.

## Sending a new version
`git pull`, then in Xcode bump **Build** (Runway target → General → Build: 2, 3, …), and repeat step 5.
TestFlight updates on its own.

## If something goes wrong
- **"No account for team"** or **"Signing requires a development team"**: step 2.3.
- **"Bundle identifier is not available"**: step 2.4.
- **Archive is greyed out**: choose *Any iOS Device (arm64)* first.
- **"The bundle version must be higher"**: bump Build (see above).
- **Xcode is older than 26**: update it from the Mac App Store (it needs macOS 15.6 or newer).
