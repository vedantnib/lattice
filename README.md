# Lattice

Learn system design one small concept at a time: read a bite-sized lesson, check your understanding, then practice by drawing a design.

One codebase (Expo + React Native + TypeScript) ships to iOS, Android and web.

## How the code is organised

- **`src/models/`**: Lattice's objects: `Concept`, `Lesson` (typed content blocks), `Question`, `PracticeProblem`, `DiagramDoc`, `Catalog`. Each has a `*FromRow` mapper that turns a database row into the object, and `buildCatalog` assembles them. Malformed JSON from the database is skipped, not fatal.
- **`src/core/`**: pure logic with no React Native imports: content validation, unlocking, and the diagram editor. Runs in tests and could run in Supabase edge functions.
- **`src/lib/`**: Supabase access (content, progress, diagrams, answer attempts).
- **`src/state/`**: React providers: `ContentProvider` (lessons, cached on the device for offline use) and `ProgressProvider` (guest sign-in and completed concepts).
- **`app/`**: screens: concept map, lesson, practice (draw → compare → self-grade), canvas test.

The learning loop: read a lesson → answer a check question from the lesson's bank → draw a design for the practice problem → compare with the reference and tick the rubric → the concept is complete and the next ones unlock.

Content lives in the database, not in the app. Screens never import lessons; they read them from `useContent()`.

## Before you open the project: Expo setup

Do these once per computer and phone.

1. **Node 22.13 or newer** (Expo SDK 58 needs it). Check with `node -v`.
2. **A free Expo account** at [expo.dev](https://expo.dev). You'll also need it later for EAS builds.
3. **Sign in on your computer:**
   ```sh
   npx expo login
   npx expo whoami   # confirms which account you're signed in as
   ```
4. **Install Expo Go on your phone** from the App Store or Play Store, keep it updated (it only runs the latest Expo SDK), and **sign in with the same account**. Expo Go refuses to open the project if the phone and computer are signed in differently.
5. **iPhone only:** allow Expo Go under Settings → Privacy & Security → Local Network, or the phone can't reach your computer.
6. **Same Wi-Fi:** your phone and computer must be on the same network (not cellular, and not guest or office Wi-Fi that isolates devices).

## Run it

```sh
git clone https://github.com/vedantnib/lattice.git
cd lattice
npm install
npx expo start
```

- **iPhone:** scan the QR code with the Camera app and tap the banner to open Expo Go.
- **Android:** scan it from inside Expo Go.
- **Web:** press `w`.

If Expo asks to install TypeScript packages, say yes.

### Troubleshooting

| What you see | Fix |
| --- | --- |
| "You need to be signed in to Expo Go and Expo CLI" | Run `npx expo login` and sign in to Expo Go with the same account, then restart `npx expo start` |
| Phone can't connect, or loads forever | Check the Wi-Fi and Local Network steps above, or run `npx expo start --tunnel` |
| Expo Go says the SDK version isn't supported | Update Expo Go from the app store |
| `npm warn EBADENGINE` during install | Upgrade Node to 22.13 or newer |

## Backend (Supabase)

Supabase stores the lesson content (concepts, lessons, question banks, practice problems) and user data (completed concepts, saved diagrams, answers picked). The schema is in `supabase/migrations/`. Every table has row-level security: anyone can read published content but nobody can change it from the app, and each user can only read and write their own data.

One-time setup:

1. Create a free project at [supabase.com](https://supabase.com).
2. Apply the schema. For the dev and prod projects the deploy pipeline does this (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)). For any other project, open the **SQL Editor** and run each file in `supabase/migrations/` in filename order; the `..._seed_mvp_content.sql` file loads the five MVP concepts.
3. Copy `.env.example` to `.env` and fill in the project URL and **publishable** key (Project Settings → API keys). Never put the secret key in the app.
4. Under **Authentication**, turn on **anonymous sign-ins**. Students start as guests, so the app signs them in anonymously on first launch.
5. Restart `npx expo start` so Expo picks up the new `.env`.

Without a `.env`, lessons can't load (the app shows why). Once lessons have loaded once, they're cached on the device and open offline.

`.env` is git-ignored. The publishable key is safe to ship in the app; row-level security is what protects the data.

## Tests and CI

```sh
npm test            # unit tests (core logic, models)
npm run typecheck   # TypeScript, against the real React Native / Expo / Skia types
```

Every pull request, every push to `main` and every deploy runs **CI** (`.github/workflows/ci.yml`) with two jobs:

- **App:** `npm ci`, type-check, unit tests, and `expo install --check` (package versions match the Expo SDK).
- **Database:** a fresh Postgres, every file in `supabase/migrations/` applied in order (the seed twice, to prove it's safe to re-run), then the tests in `supabase/tests/`. They check that each user only sees their own data, that students can't change content, that answers are graded by the database, and that constraints reject bad content.

To run the database tests locally, point `npm run test:db` at a **throwaway** Postgres, never your Supabase project:

```sh
docker run --rm -d -p 5433:5432 -e POSTGRES_PASSWORD=postgres --name lattice-db postgres:17
DATABASE_URL=postgres://postgres:postgres@localhost:5433/postgres npm run test:db
docker stop lattice-db
```

Adding a migration? Add assertions for it in `supabase/tests/` (helpers: `tests.ok`, `tests.eq`, `tests.fails`).

## Deploying

Every change merges into `main` first. Promote `main` → `develop` to deploy dev, and `develop` (or `main`) → `production` to deploy prod. Each deploy runs CI, applies new migrations to that environment's database, and publishes the web app to Cloudflare Pages. Branch rules, settings and one-time setup are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Adding or editing content

All content is in Supabase. Edit it in the **Table Editor**; changes reach the app the next time it opens, with no new build.

- **Add a question:** insert a row in `questions` with the lesson's `lesson_id`, a `prompt`, `options` (2–6), the `answer_index` of the right option (counting from 0), an `explanation` and `published = true`. Each time a lesson opens, the app picks one published question from its bank.
- **Add a concept:** insert into `concepts` (status `draft` shows it as "coming soon"), add rows to `concept_prerequisites`, then a `lessons` row and its `questions` and `practice_problems`. Set everything to published and the concept to `published` when it's ready.
- **Lesson `blocks`** are a JSON array of `heading`, `paragraph`, `bullets`, `callout`, `tradeoffs` and `diagram` blocks. Copy an existing lesson's blocks as a template.

The database rejects malformed content (for example an `answer_index` past the last option). If a concept still has a problem, such as no questions, the app shows it as "coming soon" and logs why instead of crashing.

