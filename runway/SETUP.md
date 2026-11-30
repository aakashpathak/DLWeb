# Runway — setup guide (plain English)

You do not need any of this to *use* Runway. It already works from the link in `README.md`.
This is for the two optional things: **accounts/sync** and **putting it in the App Store**.

---

## Part 1 — Accounts & sync (Firebase, ~15 minutes, free)

This turns on "Continue with Google" and email sign-in, and syncs tasks between devices.

1. Go to https://console.firebase.google.com and click **Create a project**. Name it `runway`. Turn off Google Analytics (not needed). Create.
2. In the left menu: **Build → Authentication → Get started**.
   - **Sign-in method** tab → enable **Email/Password** → Save.
   - Add provider → **Google** → enable → pick your support email → Save.
   - **Settings** tab → **Authorized domains** → Add domain: `aakashpathak.github.io`.
3. Left menu: **Build → Firestore Database → Create database** → Start in **production mode** → pick a region near you → Enable.
   - **Rules** tab → replace everything with this and click **Publish**:
     ```
     rules_version = '2';
     service cloud.firestore {
       match /databases/{database}/documents {
         match /users/{uid} {
           allow read, write: if request.auth != null && request.auth.uid == uid;
         }
       }
     }
     ```
     (Each person can only read and write their own data.)
4. Project overview (gear icon → **Project settings**) → scroll to **Your apps** → click the **</>** (Web) icon → nickname `runway` → Register app. You'll see a block like:
   ```js
   const firebaseConfig = { apiKey: "AIza...", authDomain: "runway-xxxx.firebaseapp.com", projectId: "runway-xxxx", storageBucket: "...", messagingSenderId: "...", appId: "..." };
   ```
5. Open `runway/firebase-config.js` in this repo and paste those six values into the matching empty quotes. Commit and push (or edit the file directly on GitHub and hit **Commit changes**). The site redeploys itself in about a minute.
6. Open Runway → gear icon → **Account** now shows sign-in buttons.

The `apiKey` in a Firebase web config is safe to publish; the Firestore rules above are what protect the data.

---

## Part 2 — A real iOS app in the App Store

Runway has a native iPhone app (SwiftUI) in `ios/`: native speech recognition, a reminder at
every step even when the app is closed, Liquid Glass on iOS 26. It needs a Mac with Xcode 26.

**Put it on TestFlight:** follow [`ios/TESTFLIGHT.md`](ios/TESTFLIGHT.md), about 30 minutes.

### App Store submission (~1 hour of forms)
In App Store Connect → your app → **App Store** tab → the "1.0 Prepare for Submission" page:
1. **Screenshots**: take 3–6 on your iPhone (TestFlight build): empty screen, the review sheet, a planned morning, the "Now" card, a no-time task. Apple needs the 6.7" size — iPhone 15/16 Pro Max or 14 Plus screenshots work as-is; other iPhones' screenshots get rejected for size, so borrow one or use the Xcode Simulator (Xcode → Open Developer Tool → Simulator → iPhone 16 Pro Max → run the app there and press Cmd+S).
2. **Promotional text / Description** — use the text at the end of this section. **Keywords**: `adhd,planner,time blindness,tasks,routine,on time,late,executive function,schedule`. **Support URL**: `https://aakashpathak.github.io/DLWeb/runway/`. **Marketing URL**: same.
3. **Category**: Productivity. Secondary: Health & Fitness.
4. **App Privacy**: click *Get started* → "No, we do not collect data." The iPhone app has no account or analytics; plans stay on the phone.
5. **Age rating**: answer *None* to everything → 4+.
6. **App Review Information**: your phone + email. Notes for the reviewer — paste:
   > Runway is a planner for ADHD users. Tap Say it (or the keyboard button) and say a task such as "dentist Thursday at 8am, 45 minutes away". The app builds a backwards timeline (wake up, shower, leave) with transition time included, and schedules local notifications for each step. No account is required; all data is stored on device.
7. **Build**: click *Add Build* and pick the TestFlight build.
8. **Pricing**: Free. **Availability**: all countries.
9. Click **Add for Review → Submit**. Review takes 1–3 days.

### Updating the app later
Web changes go live instantly for the PWA. For the App Store version see "Sending a new version" in
`ios/TESTFLIGHT.md`.

### Store text
**Subtitle** (30 chars): `Plan backwards. Leave on time.`

**Description:**
> You plan the appointment. You forget the shower, the keys, the traffic. Then you're late again.
>
> Runway plans backwards. Say a task — "dentist Thursday at 8, 45 minutes away" — and Runway builds the honest timeline: wake up at 5:30, shower 5:55, out the door 6:45, leave 6:55, arrive with ten minutes to breathe. Transition time is baked in, not hoped for.
>
> • Say it or type it. Two buttons, nothing to learn.
> • Every step gets a time and a nudge, even when the app is closed.
> • Tap any duration to make it honest — the whole plan shifts.
> • Tasks with no date yet get their logistics broken into 2-minute steps.
> • Warns you when two plans collide on the same day.
> • Add the plan to your calendar with a "leave now" alarm.
> • Works offline. No account needed.
>
> Built for ADHD brains that plan the event but not the transitions.

## Part 3 — AI planning

Runway plans with a real model when you connect one. Two ways, in Settings → AI planning:

1. **Runway server (recommended).** Run the small server in `backend/` on any computer — your spare
   one is perfect. It holds the API key and can use **Claude** or a **local model** (free, private).
   Full step-by-step, including how the phone reaches it: `backend/README.md`.
2. **Direct key (quick test).** Paste an Anthropic API key into the app. Fine for you; not for the public.

Without either, the built-in rules make a rougher plan. Never paste API keys into the repo.
