# Spliceleaf

A local-first video editor built with Vite, Canvas, Web Audio, MediaRecorder, MediaPipe and Capacitor. This is a prototype. Drafts and imported media live in the current browser or app profile, shared between guest and signed-in sessions on that device.

## Run

Use Node 22.12+ with npm. Run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. Use Continue as guest and import video or photos. The first visual import replaces the demo. Use the ruler to scrub, select a clip for adjustments, and use S to split. Space toggles playback. Use the arrow keys for 1/30 s steps. Save uses the project name as the storage key and replaces a draft with the same name. Keep your original files.

- `npm test` checks split math, trim offsets, speed and highlight selection.
- `npm run build` produces the static site in dist. Serve over HTTPS or localhost. Do not double-click the HTML file.
- `node smoke.mjs` after building exercises Chrome using Playwright. Requires installed Chrome and free port 4204.
- For a static hosting build use npm ci, npm run build and publish dist. No AWS resources are provisioned by this repository.

## Mobile

Run `npm run android` and open the android directory in Android Studio. For a local debug APK use JDK 21, SDK 35, then run `./gradlew assembleDebug` inside android. Output is app/build/outputs/apk/debug/app-debug.apk. Release builds require your own signing setup. For iOS on macOS, install CocoaPods and Xcode, run `npm run ios`, open ios/App/App.xcworkspace and configure signing. Mobile exports use a temporary app cache file and the system share sheet. Test target devices for codec support before distribution.

## Optional authentication

Copy .env.example to .env.local and supply a Supabase project URL and browser publishable key. Never use a secret or service role key. Enable email OTP with the token in the email template, configure a phone SMS provider, and configure Google and Apple OAuth with their developer credentials in Supabase. Allow your web origins in redirect settings. Rebuild after changing variables. Native shells use email/phone codes. Social redirects are web-only. Without configuration only guest mode works. Authentication does not synchronize drafts or isolate local storage.

## Editing boundaries

One sequential visual track, clip audio plus one background audio track, multiple timed text layers. AI Cut samples up to 120 frames per imported clip, ranks faces, brightness, detail and motion, and suggests non-overlapping segments in source order. It uses a motion and lighting fallback when face detection cannot load. Suggestions are heuristic. Applying a cut resets speed and adds short fades. Review titles and music timing after cuts.

Export records canvas and audio in real time. MP4 and WebM depend on platform support. Keep the screen awake. Hardware and decoding speed affect frame rate, sync and transitions. Longer renders require enough RAM to hold the recording. This is not a frame-accurate offline renderer. No branding is drawn onto exported video. Effects using Canvas filters require a compatible WebView. No cloud backups, full multitrack compositing, speech transcription, tracking or professional grading suites are included.

## Components

The bundled [BlazeFace short range model](https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite) is used with Google MediaPipe Tasks Vision. See the package LICENSE and NOTICE files. Launcher icons derive from Lucide Leaf. The demo uses original procedural graphics. Use media you have permission to edit.



