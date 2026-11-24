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

Every pull request to `main` runs `.eas/workflows/pr-preview.yml`: it publishes the PR's JavaScript as an [EAS Update](https://docs.expo.dev/eas-update/introduction/) (Android, update branch `pr-<number>`) and posts a comment with a QR code on the PR. Scan it with the phone camera and the development build opens the PR's code; no dev server or checkout needed.

One-time setup:

1. Link the GitHub repo to the Expo project (Expo dashboard → project settings → GitHub). Without it, EAS Workflows neither sees pull requests nor can comment on them.
2. Create the app's environment variables for the `preview` environment (Expo dashboard → Environment variables, or `npx eas-cli env:create --environment preview`): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, optionally `EXPO_PUBLIC_ANALYZER`. The update is bundled in the cloud, so it does not see your local `.env`; without them the app stops at start with "Invalid environment variables". Until Supabase is hosted (#75), use your PC's LAN address (for example `http://192.168.1.20:54321`), with `npm run db:start` running and the phone on the same Wi-Fi.
3. Install a development build that contains `expo-updates` (any build made after this change).

An update only runs on a build with the same runtime version (`runtimeVersion.policy: appVersion`, so `version` in `app.json`). A PR that adds a native dependency or changes native config in `app.json` needs a new development build; bump `version` in that PR so old builds don't load an incompatible update.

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
