# Spliceleaf

A local-first video editor built with Vite, Canvas, Web Audio, MediaRecorder, MediaPipe and Capacitor. This is a prototype. Drafts and imported media live in the current browser or app profile, shared between guest and signed-in sessions on that device.

## Run

Use Node 22.12+ with npm. Run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. Use Continue as guest and import video or photos. The first visual import replaces the demo. Use the ruler to scrub, select a clip for adjustments, and use S to split. Space toggles playback. Use the arrow keys for 1/30 s steps. Save uses the project name as the storage key and replaces a draft with the same name. Keep your original files.

- `npm test` checks editing math, highlight selection, interpolation, keying, subtitles, audio analysis and grading curves.
- `npm run build` produces the static site in dist. Serve over HTTPS or localhost. Do not double-click the HTML file.
- `node smoke.mjs` after building exercises Chrome using Playwright. Requires installed Chrome and free port 4204.
- For a static hosting build use npm ci, npm run build and publish dist. No AWS resources are provisioned by this repository.

## Mobile

Run `npm run android` and open the android directory in Android Studio. For a local debug APK use JDK 21, SDK 35, then run `./gradlew assembleDebug` inside android. Output is app/build/outputs/apk/debug/app-debug.apk. Release builds require your own signing setup. For iOS on macOS, install CocoaPods and Xcode, run `npm run ios`, open ios/App/App.xcworkspace and configure signing. Mobile exports use a temporary app cache file and the system share sheet. Test target devices for codec support before distribution.

## Optional authentication

Copy .env.example to .env.local and supply a Supabase project URL and browser publishable key. Never use a secret or service role key. Enable email OTP with the token in the email template, configure a phone SMS provider, and configure Google and Apple OAuth with their developer credentials in Supabase. Allow your web origins in redirect settings. Rebuild after changing variables. Native shells use email/phone codes. Social redirects are web-only. Without configuration only guest mode works. Authentication does not synchronize drafts or isolate local storage.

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

Export records canvas and audio in real time. MP4 and WebM depend on platform support. Keep the screen awake. Hardware and decoding speed affect frame rate, sync and transitions. Longer renders require enough RAM to hold the recording. This is not a frame-accurate offline renderer. No branding is drawn onto exported video. Effects using Canvas filters require a compatible WebView. Cloud backup, automatic transcription, motion tracking, node-based compositing, RAW workflows and professional color management are outside this release.

## Components

The bundled [BlazeFace short range model](https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite) is used with Google MediaPipe Tasks Vision. See the package LICENSE and NOTICE files. Launcher icons derive from Lucide Leaf. The demo uses original procedural graphics. Use media you have permission to edit.
