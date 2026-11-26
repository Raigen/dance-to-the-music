# Dance To The Music

An app that suggests which dance fits a song, either from a curated song database or by analyzing the song's tempo. The app UI is in German.

## Requirements

- Node.js LTS (22 or newer) and npm
- To run the app: [Expo Go](https://expo.dev/go) or a development build on a device/simulator, or a web browser
- For the local database: Docker (Docker Desktop or another Docker-compatible runtime). The Supabase CLI is installed with `npm install`.

## Setup

```bash
git clone https://github.com/Raigen/dance-to-the-music.git
cd dance-to-the-music
npm install
cp .env.example .env   # then fill in the values
npm start              # starts the Expo dev server; press w for web, a for Android, i for iOS
```

`.env` holds the Supabase URL and anon key and the analyzer mode (`mock` or `native`). The app throws a clear error at startup if a variable is missing or invalid. Until local Supabase is set up, the placeholder values from `.env.example` are enough to start the app.

## Local Supabase

The database runs locally in Docker via the Supabase CLI. Config lives in `supabase/config.toml` (anonymous sign-in is enabled).

```bash
npm run db:start            # start the local stack
npx supabase status -o env  # print URLs and keys as env vars
```

Put `API_URL` and `ANON_KEY` from the `status -o env` output into `.env` as `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Studio runs at http://127.0.0.1:54323.

The first start downloads several Docker images and can take a few minutes.

## Commands

| Command                               | What it does                                                  |
| ------------------------------------- | ------------------------------------------------------------- |
| `npm start`                           | Start the Expo dev server                                     |
| `npm run android`                     | Start and open on Android                                     |
| `npm run ios`                         | Start and open on iOS                                         |
| `npm run web`                         | Start and open in the browser                                 |
| `npm run check`                       | Lint + typecheck + tests (must be green for PRs)              |
| `npm run lint`                        | ESLint                                                        |
| `npm run typecheck`                   | `tsc --noEmit`                                                |
| `npm test`                            | Jest                                                          |
| `npm run test:watch`                  | Jest in watch mode                                            |
| `npm run test:integration`            | API tests against local Supabase (`src/api/__integration__/`) |
| `npm run format`                      | Format all files with Prettier                                |
| `npm run format:check`                | Check formatting                                              |
| `npm run db:start`                    | Start local Supabase (Docker)                                 |
| `npm run db:stop`                     | Stop local Supabase                                           |
| `npm run db:reset`                    | Recreate the local DB from migrations + seed                  |
| `npm run db:test`                     | Run the pgTAP tests in `supabase/tests/`                      |
| `npm run build:android:dev:local`     | Local development build → `builds/dev.apk`                    |
| `npm run build:android:preview:local` | Local preview build → `builds/preview.apk`                    |
| `npm run build:android:prod:local`    | Local production build → `builds/prod.aab`                    |

## Native builds (Android)

Android builds use [EAS Build](https://docs.expo.dev/build/introduction/). `eas-cli` is not a dependency; it runs through `npx eas-cli`. All commands need a logged-in Expo account (`npx eas-cli login`) and the EAS project from `eas init` (`extra.eas.projectId` in `app.json`).

### Profiles (`eas.json`)

| Profile       | Output | Use                                                                                  |
| ------------- | ------ | ------------------------------------------------------------------------------------ |
| `development` | APK    | Development build with `expo-dev-client`; loads JS from `npm start` on your PC       |
| `preview`     | APK    | Standalone app with the JS bundled in, for testing on a phone without the dev server |
| `production`  | AAB    | Play Store bundle; `versionCode` is managed by EAS and incremented on every build    |

**Development build vs. Expo Go:** Expo Go is enough for plain JS/UI work. Use a development build as soon as the app needs native code or config that Expo Go does not ship (for example microphone/audio analysis or changes in `app.json` plugins). Rebuild the development build only when native dependencies or `app.json` change; JS changes reload over the dev server.

### Build in the cloud (EAS Workflows)

The workflow `.eas/workflows/build-android.yml` is started manually and takes the profile as input (default `preview`):

```bash
npx eas-cli workflow:run .eas/workflows/build-android.yml                      # preview
npx eas-cli workflow:run .eas/workflows/build-android.yml -F profile=development
```

The first build needs an Android keystore. EAS can only generate it interactively, so create it once with `npx eas-cli credentials --platform android` (or one interactive `npx eas-cli build --platform android --profile preview`) before using the workflow.

Or start it in the Expo dashboard under the project's Workflows (needs the GitHub repo linked in the project settings). The finished build has a download link and a QR code on its build page.

### PR preview updates (QR code)

Every non-draft pull request to `main` that changes app code or config runs `.eas/workflows/pr-preview.yml` (docs-only PRs skip it; extend its `paths` list when adding files such as a babel/metro config, config plugins or patches):

1. It publishes the PR's JavaScript as an [EAS Update](https://docs.expo.dev/eas-update/introduction/) (Android, on an update branch named like the git branch).
2. It computes the PR's native fingerprint and looks for an Android `development` build on EAS with the same fingerprint.
3. If one exists, a single PR comment shows the update QR code next to that build. If none exists (the PR changes native code, or the last matching build expired), the update QR is posted right away and a new development build is started on EAS; a second comment lists it when it is done (about 30 minutes, longer in the free queue).

Scan the update QR with the phone camera and the development build opens the PR's code; no dev server or checkout needed. Runs for the same PR are queued, so a quick second push reuses the first push's build instead of starting another one. When the git branch is deleted, `.eas/workflows/cleanup-preview-updates.yml` deletes its update branch.

One-time setup:

1. Link the GitHub repo to the Expo project (Expo dashboard → project settings → GitHub). Without it, EAS Workflows neither sees pull requests nor can comment on them.
2. Create the app's environment variables for the `preview` environment (Expo dashboard → Environment variables, or `npx eas-cli env:create --environment preview`): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, optionally `EXPO_PUBLIC_ANALYZER`. Set their visibility to **Plain text** or **Sensitive**, not **Secret**: secret values are not readable when the bundle is built. `EXPO_PUBLIC_*` values end up in the app, so only put public values there (the anon key, never the service role key). The update is bundled in the cloud, so it does not see your local `.env`; without them the app stops at start with "Invalid environment variables".
3. The Android keystore must exist on EAS, because builds in a workflow cannot create it (see "Build in the cloud" above). It does once one EAS Android build has succeeded.

No manual development build is needed: the first PR after this change has a new fingerprint, so its run builds one and posts it on the PR. Install that build and use it for later PRs until a PR changes native code.

Until Supabase is hosted (#75), point `EXPO_PUBLIC_SUPABASE_URL` at your PC's LAN address (for example `http://192.168.1.20:54321`): `npm run db:start` running, port 54321 allowed through the PC's firewall, phone on the same Wi-Fi. Plain `http://` only works in the development build; `preview` and `production` builds block cleartext traffic on Android.

An update only opens on a build with the same runtime version. It uses `runtimeVersion.policy: fingerprint`, a hash of the native parts of the project (native dependencies, native config in `app.json`). When a PR changes those, its update needs a new development build; an older build reports that no compatible update was found instead of crashing. On the first run, check that the found or new build's runtime version on expo.dev equals the update's runtime version.

**Cost:** only builds made on EAS are found (local `--local` builds are not registered there). Every new development build counts against the EAS plan's build quota, and internal builds expire on EAS (the first one here had a 14-day expiry), after which the next PR builds again. If the quota gets tight, delete the `build_dev`, `comment_new_build` and `comment_build_failed` jobs; the update QR and the lookup keep working.

### Build locally (WSL)

Local builds run on Linux/macOS only, so on Windows use WSL. Prerequisites inside WSL:

- Node.js LTS and npm, `npm install` done in the repo
- JDK 17 (`JAVA_HOME` set)
- Android SDK (command-line tools) with `ANDROID_HOME` set
- `npx eas-cli login`

Then run one of the `build:android:*:local` scripts. The output lands in `builds/` (git-ignored).

### Install on a phone with adb

1. On the phone: enable Developer options (tap "Build number" seven times) and turn on **USB debugging**.
2. Install the Android platform tools on **Windows** (or via Android Studio) so `adb` is on the `PATH`, connect the phone by USB and accept the debugging prompt on the phone. Run `adb` from PowerShell, not from WSL: WSL2 does not see USB devices without extra tooling (`usbipd`).
3. Get the APK onto Windows. For a WSL build, copy it out of WSL, for example `cp builds/preview.apk /mnt/c/Users/<you>/Downloads/` (inside WSL). For a cloud build, download the APK from the build page. (`npx eas-cli build:run --platform android --latest` downloads and installs the latest build too, but it targets emulators.)
4. Check the connection and install it (PowerShell):

```powershell
adb devices                                          # the phone must show up as "device"
adb install -r $env:USERPROFILE\Downloads\preview.apk  # -r replaces an installed version
```

A development build then needs the dev server: run `npm start` on the PC and open the project from the dev launcher (same Wi-Fi, or `adb reverse tcp:8081 tcp:8081` over USB).

Cloud and local EAS builds share the keystore stored on EAS, so they can replace each other. Installing a build signed with a different key (for example a debug build from `npx expo run:android`) fails with `INSTALL_FAILED_UPDATE_INCOMPATIBLE`; uninstall the app first (`adb uninstall de.falkentavio.dancetothemusic`).

## E2E smoke test (Maestro)

Two [Maestro](https://maestro.dev) flows in `.maestro/` click through the app on an Android phone or emulator. They run locally only, not in CI. Android is the tested path; the flows should work on the iOS simulator as well (it reaches `127.0.0.1` without `adb reverse`), but there is no iOS development build yet (#76).

| Flow                   | What it checks                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `.maestro/smoke.yaml`  | Search "Demo: Kaiserball" → open it → recommendation "Wiener Walzer" is shown → vote for it       |
| `.maestro/listen.yaml` | "Zuhören" with the mock analyzer → the measured result with matching dances is shown (about 15 s) |

`.maestro/subflows/launch.yaml` is shared by both: it clears the app data (so each run is a new anonymous user who can vote) and opens the development build on the dev server.

Prerequisites:

- The [Maestro CLI](https://docs.maestro.dev/getting-started/installing-maestro) (needs Java 17+). On Windows, install it in WSL or with the Windows instructions; it uses `adb` to reach the device.
- A **development build** installed on the device or emulator (see "Native builds" above).
- Local Supabase with the seed data, and `.env` pointing at it with `EXPO_PUBLIC_ANALYZER=mock`:

```bash
npm run db:start
npm run db:reset   # fresh seed data
npm start          # dev server on port 8081
```

On Android, forward the dev server and Supabase ports to the device, so `127.0.0.1` in the app reaches your PC (the default `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` then works on a phone too):

```bash
adb reverse tcp:8081 tcp:8081
adb reverse tcp:54321 tcp:54321
```

Run the flows:

```bash
maestro test .maestro/                # both flows
maestro test .maestro/smoke.yaml      # one flow
```

The flows load the app from `http://127.0.0.1:8081`. For another dev server address, pass it URL-encoded: `maestro test -e METRO_URL=http%3A%2F%2F192.168.1.20%3A8081 .maestro/`. Each smoke run adds one vote for "Demo: Kaiserball"; `npm run db:reset` removes them.

## Folder structure

```
app/          expo-router routes (every .tsx here is a screen)
__tests__/    tests for the routes in app/
src/          app code, imported via the @/* alias
  api/        Supabase calls + query hooks
  components/ UI building blocks
  domain/     pure logic (no React/Expo/Supabase imports)
  analyzer/   tempo analyzer interface + mock
  lib/        Supabase client, env, query client, database types
  test/       test factories and helpers
supabase/     migrations, seed data, pgTAP tests
assets/       icons and splash screen
```

Some of these folders are created by later tickets.

## Contributing

Work is planned as tickets in the GitHub issues (roadmap: #7). Rules for branches, PRs and the Definition of Done are in [AGENTS.md](AGENTS.md).
