# Home-screen installation and offline play

Updated: 2027-01-01

## iPhone
1. Open https://zruty0.github.io/out-for-berries/ in **Safari**.
2. Tap **Share → Add to Home Screen**. Leave **Open as Web App** enabled if offered, then tap **Add**.
3. Open the new icon while online and let the first load/download finish. Subsequent launches and new games can run offline.

This is a home-screen web app, not an App Store download. Modern Safari is required. Android Chrome also supports its normal Install app/Add to Home screen menu; no automatic prompt or extra game UI is added.

**Saves:** installation/update code never resets or transfers game data. Some iOS versions keep home-screen app storage separate from Safari, so an installed app may start with separate progress. Keep the original Safari data if it contains a save. There is no cloud sync or automatic migration. Removing the app or clearing website data can remove its progress; browsers may evict offline files under storage pressure.

**Updates:** while online, a new complete release downloads in the background. It waits for existing controlled game windows to close; close all game tabs/home-screen windows and reopen to switch. No forced reload, `skipWaiting`, or `clients.claim`. Normal play remains available if optional registration/cache installation fails.

## Implementation
- Stable manifest identity/start/scope at `/out-for-berries/`, standalone display, existing dark theme/berry branding, opaque Apple180 and standard192/512 PNGs plus safe-zone maskable512. Safari standalone/status-bar metadata; portrait and landscape safe-area padding for the shell and dialogs.
- `src/install.ts` registers `sw.js` only in secure production, after load or returning online. Development servers never register it.
- `npm run build` runs TypeScript, Vite, then `tools/build-offline.mjs`. It inventories all built assets except the worker itself/source maps and fingerprints their bytes plus worker source. No timestamps/host paths: reproducible local/Actions artifacts. Missing required install assets fail the build.
- `tools/offline-worker.js` precaches the entire release (currently53 files, roughly15 MB), including lazy help, native generation worker, supplied sprites and existing WAVs. Four download lanes, normal HTTP revalidation, SHA256 checks against the build inventory. Failed/mixed/partial downloads never activate; the previous release remains.
- Root/index navigation and known assets are cache-first within this exact scope, keeping HTML and assets together. Queries at the start URL work offline; unknown routes/assets, non-GET and other origins/apps are not intercepted. Evicted entries use their actual network request, never an HTML stand-in for JavaScript/audio/images. Activation removes only obsolete asset caches in this app/scope; no localStorage/progress changes.
- Never change `dist` after building; rebuild after screenshots/assets change. `tools/install-icons.spec.ts` rasterizes the existing `public/berry.svg` using the silent browser fixture and refuses to overwrite icons.
- Gameplay remains v19: no engine/generator/food/audio/volume or progress-namespace change. Predator Bear cadence unchanged. Ordinary zero-inset layout and fixed74px announcement space retained; no help-image recapture needed.

## Verification limits
`tests/unit/install.test.ts` covers inventory, scope, partial/mixed failures, cache lifecycle and metadata. `tests/browser/install.spec.ts` checks all three engines: offline exact-save reload, first-time offline native-worker preparation, lazily opened help/audio bytes, opaque icons, simulated iPhone safe areas, optional-worker fallback and real two-release/two-window activation. Chromium additionally exposes installability diagnostics. Local HTTP lifecycle tests are not actual-Pages tests. Browser automation is silent, two workers, zero retries; no physical-iPhone installation, OS storage-sharing, acoustic or permanent-storage guarantee.
