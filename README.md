# Spliceleaf

## Edit by transcript

Open **Captions** to transcribe English speech, import SRT or WebVTT, or add a line at the playhead. Click a line to seek. Edit its text and timing, then press **Save line**. Split at the cursor, merge with the next line or shift all captions. Generating again replaces automatic captions, including corrections to them.

Check the lines to keep, or search and use **Suggest lines**. This local word-frequency heuristic favors distinctive words and skips repeated phrases. It uses a speech duration budget before padding. **Review transcript cut** shows the new length and order. Applying keeps matching video and selected subtitles, replaces transitions with hard cuts and leaves ordinary titles, overlays and background audio at their original times. Undo restores the timeline. Background audio captions cannot drive a video cut.

**Highlight** estimates word timing from word lengths. SRT and WebVTT exports in Captions contain only caption text and timing. Export the video to include animated styling.

## Highlights and clip styles

**AI Cut → Find highlights** works on the demo or imported visuals. Auto targets 55% of the timeline up to 30 seconds. Choose a target and pace or keep Auto. Deselect unwanted thumbnails before applying. The base sequence changes while titles, overlays and music keep their timing. Motion, lighting and detail scoring work without the face model. **Find scene cuts** instead splits a selected video at visible changes without removing footage. Review both sides of each cut, adjust sensitivity and minimum shot length, then apply. Very short shots may be missed on long videos.

Choose Balanced, People, Action or Details to change shot ranking. People uses the face model when available. Scene-aware mode estimates boundaries from sampled frames and favors a different scene for each highlight before returning to a scene. Disable it for continuous takes with fast motion. In the review, use the arrows to reorder shots, select a transition and optionally lead with the highest scoring shot. Analyze background audio in Audio first to enable snapping to nearby beats. Preview cut plays the current selection before applying it. Stopping or closing the preview restores your playhead and edit.

Open **Trim shot** in the review to shorten either edge in playback seconds. **Build energy** sorts by increasing movement. **Match colors** places similar average colors together. The highest-scoring opener takes priority when enabled. Manual moves retain the visible order. **Adaptive** chooses a transition for each pair using motion, brightness and faces sampled at their original highlights. Trimming does not rescan frames.

**Skip similar shots** appears when the highlights contain close visual matches. It compares small color grids at three positions within each proposed shot and keeps the highest scoring match. Check the results, particularly for interviews with a fixed camera. Recheck any excluded shot to keep it.

**Playback rhythm** changes speed between shots. Accelerate builds speed, Slow finish eases into a slower final shot and Alternate speeds up every other shot. **Fit cut to seconds** adjusts playback from 0.25x to 4x while counting transition overlaps. Clear this field to use beat matching. Speed changes also affect clip audio. Captions, titles, overlays and background audio keep their existing times. For a single shot, use **Clip > Fit clip to duration** to set its length before overlap.

**Transitions** offers 36 ways to join clips. Both video tracks advance at their own speeds while their audio crossfades. Select a cut, choose the easing and adjust duration. Each overlap shortens the timeline by its duration and is capped at half the shorter clip to prevent three clips from playing together. This also applies to transitions in older projects. Check the alignment of titles, overlay tracks and soundtrack after adjusting transitions. They keep their absolute timing.

**Filters** offers 36 colour treatments. **Effects** offers two independently adjustable slots and 42 treatments including light leaks, mirror, snow and mosaic. **Animate** combines an entrance, continuous movement and an exit. Loop speed controls repeating motion. Ease camera movement smooths the beginning and end of moves such as Ken Burns. Select a clip on the timeline, choose a tile, adjust the slider and optionally apply the current category to every clip. These styles render into video and saved frames. Use None to clear a category.

**Keyframes** controls the primary video or picture. Select a clip, open Keyframes, drag the preview or change a slider. Scrub to another time and adjust it again. A key stores zoom, position, rotation, opacity, audio gain and effect strength. Select a diamond to change the easing to the next key. Keys stay tied to their original media time when trimming, splitting or changing playback speed.

**AI Cut camera moves** can alternate push-ins and pull-outs or add a quick punch-in. Follow faces appears when the local model detects faces. It uses the largest detected face per sample and may switch people. Review the crop before export. AI Cut preserves existing manual keyframes.

Run `node camera-smoke.mjs`, `node preset-smoke.mjs`, `node moving-smoke.mjs`, `node moving-smoke.mjs --separate`, `node montage-smoke.mjs`, `node scenes-smoke.mjs` and `node styles-smoke.mjs` after a web build. These use Chrome and Playwright WebKit. The fixtures contain three one-second solid colours and a pair of moving bars with test tones. The moving test checks both marker positions and audio levels in the exported MP4.

