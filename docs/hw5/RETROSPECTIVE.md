# HW5 Retrospective: Custom Skill and MCP Integration

Qiong Wu · SubTrack (https://github.com/qiong-wu-2317/SubTrack)

## 1. How did the custom skill change my workflow?

In HW4 I built US-3 by steering Claude one prompt at a time: 16 prompts and 292 tool calls. I told it to
explore first, wait for my approval, keep each red test in its own commit, and shape the PR description.
That workflow lived in my head, and it only happened when I remembered to ask for it.

`/add-feature <issue>` makes it one command. It reads the GitHub issue, explores the code, and drafts
acceptance criteria numbered after the issue (`AC-10.1`, …). Then it waits for my plan approval and
commits a `test:` and then a `feat:` for each criterion. It runs typecheck, lint, tests, coverage and the
build, hands the push to me, and opens a PR that maps each criterion to its commits. It produced US-4
upcoming renewals (PR #16) and US-2 edit / pause / cancel / delete (PR #18). Each took me a few minutes of
decisions instead of an evening of prompting.

**What became easier**
- **Product decisions come first.** In Run 1 the skill asked whether an upcoming renewal's amount includes
  recurring fees, whether an active plan with auto-renew off counts, and what `days` defaults to. Each
  answer became a numbered criterion with a test, instead of a choice made by accident inside an `if`.
- **The history is reviewable.** Every criterion has a red and a green commit, and the PR table links
  them, so a reviewer can check out the red commit and watch the test fail.
- **Problems surface during the run.** In Run 1 the full suite failed although each file passed alone.
  The "fix the code, never weaken a test" rule made Claude look for the cause. Two integration test files
  were sharing `test.db` in parallel, a latent bug that would have hit me in US-6. It also caught
  `docs/API.md` promising something the issue had moved to US-5.

**What v1 → v2 taught me.** The Run 1 transcript showed seven places where v1 left the agent to
improvise:
- The criteria came before exploring, but they depended on the data model.
- One criterion's code was written before its failing test was committed.
- A type change leaked into the wrong commit.
- Tests changed with only "never weaken" as guidance.
- The flaky database appeared only at the end.
- The PR's AI disclosure said I wrote the issue and pushed the branch. Neither was true: Claude drafted
  the issues, and the push ran from my terminal at my request. The template had those sentences built
  in, and the agent copied them.

v2 changed only what Run 1 had shown, and made each fix something the skill can check:
- a red gate (the last commit must be `test:` before any other file is touched)
- a required "supporting change" column in the plan
- a rule for when a test may change (its own commit, and it must still reject everything it did)
- the full suite after every green step
- a ledger line per criterion
- a disclosure filled from facts recorded during the run

Run 2 had none of the Run 1 problems. It found five smaller gaps, which I recorded as v3 notes instead of
fixing them untested. My lesson: a skill is a hypothesis, and the run transcript is its test. Rules
phrased as prohibitions bent. Rules phrased as a check that blocks the next step held.

One setup change I'd make: `git push` is denied, and the skill hands the push to me. But I asked Claude
to run it in my terminal seven times. Every push was still an explicit decision, so the boundary worked.
Still, a deny I end up working around after every run is really an "ask".

## 2. What did MCP integration enable that wasn't possible before?

I connected Prisma's built-in MCP server with
`claude mcp add --scope project prisma -- npx --no-install prisma mcp`. It reuses the project's Prisma
CLI, so there's no new dependency, and the committed `.mcp.json` comes with every clone. It gives Claude
four typed tools: `migrate-status`, `migrate-dev`, `migrate-reset` and `Prisma-Studio`.

**Per-operation permissions.** Before, database work was shell commands matched by patterns. Now each
operation has its own rule. `migrate-status` is allowed, so Claude checks the database before and after a
change without asking. `migrate-dev` asks first, and `migrate-reset` is denied.

In the demo Claude built the US-6 `Payment` table test-first:
1. Status showed 1 migration.
2. A failing repo test, committed.
3. The model added to the schema.
4. `migrate-dev add_payments` through MCP.
5. Status showed 2 migrations, in sync.
6. The repo layer, with 159 tests passing.

Every step is a structured call with its input and output in the transcript, which makes it easy to
audit.

**An unexpected security lesson.** My settings already denied `npx prisma migrate reset` in Bash. The MCP
server exposed the same command, with `--force`, as a tool that Bash rules don't cover. An MCP server can
quietly get around a policy written for the shell, so I added the `mcp__prisma__migrate-reset` deny
myself. Now, before I add any MCP server, I list its tools and match each one to an existing rule.

**What it didn't enable.** There is no query tool for a local SQLite database. Claude could manage the
schema but not read rows, and Prisma Studio is a UI for me, not for Claude. The evidence for data
behavior still came from integration tests. For SubTrack, a read-only query tool or a browser MCP server
would add more than a migration wrapper.

## 3. What would I build next?

- **Hooks for the rules that keep breaking:**
  - a `PreToolUse` hook that blocks reads of `.env*` from Bash, Read and MCP tools alike
  - a `Stop` hook that runs `npm run check`, so "done" can't be reported on a red suite
  - a hook that clears `.next/` after a branch switch, since leftover build types broke `tsc` after
    both runs
  Today these rules are only text in a file, and a hook would enforce them every time.
- **A SubTrack reviewer sub-agent** that checks each PR against domain rules a generic review misses:
  - no floats on money (BR-1)
  - no sums across currencies (BR-6)
  - no `new Date()` in `src/lib`
  - Prisma only in `src/server/repo`
  `/add-feature` would call it before opening the PR.
- **Skill v3** from the Run 2 notes: stash with `-u`, tests that don't depend on markup order,
  allowed/rejected criteria split up front, and confirming who really wrote the issue.
- **A second MCP server.** Playwright would turn the open "replace the smoke test" item into an
  explore-then-write-the-spec flow. A read-only SQLite server would let Claude check seed data.
- **Worktrees for parallel runs.** Both runs and the demo shared one checkout, so I couldn't switch
  branches while one was running, and one run's build output broke the next.
