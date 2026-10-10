# Deliverable 7 — Setup & Launch Guide

## 1. Install
Requirements: Node 20+ (tested on 24), Git. For Android builds you also need Android Studio (bundled JDK 21 and Android SDK 36).
```bash
npm install
npm run setup:assets     # copies MediaPipe WASM + downloads the 7.8 MB hand model into public/
```

## 2. Run locally
```bash
npm run dev              # http://localhost:5173
```
Browsers only allow the camera on `localhost` or HTTPS. To try it on a phone over Wi-Fi, use the Android build (step 6) instead of the LAN URL, which is plain HTTP and so blocks the camera.

## 3. Test camera access
1. Open the app → enter a birth year → **Play AirHop** → **Turn on camera** → allow.
2. The calibration screen shows your hand skeleton and status hints (too dark / too close / not found).
3. Settings → **Show performance stats** to see render fps, tracking Hz and model ms during play.
4. Without a camera, choose **Play with touch instead** (Settings → Play with → Touch to switch back later).

## 4. Test the games
- Unit tests: `npm test`
- End-to-end: run `npm run dev`, then `node scripts/qa-e2e.mjs`. Requires Chrome; pass its path as an argument if it isn't at the default location.
- Manual checklist: `docs/05-testing-report.md` → "Not yet tested".

## 5. Configure advertisements
See `docs/04-monetization.md` → "Test vs production configuration". Development builds always use Google's sample ad units.

## 6. Build Android
```bash
npm run android:sync     # build web + copy into android/
npm run android:open     # opens Android Studio → Run on a device
# or CLI:
cd android && ./gradlew assembleDebug
```
Windows note: if Gradle fails with *"Unable to establish loopback connection"*, set
`JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:/some/short/path`.

**Release (Play Store `.aab`):**
1. Choose the final `appId` in `capacitor.config.ts` **and** `android/app/build.gradle`. It can never change after the first upload.
2. Set `versionCode` / `versionName` in `android/app/build.gradle`.
3. Create an upload keystore (keep it **out of git**) and configure `signingConfigs` (or sign in Android Studio → Build → Generate Signed Bundle).
4. Fill in `.env.production` (ad IDs), then `npm run build && npx cap sync android && cd android && ./gradlew bundleRelease -PADMOB_APP_ID=ca-app-pub-…~…`
5. Replace the icons and splash: `npx @capacitor/assets generate` (from a 1024×1024 icon and a 2732×2732 splash).
6. Upload to the Play Console **internal testing** track first.

## 7. Prepare for iOS later
`npm i @capacitor/ios && npx cap add ios`, then in Xcode:
- Add `NSCameraUsageDescription` ("AirHop uses the camera to see your hand. Video stays on your iPhone.").
- Add `GADApplicationIdentifier` and the `SKAdNetworkItems` list from AdMob.
- **Don't** show the App Tracking Transparency prompt: we serve non-personalised ads and the audience includes children.
- WKWebView supports `getUserMedia` (iOS 14.3+). Test the model speed, since iOS WebGL/WASM performance differs.

## 8. Store listing, privacy and release testing
- **Play Console → Target audience:** select the age groups, including under-13 → complete the **Families** questionnaire. **Ads:** "Contains ads".
- **Data safety form**, based on the current build:
  - *App activity / App info & performance / Device or other IDs*: collected **by AdMob** for advertising, fraud prevention and analytics.
  - The app itself collects nothing off-device.
  - Camera: images are processed on-device and **not collected**. Declare camera use accordingly.
- **Content rating questionnaire (IARC)**.
- **Privacy policy URL:** host `docs/PRIVACY-POLICY-DRAFT.md` *after legal review*.
- **Listing assets:** a short video showing hand control is essential (the core idea is hard to grasp from screenshots), 4–8 screenshots, and a feature graphic. Don't use other games' names or art.
- **Pre-launch report** (Play Console) plus the 10-point device checklist in the testing report.
- **Closed test:** Play requires new personal developer accounts to run a closed test with a minimum number of testers for a set period before production access. Check the current numbers in the Play Console.
