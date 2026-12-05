# Nudge

Stuck on a Codeforces problem? Reveal one hint at a time and keep solving. When you want the full walkthrough, open the editorial and solution code. [Browse problems on nudge.wiki](https://nudge.wiki)

Nudge syncs the problem catalog from Codeforces. A local OpenCode worker generates hints, editorials, and solutions. The Next.js app stores them in PostgreSQL and serves them to readers.

## Run locally

You'll need Bun 1.4.5 and an empty local PostgreSQL database. Copy [.env.example](.env.example) to `.env` and set `DATABASE_URL` to your local connection string. Leave `DIRECT_URL` empty unless you need a separate local migration connection. Prisma uses it first when set.

```sh
bun install --frozen-lockfile
bun run db:deploy
bun run dev
```

Open [localhost:3000](http://localhost:3000). Run `bun run check` for lint, type checking, and tests. For schema changes, follow the [migration workflow](AGENTS.md#database-changes-and-deployment).

## Generate hints and solutions

Run the worker on macOS or Linux with a GNU C++ compiler, Python 3, curl, and Poppler on your path. The agent can run shell commands and edit files with the worker account's permissions, so use a dedicated account.

1. Set `CACHE_REVALIDATION_URL` to the app that should receive the results (use `http://localhost:3000` for local development). Set the same `CACHE_REVALIDATION_SECRET` on the worker and the app. The worker talks to the app over HTTP and needs no database credentials.
2. Connect your provider with `bun run opencode -- auth login`. Run `bun run models` to list providers, then `bun run models <provider>` to see their models.
3. Copy [nudge.config.example.json](nudge.config.example.json) to `nudge.config.json`. Run `bun run models <provider>/<model>` and use the config it prints to select a compatible model and reasoning variant.

```sh
bun run opencode:next -- --dry-run       # Check config and preview the next problem
bun run opencode:next                   # Generate one problem
bun run opencode:next -- 10 --parallel 2 # Generate ten, two at a time
```

During a batch, press **p** to pause or resume new claims, **q** to finish active jobs and exit, or **Ctrl+C** to interrupt. If a result upload fails after retries, run the printed `opencode:resume` command to upload the saved result.

## Deployment

Pushes to `main` deploy the [Dockerfile](Dockerfile) through Coolify on port 3000. The [startup script](scripts/start-production.sh) applies committed migrations and publishes static assets before starting Next.js.

- **Storage.** Mount persistent storage at `/data/transcripts` and bind-mount the host's `/data/nudge/next-static` at `/data/next-static`. Both must be writable by UID 1000. When adding the static mount to an existing deployment, seed it with the running release's `/app/.next/static/.` before rollout.
- **Daily jobs.** Schedule `bun run jobs:daily` at `0 7 * * *` (midnight in Tucson) to sync Codeforces problems and send the report digest.
- **Health and backups.** Use `bun scripts/healthcheck.ts` for the container health check. Back up PostgreSQL and the transcript volume together.

### PostHog error tracking

Nudge reports browser exceptions and production Next.js request failures to the existing US PostHog project. Browser reporting follows the site's analytics opt-out. Server reporting sends the route pattern and can link to an existing PostHog session. Request bodies and raw headers are not attached.

For readable production stack traces, supply a BuildKit secret named `HOG_PERSONAL_API_KEY` on the Coolify build with PostHog scope `error_tracking:write` for project `792069`. The Docker build reads the mounted secret during `next build`, uploads maps, and deletes them before packaging static assets. Coolify's `SOURCE_COMMIT` build argument identifies the release. Without the secret, builds still capture exceptions with generated stack frames.
