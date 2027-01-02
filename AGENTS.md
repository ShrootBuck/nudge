<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

- Use Bun only (`bun`, `bunx`). Do not use npm.
- When I ask to change the model or reasoning level in this project, assume I mean Nudge's AI configuration in `nudge.config.json`, unless I explicitly say this chat or Codex lol.
- Before changing Nudge's model or reasoning level, run `bun run models <provider>/<model>` to verify that the model is Nudge-compatible and supports the requested variant. Use the CLI output to confirm the model ID and variant in `nudge.config.json`.

## ui-sdk

Before using ui-sdk, follow the `ui-sdk` skill if installed and read `node_modules/@ui-sdk/react/docs/llms.txt`. When building a new component, also search `node_modules/@ui-sdk/react/docs/core.md` by heading and read `rendering.md` in the same directory.

## Database changes and deployment

[Coolify](https://coolify.zaydkrunz.com) is the source of truth for Nudge's production settings, secrets, storage, scheduled jobs, health checks and deployment history. Check the live application before deploying. Keep configuration values out of Markdown. The [Dockerfile](Dockerfile) and [startup script](scripts/start-production.sh) define how the app starts.

### Prepare a migration

- Check both `DIRECT_URL` and `DATABASE_URL` before any database command. Prisma prefers a nonempty `DIRECT_URL`. A localhost tunnel can point to production. Never run `db push`, `migrate dev`, `migrate reset` or data-loss flags against production.
- Use a disposable local database. Initialize an empty database with `bun run db:deploy`. For every change to `prisma/schema.prisma`, run `bun run db:migrate --name <description> --create-only`, review the SQL, then run `bun run db:migrate` and `bunx --bun prisma generate`. Commit the schema and migration together. Never change or delete applied migrations.
- Production already has the `0_init` baseline. Never execute its SQL against a populated database. For an existing unbaselined database, verify schema parity before marking it applied once with `prisma migrate resolve --applied 0_init`. Never automate that step at startup.

### Roll out safely

The startup script applies **all pending migrations** before Next.js starts. Preserve this behavior. Run migrations only at runtime with private database access. Do not add build-time migrations, a second migration hook, bulk content preparation or AI regeneration. Keep missing `preparedContent` lazy on read.

Compatible changes can ship in one release. For a drop, rename, type change or constraint that could break a running version, use separate deployments. Never rely on Coolify building every commit in a push or on queued builds running in order.

1. **Deploy compatibility first.** Check the live commit and the remote branch. Test the upgrade on a disposable database. Push only through the commit that supports the transition. Add new structures first, stop all reads and writes to obsolete ones, and check generated Prisma queries, workers and scheduled jobs. Keep destructive SQL out of this release.
2. **Wait for the rollout to finish.** Verify the exact commit and successful migration in Coolify, check public health and affected routes, and confirm all older containers have stopped. Complete and verify any required data migration separately. Stop here if any check fails or an old consumer still needs the schema.
3. **Deploy cleanup separately.** Recheck the remote branch, then push the release that removes obsolete structures. Verify the deployed commit, migration status, health, affected flows and retained data again. Never push both stages together or back-to-back without verification.

If a migration fails, inspect the failure and any partial SQL effects before resolving or retrying. App rollback leaves the database unchanged. Roll back only to a release compatible with the current schema.
