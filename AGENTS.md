# AGENTS.md

Rules for coding agents (and humans) working on this repo. The ticket plan lives in GitHub issues: the roadmap is #7, each ticket `T-xxx` has its own issue.

## Working on tickets

- **One ticket = one branch = one PR.** Only change files within the ticket's scope. If something is missing that another ticket is supposed to deliver: stop and report it, do not build it yourself.
- **Respect dependencies** (`Depends on`). Only start a ticket once its dependencies are merged.
- Link the PR to its ticket issue (`Closes #n`).

## Definition of Done

- `npm run check` is green (lint + typecheck + test)
- for DB tickets, additionally `npm run db:reset && npm run db:test` green
- acceptance criteria checked off individually in the PR description
- no `any`, no commented-out code blocks, no new dependencies other than those named in the ticket

## Language

Code, identifiers and commits in English. UI texts are translated with i18next:

- UI texts live in `src/i18n/locales/<language>/<namespace>.json`; components read them with `useTranslation()`. No hard-coded UI strings in components.
- German (`de`) is the source language and the fallback; its keys define the typed `t()` keys, so a misspelt key fails `npm run typecheck`.
- Every new string needs a German and an English entry (natural English, not a literal translation). `src/i18n/locales.test.ts` checks that both languages have the same keys.

## Stack

Expo (current stable SDK, development build), TypeScript strict, expo-router, TanStack Query, TanStack Form (forms, validated with the zod schemas), Supabase (Postgres, local via CLI), zod, Jest + React Native Testing Library, pgTAP.

## Target structure

```
app/                    # expo-router routes (no other files here: every .tsx is a route)
  (tabs)/listen.tsx  search.tsx  dances.tsx  info.tsx
  recording/[id].tsx
  measured.tsx
  recording/new.tsx
  tap.tsx
src/                    # imported via the @/* alias
  api/                  # Supabase calls + query hooks
  components/           # UI building blocks
  domain/               # pure logic, no imports from react/expo/supabase
  analyzer/             # analyzer interface + mock
  lib/                  # supabase client, env, query client, database.types.ts
  i18n/                 # i18next setup + locales/<language>/<namespace>.json
  test/                 # factories, test utils
supabase/
  migrations/  seed.sql  tests/
__tests__/              # tests for routes in app/ (tests for src/ sit next to the code)
```

## Expo specifics

Expo ships breaking changes with every SDK release, so do not rely on memory for Expo or React Native APIs.

- Check the `expo` major version in `package.json` and read the matching docs: `https://docs.expo.dev/versions/v<major>.0.0/`. Index with corrections for LLMs: https://docs.expo.dev/llms.txt
- Add packages with `npx expo install <package>` (picks SDK-compatible versions), never plain `npm install <package>`. Put tooling in `devDependencies` (`npx expo install <package> -- --save-dev`).
- `ios/` and `android/` are generated (Continuous Native Generation) and git-ignored. Configure native behaviour in `app.json` and config plugins only.
- Environment variables are read through `@/lib/env` only, never `process.env` directly.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (`gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
