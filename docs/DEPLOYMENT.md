# Deploying Lattice

## How changes flow

```
feature/*  ──PR──▶  main  ──PR──▶  develop  ──PR──▶  production
                      │                                  ▲
                      └──────────────PR──────────────────┘
```

| Branch | What it's for | What a merge does |
| --- | --- | --- |
| `main` | Every change lands here first. | Runs CI. Deploys nothing. |
| `develop` | The dev environment. | Deploys to **dev**: dev Supabase + `develop.<project>.pages.dev` |
| `production` | The prod environment. | Deploys to **prod**: prod Supabase + `<project>.pages.dev` |

Until the prod Supabase project exists, the `production` environment points at the dev project.

## Rules on `develop` and `production`

- Changes only arrive through a pull request. No direct pushes, force-pushes or deleting the branch.
- `develop` only accepts PRs from `main`. `production` accepts PRs from `develop` or `main`. A feature branch can't skip `main` (the **Promotion source** check enforces this).
- CI (**App**, **Database**) must pass.
- **Merge commits only.** Squashing a promotion PR makes a new commit that `main` doesn't have, and the next promotion shows changes that are already there or fake conflicts. (Feature PRs into `main` can still be squashed.)
- Never commit directly to `develop` or `production`, even for a hotfix: fix it on `main` and promote. Then the deploy branches are always copies of an earlier `main` and promotions never conflict.

`main → production` skips dev. That's allowed, but if the PR adds migrations that `develop` doesn't have yet, the check shows a warning: those migrations would run on the prod database without a rehearsal on dev.

## Promoting

1. Open a PR from `main` into `develop` (or `develop`/`main` into `production`). Title it like `Promote main to develop`.
2. Wait for the checks.
3. Merge with **Create a merge commit**.
4. Watch **Actions → Deploy**. When it's done, the run shows the URL.

## What a deploy does

`.github/workflows/deploy.yml`, on every push to `develop` or `production`:

1. **Checks**: the same CI as pull requests.
2. **Database migrations**: applies any files in `supabase/migrations/` that this environment's database hasn't run yet (`supabase db push`). The CLI records what it applied in `supabase_migrations.schema_migrations`, so a migration never runs twice.
3. **Web**: builds the web app with this environment's Supabase URL and key baked in (`expo export --platform web`), then uploads it to Cloudflare Pages.

If an environment's secrets aren't set yet, steps 2 and 3 skip with a notice instead of failing.

Two deploys of the same branch never run at once: a newer merge waits for the running one to finish.

## Settings per environment

Set these in **GitHub → Settings → Environments → `development` / `production`**. Values that are the same for both can go under **Settings → Secrets and variables → Actions** at the repository level instead; an environment's own value wins if both exist.

| Name | Kind | Where it's from | Same for both? |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Variable | Supabase → Project Settings → API | No (same until prod exists) |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Variable | Supabase → Project Settings → API keys (**publishable**, never the secret key) | No (same until prod exists) |
| `SUPABASE_DB_URL` | Secret | Supabase → **Connect** → **Session pooler** connection string, with your database password filled in | No (same until prod exists) |
| `CLOUDFLARE_PAGES_PROJECT` | Variable | The Pages project name, e.g. `lattice` | Yes: repository level |
| `CLOUDFLARE_API_TOKEN` | Secret | Cloudflare API token (below) | Yes: repository level |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Cloudflare dashboard → Workers & Pages | Yes: repository level |

Use the **Session pooler** string, not the direct connection: GitHub's runners only have IPv4, and Supabase's direct connection is IPv6.

The two `EXPO_PUBLIC_*` values end up inside the website's JavaScript, which is fine: they're public by design, and row-level security protects the data. Everything else is a secret.

## One-time setup

### 1. Cloudflare Pages (free; no domain needed)

1. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Create the Pages project from your computer, with `production` as its production branch:
   ```sh
   npx wrangler login
   npx wrangler pages project create lattice --production-branch=production
   ```
   If `lattice` is taken, Cloudflare gives the site a suffix (e.g. `lattice-4xk.pages.dev`). The deploy works out the real address on its own.
3. Create an API token: **My Profile → API Tokens → Create Token → Custom token**, permission **Account → Cloudflare Pages → Edit**, limited to your account.
4. Copy your **Account ID** from the Workers & Pages page.
5. Add `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (secrets) and `CLOUDFLARE_PAGES_PROJECT` (variable) at the repository level.

### 2. Supabase

1. Add the three Supabase values to the `development` environment, and the same three to `production` for now.
2. **Record the migrations that are already applied (once per database).** The dev project's tables were created by running the migration files in the SQL Editor, so the CLI has no record of them, and `db push` would try to create every table again. The deploy notices this and stops with a message. To fix it, run once from the repo on your computer:
   ```sh
   npx supabase migration repair --status applied \
     20261128000000 20261129000000 20261129000100 20261130000000 \
     --db-url "<the SUPABASE_DB_URL value>"
   ```
   List only the migrations that are really in the database (all four, if you ran every file). After this, the pipeline applies only new ones.
3. A brand-new project (like the future prod one) needs none of this: the first deploy applies every migration in order. After that, switch the `production` environment's three Supabase values to the new project. No code changes.

New migrations no longer go through the SQL Editor: merge them, and the next deploy applies them.

### 3. Check it

Promote `main` to `develop`. The deploy's summary shows the URL, and the **Environments** panel on the repo's home page links to the latest dev and prod deploys.

## Later: iOS and Android

They become two more jobs at the bottom of `deploy.yml` (EAS Build + EAS Submit), running after `web` with their own per-environment settings. See Trello card 07b.

## The web version today

On web, the diagram canvas shows a placeholder: Skia needs CanvasKit loaded before it can draw in a browser (`src/ui/canvas/DiagramCanvas.web.tsx`). Lessons, questions and progress all work.
