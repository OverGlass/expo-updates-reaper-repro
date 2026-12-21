# expo-updates: the reaper deletes the last good update, so a second bad update kills the app (Android)

Minimal reproduction for `expo-updates@58.0.23` (SDK 58, React Native 0.88, New Architecture), Android release build.

## The bug

1. Publish **U1** (good) and launch it.
2. Publish **U2**, which throws at module scope, and launch it. Error recovery falls back to U1, as expected.
3. Publish **U3**, which also throws, and launch it.

**Expected:** error recovery falls back to U1 again.

**Actual:** `RelaunchProcedure` logs `Error launching new launcher` with
`No launchable update was found` (`DatabaseLauncher.kt:79`) and the process dies.
The next cold start runs the embedded bundle.

### Why (from the 58.0.23 source)

- When U3 launches, the reaper (`ReaperSelectionPolicyFilterAware.kt:39-61`) keeps the launched update
  plus the newest `maxUpdatesToKeep - 1` older updates, without looking at failed launches.
  With the default `maxUpdatesToKeep: 2` it keeps U2 (failed) and deletes U1, the only good one.
- The embedded update's row is saved with status `READY` (`Loader.kt:279`), so the `EMBEDDED`
  check at the end of the reaper (`ReaperSelectionPolicyFilterAware.kt:64`) never protects it either.
- Error recovery relaunches from the database only (`RelaunchProcedure`), finds U3 and U2 failed and
  nothing else, and throws (`StartupProcedure.kt:288-290`).

**Workaround:** `"updates": { "maxUpdatesToKeep": 3 }` keeps U1 alive and U3 falls back to U1.

## What is in this repo

| Path | What |
| --- | --- |
| `index.js` | Throws at module scope when the bundle was exported as U2 or U3 (`EXPO_PUBLIC_UPDATE`). |
| `App.js` | Shows a big label: `embedded`, `U1`, plus `isEmbeddedLaunch` and `updateId`. |
| `server/` | A tiny expo-updates server (protocol 1, no code signing, no dependencies) on port 3000. |
| `scripts/export-updates.sh` | `npx expo export --platform android` three times into `dist/U1`, `dist/U2`, `dist/U3`. |
| `.github/workflows/android-release.yml` | Builds the release APK (prebuild + `assembleRelease`, debug keystore) twice: default config, and `maxUpdatesToKeep: 3`. |

`updates.url` is `http://localhost:3000/api/manifest`. The emulator reaches the server with `adb reverse`.
Cleartext HTTP is allowed (`expo-build-properties`, `usesCleartextTraffic`) only so this repro can use a local server.

## Steps to reproduce

1. Download the `app-release-maxUpdatesToKeep-default` APK from the latest
   [Android release APK](../../actions/workflows/android-release.yml) run (or build it the same way:
   `npx expo prebuild -p android && cd android && ./gradlew assembleRelease`).
2. Prepare the updates and start the server:

   ```sh
   npm ci
   npm run export-updates          # dist/U1, dist/U2, dist/U3
   npm run server                  # leave it running, it logs every manifest request
   ```

3. On an Android emulator:

   ```sh
   adb install -r app-release.apk
   adb reverse tcp:3000 tcp:3000
   adb logcat -v time -s expo-updates UpdatesErrorRecovery ReactHost AndroidRuntime
   ```

4. "Launch" below means a cold start: `adb shell am force-stop com.example.updatesreaperrepro && adb shell monkey -p com.example.updatesreaperrepro 1`, then wait ~10 s.

   | Step | Command | Launch | Screen |
   | --- | --- | --- | --- |
   | 1 | `npm run publish-update U1` | launch (downloads U1), launch again | `U1` |
   | 2 | `npm run publish-update U2` | launch (downloads U2), launch again | U2 crashes, falls back to `U1` |
   | 3 | `npm run publish-update U3` | launch (downloads U3), launch again | U3 crashes, **process dies** |
   | 4 | | launch | `embedded` |

   With the `app-release-maxUpdatesToKeep-3` APK the same steps end with U3 falling back to `U1`.

Known side effect, not part of this report: after the first crash the fallback can stay on the splash
screen (https://github.com/expo/expo/issues/53933).

## Observed logcat

See the bug report. Filled in from a run on an Android emulator (API 36, arm64).
