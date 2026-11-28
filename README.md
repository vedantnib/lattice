# Lattice

Learn system design one small concept at a time: read a bite-sized lesson, check your understanding, then practice by drawing a design.

One codebase (Expo + React Native + TypeScript) ships to iOS, Android and web.

## Feature 1: content model, concept map, lesson screen

- **Content model** (`src/core/content/types.ts`): Concept → Lesson → Practice problem → Rubric + reference design. Concepts link through `prerequisites`.
- **Validation** (`src/core/content/validate.ts`): catches duplicate ids, unknown or draft prerequisites, prerequisite cycles, bad check-question answers and broken reference diagrams.
- **Unlocking** (`src/core/progress/unlock.ts`): a concept unlocks when all its prerequisites are complete. Drafts show as "coming soon".
- **Content** (`content/`): Caching and CDNs are written; Load balancing, Replication & sharding and Message queues are drafts.
- **Screens** (`app/`): concept map (`index.tsx`) and lesson screen (`concept/[id].tsx`) with a check question. Answering it correctly unlocks "Mark complete".

`src/core/` has no React Native imports, so the same code can run in tests and in Supabase edge functions later.

Not in this feature yet: saved progress (in memory only until the Supabase feature), practice problems and the drawing canvas.

## Run it

1. Create an Expo app with the current SDK:
   ```sh
   npx create-expo-app@latest lattice
   cd lattice
   ```
2. Remove the starter screens. If the template has a `reset-project` script, run `npm run reset-project`; otherwise delete its `app/` folder.
3. Copy `app/`, `src/`, `content/` and `tsconfig.core.json` from this folder into the project.
4. Start it:
   ```sh
   npx expo start
   ```
   Scan the QR code with Expo Go on your phone, or press `w` for the web version.

## Tests

```sh
npm install -D tsx
npx tsx --test src/core/__tests__/*.test.ts
```

Add it as a script in `package.json`: `"test:core": "tsx --test src/core/__tests__/*.test.ts"`.

## Adding a concept

1. Create `content/<concept>.ts` exporting a `Concept`.
2. Add it to `content/index.ts`.
3. Run the tests. `the real catalog is valid` fails with a clear message if something is wrong.
