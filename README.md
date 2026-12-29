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

## Contest problems

Each contest ID and problem index has independent content, reviews and statistics. The daily job refreshes the global catalog and checks contest standings for entries omitted from that feed. It checks never-synced finished contests on the next run, contests under seven days old daily, and older contests every 30 days by Tucson calendar date. Run `bun run jobs:daily --standings-only` for all outstanding standings checks under the daily job lock.

## Generate hints and solutions

The worker repairs confirmed incorrect answers first, then fills missing problems by descending contest ID and ascending problem index. Once those are covered, it refreshes published answers queued by admins, oldest first. Automatic runs stop after three attempts or an unsolvable verdict.

Run the worker on macOS or Linux with a GNU C++ compiler, Python 3, curl, and Poppler on your path. The agent can run shell commands and edit files with the worker account's permissions, so use a dedicated account.

1. Set `CACHE_REVALIDATION_URL` to the app that should receive the results (use `http://localhost:3000` for local development). Set the same `CACHE_REVALIDATION_SECRET` on the worker and the app. The worker talks to the app over HTTP and needs no database credentials.
2. Connect your provider with `bun run opencode -- auth login`. Run `bun run models` to list providers, then `bun run models <provider>` to see their models.
3. Copy [nudge.config.example.json](nudge.config.example.json) to `nudge.config.json`. Run `bun run models <provider>/<model>` and use the config it prints to select a compatible model and reasoning variant.

In a terminal, run `bun run opencode:next` to open the [OpenTUI](https://opentui.com/docs/) dashboard. It checks OpenCode and previews the next problem. The preview doesn't reserve it. Type the batch size, press **Tab** to set parallel jobs, and press **Enter** to start. Both fields default to one. Use **← / →** to adjust a value, **r** to refresh the preview, or **q** to leave.

Pass a count to skip setup and start immediately. Redirected input or output uses plain logs and defaults to one generation.

```sh
bun run opencode:next -- 1               # Start one generation
bun run opencode:next -- 10 --parallel 2 # Generate ten, two at a time
bun run opencode:next -- --dry-run       # Check config and preview only
bun run opencode:next -- 10 --plain      # Stream logs in a terminal
```

The dashboard follows the newest active job. Select a job with **↑ / ↓** or a click, scroll its activity with **Page Up / Page Down**, and press **End** to follow live work again. The progress bar counts finished attempts. New runs count output and reasoning tokens across the entire OpenCode session. On `/data`, older writeups retain their original counts, including input and cache usage, until a replacement is published.

Press **p** to pause or resume new claims, **q** to finish claimed jobs and exit, or **Ctrl+C** to interrupt. When the dashboard closes, a single generation prints its result and links. Larger batches print a summary plus any warnings and errors. Use `--plain` for per-job output. If a result upload fails after retries, run the printed `opencode:resume` command to upload the saved result.
