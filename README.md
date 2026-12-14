# Nudge

Stuck on a Codeforces problem? Reveal one hint at a time and keep solving. When you want the full walkthrough, open the editorial and solution code. [Browse problems on nudge.wiki](https://nudge.wiki)

Nudge syncs the problem catalog from Codeforces. A local OpenCode worker generates hints, editorials, and solutions. The Next.js app stores them in PostgreSQL and serves them to readers.

The [analytics guide](docs/analytics.md) explains how Nudge measures discovery, hint use, and return visits.

## Run locally

You'll need Bun 1.4.5 and an empty local PostgreSQL database. Copy [.env.example](.env.example) to `.env` and set `DATABASE_URL` to your local connection string. Leave `DIRECT_URL` empty unless you need a separate local migration connection. Prisma uses it first when set.

```sh
bun install --frozen-lockfile
bun run db:deploy
bun run dev
```

Open [localhost:3000](http://localhost:3000). Run `bun run check` for lint, type checking, and tests. For database changes and production releases, follow the [migration and deployment guide](AGENTS.md#database-changes-and-deployment).

## Shared contest problems

Codeforces can list a shared problem under just one division in the global catalog. Nudge keeps a single write-up and uses each division's standings to map the other problem ID to it. Contest pages and ID searches display the local index and link to the original write-up.

After the catalog sync, `bun run jobs:daily` checks up to 24 paired contests per run, starting with unchecked rounds and revisiting successful checks after 90 days. To accelerate a backfill on a synced database, `bun run jobs:daily --aliases-only` checks up to 60 contests under the same lock. It skips the other jobs and reports how many checks remain. Ambiguous matches fail the affected check and preserve existing aliases.

## Generate hints and solutions

The worker repairs confirmed incorrect answers first, then fills missing problems by descending contest ID and ascending problem index. Once those are covered, it refreshes published answers queued by admins, oldest first. Automatic runs stop after three attempts or an unsolvable verdict.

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