## Optional native Google login

Register an iOS OAuth client for the exact signed bundle ID in the same project as the Google web client. Set public GOOGLE_IOS_CLIENT_ID and GOOGLE_CLIENT_ID as build variables or in the local signing shell. The build uses scripts/google_ios.py to configure the reversed client URL scheme. Run the dedicated project's scripts/setup-auth.mjs --apply with both IDs and the required administrator credentials in the private setup environment. Keep client secrets out of app builds. Without the iOS client, configured Google login uses browser OAuth.

## Automatic background ducking

Import background audio, then open Audio and set Auto-duck background to the desired reduction in dB. Zero disables ducking. The trigger defaults to −36 dB. The editor measures the loudest post-gain signal from the active clip and unmuted layers, reduces background volume over a 6 dB trigger range and recovers gradually after the foreground becomes quiet. Music and sound effects can trigger it too. The mix applies to preview and export. Run `node duck-smoke.mjs` after the web build to verify attenuation and recovery in decoded WebM output using two generated test signals.

## Native Sign in with Apple

Apple login is available in two modes when cloud authentication is configured. The default uses the browser callback. To enable the iOS system sheet, use an Apple Developer App ID with Sign in with Apple enabled and a matching provisioning profile. Set `IOS_NATIVE_APPLE=true` in the provider setup environment and in the iPhone build's GitHub repository variables or paired Mac shell. Use the same `IOS_BUNDLE_ID` for local setup and Xcode when overriding the default `studio.spliceleaf.editor`. The GitHub device workflow uses the default identifier.

The setup script adds the iOS bundle identifier to the Apple provider's allowed clients. The iOS bridge sends Apple a SHA-256 digest of a new random nonce. The editor exchanges the returned identity token and original nonce through Supabase. Native login requires a server-issued session. Profile validation rejects signing a native-login build if the Apple entitlement is missing. Keep this option off for personal builds without that capability. The simulator checks registration of the bridge and does not perform real Apple authentication.

With provider configuration available, run `node scripts/check-auth.mjs --routes` to check the first web and app-browser redirects for each selected OAuth provider. This checks provider hosts, callback paths and presence of client IDs and state. It stops before consent and sends no SMS. Run `node provider-smoke.mjs` to exercise browser flows against simulated provider responses.

## Color grading with a 3D LUT

Select a clip, open Color and import a .cube file. Adjust LUT strength or use Apply grade to all clips. The editor applies the table to base footage after channel adjustments and before the vignette, overlays, compositing nodes and titles. Preview, frame capture and video export share the same processing. CPU processing can reduce real-time playback and export frame rates on larger frames.

Supported tables are RGB 3D grids with 2 to 33 samples per axis and optional DOMAIN_MIN and DOMAIN_MAX. The input limit is 4 MiB. Combined 1D shapers and 3D tables are unsupported. Drafts and .leaf projects embed the selected tables. Check that you have permission to share the LUT before transferring a project. Embedded tables count toward the project manifest limit.

## Move an editable project between devices

Open the folder button → Export editable project. Transfer the downloaded `.leaf` file to the other device and use the folder button → Open a .leaf project. Save to create a local draft. Undo restores the previous edit. The file includes the original media used by the timeline, even the trimmed portions, plus titles, grades, nodes, keyframes and audio settings. Unused library items and account details stay behind.

These exports are unencrypted, even for device profiles. Only open trusted files. Media codecs must be supported on the receiving device. The project manifest is limited to 8 MiB and 500 media files.

Run `node transfer-smoke.mjs` after building the website or add `--live` to test the hosted site. This test transfers an editable file from Chrome to mobile WebKit, exercises invalid-file recovery and verifies the restored title, image, keyframe, node and Undo.

## iPhone with a Windows computer

