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

| Command                    | What it does                                                  |
| -------------------------- | ------------------------------------------------------------- |
| `npm start`                | Start the Expo dev server                                     |
| `npm run android`          | Start and open on Android                                     |
| `npm run ios`              | Start and open on iOS                                         |
| `npm run web`              | Start and open in the browser                                 |
| `npm run check`            | Lint + typecheck + tests (must be green for PRs)              |
| `npm run lint`             | ESLint                                                        |
| `npm run typecheck`        | `tsc --noEmit`                                                |
| `npm test`                 | Jest                                                          |
| `npm run test:watch`       | Jest in watch mode                                            |
| `npm run test:integration` | API tests against local Supabase (`src/api/__integration__/`) |
| `npm run format`           | Format all files with Prettier                                |
| `npm run format:check`     | Check formatting                                              |
| `npm run db:start`         | Start local Supabase (Docker)                                 |
| `npm run db:stop`          | Stop local Supabase                                           |
| `npm run db:reset`         | Recreate the local DB from migrations + seed                  |
| `npm run db:test`          | Run the pgTAP tests in `supabase/tests/`                      |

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
