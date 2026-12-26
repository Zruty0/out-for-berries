# Development

## Run

Use Node 24 LTS (see .nvmrc).

```sh
npm ci
npm run dev
```

Local: http://127.0.0.1:5174/out-for-berries/

Static site, no backend, accounts, external fonts, telemetry or runtime dependencies. Only audio: supplied public/audio/crunch.wav (19,440 bytes, mono 48 kHz 16-bit PCM, 0.202 s), unchanged from Crunch Sound.wav; public/audio/footstep.wav (13,388 bytes, stereo 48 kHz 16-bit PCM, 0.0695 s), from Footstep Sound.wav with PCM amplitude multiplied by 0.15 for consistent quiet mobile playback. Original source files are untouched. Preloaded OfflineAudioContext decoding and interactive Web Audio buffer playback; no HTML media seeking/startup, synthesis or music. Vite base path is /out-for-berries/. Production build goes to dist/.

## Verify

```sh
npx playwright install chromium firefox webkit
npm run check
```

Linux first-time browser setup: npx playwright install --with-deps chromium firefox webkit. CI starts a PulseAudio null sink for native Firefox audio output. Windows WebKit omits Web Audio: six native-audio cases skip locally, but run on Linux CI; the unavailable-audio fallback is tested everywhere.

- Build: strict TypeScript and Vite production bundle.
- Unit: deterministic engine, map reachability, scoring, sight, hiding, AI, retries, save validation, 12,000-action invariant simulation and 4,000-action committed snake-plan checks. Pure gesture/zoom/hit-test tests cover cancellation and multi-touch release.
- Browser: production build on port 4174; Chromium Android-style touch, WebKit iPhone-style touch, desktop Firefox. Real CDP swipe/pinch on Chromium, real taps on touch contexts, synthetic multi-touch handler checks across all engines; four CDP-only combinations intentionally skip outside Chromium. Includes reduced-motion animation, full-sight Fit layout checks and pixel equality proving rock neighbors have no movement paint. Audio regressions permit only decoded supplied buffers, prohibit media-player/synthesized playback, and assert one exclusive cue per move, real touch activation, synchronous zero-offset scheduling before deliberately slow saves, no late-cue queue, silent non-moves/endings, failure tolerance, asset hashes and native decoding. These measure application scheduling, not physical speaker/Bluetooth latency.
- Reports/screenshots: playwright-report/ and test-results/ (ignored).
- These are emulated phone viewports and browser engines, not physical-device certification.

## Deployment

GitHub Actions verifies each main push and pull request. It uploads a tested static build on main. Deployment is gated by repository variable PAGES_ENABLED=true and requires Pages configured for GitHub Actions.

Expected Pages URL: https://zruty0.github.io/out-for-berries/

No deployment should be claimed until the Pages job and public URL have both been checked. A private repository requires an eligible GitHub plan. Changing source visibility requires the owner's approval.

## Structure

- src/game/: deterministic, DOM-free rules, hand-authored maps and validated saves.
- src/render.ts: original Canvas illustrations, on-map direction hints and snake threat overlays.
- src/view.ts: pure camera geometry, cardinal hit testing, zoom bounds and multi-touch lifecycle.
- src/main.ts: screens, touch/keyboard controls, persistence.
- src/sounds.ts: exclusive pickup/step selection, offline preload/decode, gesture unlock and immediate single-voice buffer playback.
- public/audio/: user-provided clips; no generated replacements or inferred license.
- src/style.css: portrait-first layout, large touch targets, safe-area padding.
- tests/unit/ and tests/browser/: logic and interaction tests.

## Saves

Local storage keys: out-for-berries:run:v1 and out-for-berries:best:v1. Map zoom uses separate out-for-berries:zoom:v1. The retired out-for-berries:sound:v1 preference is ignored; the supplied clips do not change or erase game saves. Snake plans derive from existing v1 state, so the phone-control update needs no save migration. Progress is local to this browser/origin, not synced. Each accepted turn saves immediately. Old/corrupt saves show recovery UI; denied/full storage degrades to an in-memory session. New Trip requires confirmation unless the previous trip is complete.

No service worker in this prototype: a reload requests the latest deployment instead of leaving an old offline build installed.