The private GitHub prerelease provides a standalone unsigned IPA. Download it to Files on the iPhone while signed into GitHub. An unsigned IPA cannot be launched directly. For personal testing, [AltStore Classic on Windows](https://faq.altstore.io/altstore-classic/how-to-install-altstore-windows) is a third-party signing option. It requires Apple account authentication and a trusted connection to the iPhone. With AltServer running and AltStore installed, open My Apps, tap + and select the IPA. [Refresh personal installations before they expire](https://faq.altstore.io/altstore-classic/your-altstore). This route is untested on a physical device. Apple account credentials never belong in Spliceleaf or GitHub.

## Android upgrades

Use `npm run android` to build and sync the packaged editor. Android loads local assets directly. A migration worker retires older website caches without deleting IndexedDB drafts. When upgrading from a build with the old worker, close and reopen the app once if the old interface is still visible. Use `npm run build` to regenerate the web version with offline caching.

## Remove pauses

Select an imported video on the base track and open Audio → Remove pauses from selected clip. Adjust the threshold and minimum pause, check the estimated duration removed and apply. Undo restores the full edit. This measures volume, so background music can hide pauses. It decodes up to 20 minutes of source audio in memory. Other layers and titles keep their original timestamps.

## Native installation with a paired Mac

With Xcode signed in, select a development team and pair an unlocked iPhone in Devices and Simulators. Enable Developer Mode on the phone if required. With Node 22, npm and CocoaPods installed on the Mac, run `bash scripts/install-iphone.sh` from the repository root when one iPhone is connected by USB and one team has an Apple Development signing identity. The helper reads public certificate metadata. Signing stays in Xcode. If the selection is ambiguous or the first development certificate has yet to be created, use the team and device identifiers shown by Xcode.

```sh
APPLE_TEAM_ID=YOURTEAMID IPHONE_UDID=YOUR_DEVICE_IDENTIFIER bash scripts/install-iphone.sh
```

The script authorizes Xcode to register that device, create a development provisioning profile, sign the build, verify it, install and launch it. It defaults to a team-specific bundle ID. Set IOS_BUNDLE_ID to use an existing registered identifier. Development profiles expire and require reinstallation. The unsigned CI archive alone cannot be installed.

## Configure hosted authentication

To provision providers independently, set VITE_AUTH_PROVIDERS in the administrator process and in the build environment (GitHub repository variable for Pages and iPhone). For example, `google,phone` configures Google and SMS without requiring Apple credentials. The setup command only writes the listed provider settings. Unlisted providers may still be enabled on the server, but the editor hides their controls. Leaving the list blank selects all three. Cloud email codes remain available separately and require an email OTP template. This setting has no effect in device-only mode.

Use a dedicated Supabase project named `spliceleaf`. The management script replaces that project's site URL, redirect list and selected provider settings, enables signup and disables automatic phone confirmation when configuring SMS. It does not register developer accounts. Register the Supabase callback `https://<project-ref>.supabase.co/auth/v1/callback` with both Google and Apple. Use a verified Twilio Messaging Service with authorized senders. Set SMS limits and allowed countries before enabling traffic.

Supply these process environment variables only to the local administrator script through a secret manager.

- SUPABASE_PROJECT_REF, SUPABASE_ACCESS_TOKEN, VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
- GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- APPLE_SERVICES_ID plus either APPLE_CLIENT_SECRET or the local Sign in with Apple key settings APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_P8_PATH. The key path takes precedence. Keep the registered .p8 outside the repository. The local setup script signs a 150-day client JWT in memory. Rerun setup before it expires. This key is separate from iPhone app signing.
- TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_MESSAGING_SERVICE_SID

Run `node scripts/setup-auth.mjs` for a read-only project check. Add `--apply` to write the provider settings and check public availability. Only the public VITE variables belong in GitHub Actions variables. Redeploy Pages and rebuild mobile apps. Validate real consent, SMS delivery and returning-user sessions separately. Provider flags alone cannot verify those interactions.

## Install on iPhone

Open [Spliceleaf in Safari](https://ayush-h-mane.github.io/editing-app/), tap Share → Add to Home Screen, enable Open as Web App if shown, then tap Add. Launch from the new icon while online and allow the first download (about 124 MiB including AI assets) to finish before using it offline. Create your device profile in the installed app. Safari and the Home Screen app may have separate storage. Export important projects before clearing data.

The public site serves only the compiled web build from GitHub Pages. The native device build has a separate signing workflow. For hosted sign-in, allow the exact redirect `https://ayush-h-mane.github.io/editing-app/` in Supabase. Set the same public repository variables described below for both Pages and iPhone, then rerun the workflows. Never place provider secrets in the web build.

Run `node pages-smoke.mjs` with Chrome installed and `node pages-smoke.mjs --webkit` after `npx playwright install webkit`. Each run downloads the deployed build in a fresh mobile browser context and tests standalone metadata, touch controls, service worker scope, offline reopening and cached assets.

A local-first video editor built with Vite, Canvas, Web Audio, MediaRecorder, MediaPipe and Capacitor. This is a prototype. Drafts and imported media live on the device. The default mode supports encrypted local profiles and a separate guest workspace.

## New in 1.2

- **Device profiles** — Use Create account with an email address and a password of 12 or more characters. Email is a local identifier and is not verified. Local profile draft names, timeline data and imported files are encrypted using Web Crypto AES-GCM with a PBKDF2-derived key. Sign out to clear the open session. Guest drafts remain separate and unencrypted. Clearing site data, uninstalling the app or losing your password can permanently lose local drafts. A different origin or port has different storage.
- **Auto captions** — Under Text choose Video for the trimmed base sequence or Audio for the background track. Auto captions uses the bundled English Whisper Tiny model in a worker. Review the result, especially names, noise and silence. Running it again replaces generated captions, including manual edits to those cues. Export SRT first to keep an earlier version. Audio decoding depends on Web Audio codec support and memory. Use shorter clips on phones.
- **Motion tracking** — Select a photo or video overlay in Layers, position the playhead over base video and choose Track motion. Tap a high-detail feature. Tracking follows a small color patch at ten samples per second up to 30 seconds, the layer end or the next cut. The layer center follows that point. Cut away or correct keys if the subject rotates, changes scale, moves quickly or becomes occluded. Undo restores the previous keys.
- **Nodes** — Source contains the graded footage and overlays. Add nodes, route input A to any earlier output and combine branches with Merge using A as background and B as foreground. Select the final output. Bypass or remove individual nodes without changing the source. Titles and captions render last. Each active node may allocate a full-resolution canvas. Keep chains short for large exports.
- **Tests** — Run npm test and npm run build. With Chrome installed, run node smoke.mjs and node studio.mjs. To include speech recognition, pass the latter a short English WAV file saying “Welcome to the video editing studio.” The tests use disposable browser profiles. The model is included in the site and mobile builds, which increases initial download and offline cache size.

## Run

Use Node 22.12+ with npm. Run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. Use Continue as guest and import video or photos. The first visual import replaces the demo. Use the ruler to scrub, select a clip for adjustments, and use S to split. Space toggles playback. Use the arrow keys for 1/30 s steps. Save uses the project name as the storage key and replaces a draft with the same name. Keep your original files.

- `npm test` checks editing math, highlight selection, interpolation, keying, subtitles, audio analysis and grading curves.
- `npm run build` produces the static site in dist. Serve over HTTPS or localhost. Do not double-click the HTML file.
- `node smoke.mjs` after building exercises Chrome using Playwright. Requires installed Chrome and free port 4204.
- For a static hosting build use npm ci, npm run build and publish dist. No AWS resources are provisioned by this repository.

## Mobile

Run `npm run android` and open the android directory in Android Studio. For a local debug APK use JDK 21, SDK 35, then run `./gradlew assembleDebug` inside android. Output is app/build/outputs/apk/debug/app-debug.apk. Release builds require your own signing setup. For iOS on macOS, install CocoaPods and Xcode, run `npm run ios`, open ios/App/App.xcworkspace and configure signing. Mobile exports use a temporary app cache file and the system share sheet. Test target devices for codec support before distribution.

## Physical iPhone packaging

Run **iPhone device build** from GitHub Actions on main. Its default output is an unsigned iPhoneOS ARM64 Release IPA. This archive requires Apple signing before installation. The iOS simulator workflow produces a separate Mac simulator app.

For registered-device installation, use a dedicated Apple development or ad hoc provisioning profile covering the intended iPhone and the explicit ID `studio.spliceleaf.editor`. Supply the matching certificate and private key as a password-protected P12. Configure these GitHub Actions secrets in the private repository, never in a commit or chat.

| Secret | Value |
| --- | --- |
| IOS_P12_BASE64 | Base64 of the P12 file |
| IOS_P12_PASSWORD | P12 export password |
| IOS_PROFILE_BASE64 | Base64 of the provisioning profile |

Select the signing checkbox to use that identity. The workflow checks the platform, expiration, team, bundle ID and matching identity. It verifies the resulting signature and retains the signed artifact for one day. A signed profile must list the actual iPhone UDID. The validation cannot establish whether a particular phone is listed without its UDID. The signed path needs verification with real credentials.

For cloud login, use repository **variables** VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for the physical iPhone build. Run `node scripts/check-auth.mjs` locally after populating .env.local with these public values. The check reads provider availability only. It cannot verify actual Apple credentials, Google consent or SMS delivery. Leaving both variables absent keeps device accounts active. Use `python -B scripts/test_profile.py` to test provisioning validation without Apple credentials.

## Cloud sign-in in 1.3

The shipped builds use device accounts. No production OAuth, Apple developer or SMS credentials are bundled. To enable the optional Supabase project, set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY from that project in .env.local or in the build environment. Only a browser publishable key belongs in these variables. Do not put service role keys, SMS tokens or provider secrets in the app.

1. In Supabase Auth, allow the exact HTTPS site root including its trailing slash and the native redirect `studio.spliceleaf.editor://auth/callback`. Include the development origin only in a development project. Keep signups enabled for first-time login.
2. Configure Google OAuth using a web client and Sign in with Apple using the Apple Services ID and developer credentials in the provider dashboards and Supabase. Register the callback shown in each Supabase provider panel with that provider. The provider returns to Supabase, which then redirects to the site or native scheme. Rotate Apple secrets before expiry.
3. Enable the phone provider, configure an SMS gateway and delivery regions, and set abuse and spend limits before launch. Configure the email OTP template to include the numeric token. Test with provider test numbers before sending real SMS.
4. Rebuild the site and sync native shells after changing configuration. Native sign-in opens the system browser and exchanges the returned code with PKCE. Only the expected scheme, host and path are handled. For production, prefer verified app links on a domain you control.
5. Use the same origin to return to local drafts. The configured cloud mode separates draft lists by authenticated user ID on this device. It does not upload drafts, encrypt the cloud-mode draft files or migrate guest/device drafts. Sign out before switching users. This interface separation does not protect local data against someone with access to browser storage.

Run `node provider-smoke.mjs` with Chrome installed for the simulated OAuth and SMS flow. It uses synthetic responses and does not contact a live identity provider. Run the iOS simulator workflow manually in GitHub Actions to compile and test WebKit startup, guest access, title creation, duplicate and undo. The simulator archive is for a Mac running Xcode. App Store or physical device distribution requires Apple signing and provisioning.

## Editing in 1.1

1. Import the base footage in Media. This track sets the project duration. In Clip, trim, split and reorder shots or add a slide, spin, wipe or iris entry.
2. In Layers, import additional videos, photos or audio at the playhead. Drag a layer bar to change its start. The bar snaps near edits, the playhead and detected accents. Drag the preview to position a selected visual layer or title. Use To front for stacking order.
3. Tap the diamond to add a key. Scrub the layer playhead and change position, scale, rotation, opacity or gain to add the next one. Choose Linear, Hold or Smooth interpolation. Available effects include shape masks, blend modes and a color key with adjustable tolerance. Keyed media is processed at up to 1280 pixels on its longer side.
4. In Text, import SRT or WebVTT cues or type a title. Box, Fade, Slide, Pop and Typewriter styles are available. Export text as SRT includes all nonempty titles in chronological order. Styling is baked into video only.
5. In Audio, add background sound and analyze it for a waveform and approximate accents. Split video on accents performs up to 200 cuts per action. Use Undo to reverse it. The output mix has gain, balance and three EQ bands. Additional sound files can be stacked in Layers.
6. In Color, adjust exposure, highlights, shadows, warmth and vignette alongside the original filter controls. The RGB histogram displays the graded base before overlays and text. Apply grade to all clips copies the current settings across the base track.
7. Save frame creates a PNG at preview resolution. Export offers 480p through 2160p and 24, 25, 30, 50 or 60 fps capture targets. Actual output depends on hardware and codec support. Try 720p at 30 fps on slower devices.

Drafts preserve layer settings, embedded source files, titles and mix settings. New base edits and AI cuts leave overlays at their absolute timestamps. Layers extending beyond the base track are truncated in the output. Analysis decodes the background track in memory and is limited to 20 minutes. Use shorter sources on memory-constrained phones.

## Editing boundaries

The base track supports stacked visual, audio and text layers. AI Cut samples up to 120 frames per imported clip, ranks faces, brightness, detail and motion, and suggests non-overlapping segments in source order. It uses a motion and lighting fallback when face detection cannot load. Suggestions are heuristic. Applying a cut resets speed and adds short fades. Review titles and music timing after cuts.

Export records canvas and audio in real time. MP4 and WebM depend on platform support. Keep the screen awake. Hardware and decoding speed affect frame rate, sync and transitions. Longer renders require enough RAM to hold the recording. This is not a frame-accurate offline renderer. No branding is drawn onto exported video. Effects using Canvas filters require a compatible WebView. Cloud backup, general 3D tracking, RAW workflows and professional color management are outside this release.

## Components

English captions use [Xenova Whisper Tiny English](https://huggingface.co/Xenova/whisper-tiny.en/tree/79fb389fc764e7c395bd330e9531d9d32ada7049) via Transformers.js and ONNX Runtime Web. The Whisper license is in public/speech/LICENSE.txt.

The bundled [BlazeFace short range model](https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite) is used with Google MediaPipe Tasks Vision. See the package LICENSE and NOTICE files. Launcher icons derive from Lucide Leaf. The demo uses original procedural graphics. Use media you have permission to edit.
