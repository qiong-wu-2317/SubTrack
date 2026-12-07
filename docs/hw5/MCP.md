# MCP integration: Prisma MCP server

SubTrack's database is Prisma 6 on SQLite (ADR-2). The Prisma CLI that the project already installs
(`prisma` 6.19.3) includes a local MCP server, `prisma mcp`. Connecting it lets Claude Code check and
apply migrations through typed tools instead of shell commands, with each tool gated by its own
permission rule.

## What it enables

The server exposes four tools (from its `tools/list` response):

| Tool | What it does | Permission in `.claude/settings.json` |
|---|---|---|
| `migrate-status` | `prisma migrate status`: compares `prisma/migrations/` with the database | **allow** (read-only) |
| `migrate-dev` | `prisma migrate dev --name <name>`: creates a migration from `schema.prisma`, applies it, regenerates the client | **ask** (same as `npm run db:migrate *`) |
| `Prisma-Studio` | starts Prisma Studio, a browser UI for the data (port 5555) | **ask** (starts a long-running server) |
| `migrate-reset` | `prisma migrate reset --force`: **drops all data** | **deny** (same as `npx prisma migrate reset *`) |

**Why the permission rules matter.** `.claude/settings.json` already denied `prisma migrate reset` as
a Bash command. An MCP tool is not a Bash command, so that rule doesn't cover `migrate-reset`.
Without its own `mcp__prisma__migrate-reset` deny rule, the MCP server would offer a way around the
policy. The four rules apply the existing database policy to the MCP tools.

What it does **not** do: there is no SQL or query tool for a local SQLite database. The Prisma Postgres
tools (create a database, sign in) only appear for Prisma's hosted Postgres, which SubTrack doesn't use.
To look at data, use `Prisma-Studio`.

## Setup (how to reproduce)

Prerequisites: the normal project setup from `CLAUDE.md`
(`cp .env.example .env && npm install && npm run db:migrate && npx prisma db seed`).

1. **Add the server at project scope** from the repo root. This writes `.mcp.json`, which is committed
   so every clone gets it:

   ```bash
   claude mcp add --scope project prisma -- npx --no-install prisma mcp
   ```

   `--no-install` makes `npx` use the project's own `node_modules/.bin/prisma` (6.19.3). It never
   downloads a different version, so no new dependency is added.

   Resulting [`.mcp.json`](../../.mcp.json):

   ```json
   {
     "mcpServers": {
       "prisma": { "type": "stdio", "command": "npx", "args": ["--no-install", "prisma", "mcp"], "env": {} }
     }
   }
   ```

2. **Add the permission rules** to [`.claude/settings.json`](../../.claude/settings.json). These are
   already committed:

   ```json
   "allow": [ "mcp__prisma__migrate-status" ],
   "ask":   [ "mcp__prisma__migrate-dev", "mcp__prisma__Prisma-Studio" ],
   "deny":  [ "mcp__prisma__migrate-reset" ]
   ```

3. **Approve and check it.** Project-scoped servers need a one-time approval. Start `claude` in the
   repo and accept the `prisma` server, or approve it when the desktop app asks. Then:

   ```bash
   claude mcp list
   ```

   Before approval it shows `prisma: npx --no-install prisma mcp - ⏸ Pending approval`, and after
   approval it shows `✓ Connected`. Inside a session, `/mcp` lists the server and its 4 tools.
   In this project the server was approved in the Claude desktop app, where the demo session ran.
   The terminal `claude mcp list` keeps its own approval, so it still reports *Pending approval*
   until the server is accepted in a terminal `claude` session as well.

4. **Use it.** Ask for a schema change in plain language (e.g. "add the Payment model and migrate it with
   the Prisma MCP server"). Claude calls `mcp__prisma__migrate-status` and `mcp__prisma__migrate-dev`
   itself, and asks before each `migrate-dev`.

## Demonstrated workflow: the Payment table for US-6 (issue #12)

**Task:** the database slice of issue #12 (US-6, log a payment). Add a `Payment` model with an additive
migration named `add_payments` and a repo layer, test-first, using the MCP server for every migration
step. It ran in a separate Claude Code session started from the main one. Full log:
[`mcp-demo-transcript.md`](mcp-demo-transcript.md).

| # | Step | How |
|---|---|---|
| 1 | Baseline | **MCP `migrate-status`** |
| 2 | Read issue #12, PRD Payment entity, schema, repo, test setup; plan (schema change → plan mode rule in `CLAUDE.md`) | Bash reads, `AskUserQuestion`. The user chose **Approve** |
| 3 | Red: `src/server/repo/payments.test.ts`. It failed because the repo module was missing | Vitest, commit `e13be5e` |
| 4 | `model Payment` in `schema.prisma`, `PaymentRecord` domain type | edit |
| 5 | Create and apply the migration | **MCP `migrate-dev` `{name: "add_payments"}`** |
| 6 | Confirm | **MCP `migrate-status`** |
| 7 | `src/server/repo/payments.ts` (`createPayment`, `listPaymentsForSubscription`, rows mapped to `PaymentRecord`); green; `npm run check`, `test:coverage`, `build` | commit `bbcf50a` |
| 8 | Look at the data | **MCP `Prisma-Studio`**: it started Studio on :5555, then the session was stopped by the user, and the server was shut down |

### Every MCP call

| Tool | Input | Result (from the tool output) |
|---|---|---|
| `migrate-status` | `projectCWD: <repo>` | `1 migration found in prisma/migrations` · `Database schema is up to date!` |
| `migrate-dev` | `name: "add_payments"`, `projectCWD: <repo>` | `Applying migration 20261207020534_add_payments` · created `prisma/migrations/20261207020534_add_payments/migration.sql` · `Your database is now in sync with your schema.` · `Generated Prisma Client (v6.19.3)` |
| `migrate-status` | `projectCWD: <repo>` | `2 migrations found in prisma/migrations` · `Database schema is up to date!` |
| `Prisma-Studio` | `projectCWD: <repo>` | Studio started (`prisma studio` listening on :5555); the call was still open when the session was stopped |

The generated migration ([`migration.sql`](../../prisma/migrations/20261207020534_add_payments/migration.sql))
is additive. It creates `Payment` with `amountCents INTEGER` (BR-1), a foreign key with
`ON DELETE CASCADE` (API.md: deleting a subscription cascades its payments), and an index on
`subscriptionId`.

### Result

- Tests (`src/server/repo/payments.test.ts`, run against the throwaway `test.db`):
  - `US-6 / BR-1: records a payment and reads it back with integer amountCents`
  - `US-6: lists a subscription's payments oldest first, and only its own`
  - `US-6: deleting a subscription cascades its payments (API.md deleteSubscription)`
- After merging `main` (US-2 and US-4): `npm run check` passes with **22 test files, 159 tests**.
- Branch `chore/prisma-mcp`: `9ff1c08` config → `e13be5e` red → `bbcf50a` green → merge of `main` →
  docs.

## Notes

- `migrate-dev` and `migrate-status` print `Environment variables loaded from .env`. Prisma reads
  `DATABASE_URL` itself, and the output contains no values. Claude never reads `.env` (it is denied in
  settings).
- Prisma 6.19 warns that `package.json#prisma` (the seed config) is deprecated in Prisma 7. That is
  unrelated to MCP and left for a later `prisma.config.ts` change.
- Tests still use `prisma migrate deploy` in `tests/global-setup.ts` on `test.db`. The MCP server only
  touches `dev.db`.
