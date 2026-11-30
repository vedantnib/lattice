# Lattice

Learn system design one small concept at a time: read a bite-sized lesson, check your understanding, then practice by drawing a design.

One codebase (Expo + React Native + TypeScript) ships to iOS, Android and web.

## Feature 1: content model, concept map, lesson screen

- **Content model** (`src/core/content/types.ts`): Concept → Lesson → Practice problem → Rubric + reference design. Concepts link through `prerequisites`.
- **Validation** (`src/core/content/validate.ts`): catches duplicate ids, unknown or draft prerequisites, prerequisite cycles, bad check-question answers and broken reference diagrams.
- **Unlocking** (`src/core/progress/unlock.ts`): a concept unlocks when all its prerequisites are complete. Drafts show as "coming soon".
- **Content** (`content/`): all five MVP concepts are written: Caching, Load balancing, CDNs (after Caching), Replication & sharding (after Caching) and Message queues (after Load balancing). Each has a lesson, a check question and a practice problem with a reference design.
- **Screens** (`app/`): concept map (`index.tsx`) and lesson screen (`concept/[id].tsx`) with a check question. Answering it correctly unlocks "Mark complete".

`src/core/` has no React Native imports, so the same code can run in tests and in Supabase edge functions later.

Not in this feature yet: saved progress (in memory only until the Supabase feature), practice problems and the drawing canvas.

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

Lesson content ships inside the app. Supabase stores only user data: completed concepts and saved diagrams. The schema is in `supabase/migrations/`, and every table has row-level security, so each user can only read and write their own rows.

One-time setup:

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor**, paste the contents of `supabase/migrations/20261128000000_init.sql` and run it.
3. Copy `.env.example` to `.env` and fill in the project URL and **publishable** key (Project Settings → API keys). Never put the secret key in the app.
4. Under **Authentication**, turn on **anonymous sign-ins**. Students start as guests, so the app signs them in anonymously on first launch.
5. Restart `npx expo start` so Expo picks up the new `.env`.

Without a `.env` the app still runs, but progress is kept in memory only and the concept map shows a warning.

`.env` is git-ignored. The publishable key is safe to ship in the app; row-level security is what protects the data.

## Tests

```sh
npm test
```

## Adding a concept

1. Create `content/<concept>.ts` exporting a `Concept`.
2. Add it to `content/index.ts`.
3. Run the tests. `the real catalog is valid` fails with a clear message if something is wrong.
