# Dance To The Music

An app that suggests which dance fits a song, either from a curated song database or by analyzing the song's tempo. The app UI is in German.

## Requirements

- Node.js LTS (22 or newer) and npm
- To run the app: [Expo Go](https://expo.dev/go) or a development build on a device/simulator, or a web browser

## Setup

```bash
git clone https://github.com/Raigen/dance-to-the-music.git
cd dance-to-the-music
npm install
cp .env.example .env   # then fill in the values
npm start              # starts the Expo dev server; press w for web, a for Android, i for iOS
```

`.env` holds the Supabase URL and anon key and the analyzer mode (`mock` or `native`). The app throws a clear error at startup if a variable is missing or invalid. Until local Supabase is set up, the placeholder values from `.env.example` are enough to start the app.

## Commands

| Command                | What it does                                     |
| ---------------------- | ------------------------------------------------ |
| `npm start`            | Start the Expo dev server                        |
| `npm run android`      | Start and open on Android                        |
| `npm run ios`          | Start and open on iOS                            |
| `npm run web`          | Start and open in the browser                    |
| `npm run check`        | Lint + typecheck + tests (must be green for PRs) |
| `npm run lint`         | ESLint                                           |
| `npm run typecheck`    | `tsc --noEmit`                                   |
| `npm test`             | Jest                                             |
| `npm run test:watch`   | Jest in watch mode                               |
| `npm run format`       | Format all files with Prettier                   |
| `npm run format:check` | Check formatting                                 |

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
