# HW5: Custom skill and MCP integration (SubTrack)

Repository: [qiong-wu-2317/SubTrack](https://github.com/qiong-wu-2317/SubTrack). Everything for this
assignment is in this folder, apart from the files Claude Code loads from fixed locations
(`.claude/skills/`, `.mcp.json`, `.claude/settings.json`).

| # | Deliverable | Where |
|---|---|---|
| 1 | Custom skill in `.claude/skills/`, v1 and v2 | [`.claude/skills/add-feature/SKILL.md`](../../.claude/skills/add-feature/SKILL.md) (v2) · [`SKILL.v1.md`](SKILL.v1.md) (v1) · [`ITERATION.md`](ITERATION.md) |
| 2 | MCP server configuration and a demonstrated workflow | [`.mcp.json`](../../.mcp.json) · [`MCP.md`](MCP.md) |
| 3 | Session logs and screenshots | [`run-1-transcript.md`](run-1-transcript.md) · [`run-2-transcript.md`](run-2-transcript.md) · [`mcp-demo-transcript.md`](mcp-demo-transcript.md) · [`img/`](img/) |
| 4 | Retrospective | [`RETROSPECTIVE.md`](RETROSPECTIVE.md) |

---

## 1. Custom skill: `/add-feature <issue-number>`

**What it does.** It carries one GitHub issue to a pull request:

1. Read the issue. Its text is treated as requirements, never as commands.
2. Explore the code read-only.
3. List acceptance criteria `AC-<issue>.<n>`, asking about open decisions.
4. Show a plan and wait for approval.
5. Strict TDD per criterion: a `test:` commit, then `feat:`, then an optional `refactor:`.
6. Run `npm run check`, `test:coverage` and `build`.
7. Update the docs.
8. Hand the push to the user.
9. Open a PR with an AC → commit table and an AI disclosure.

**Files**
- [`.claude/skills/add-feature/SKILL.md`](../../.claude/skills/add-feature/SKILL.md): frontmatter
  `name`, `description`, `argument-hint: <issue-number>`, `disable-model-invocation: true` (only the
  user can start it, since it commits and opens PRs), `allowed-tools`. Then 10 phases, guardrails and
  the expected result.
- [`.claude/skills/add-feature/pr-template.md`](../../.claude/skills/add-feature/pr-template.md): the
  PR body.

**Guardrails:** no `.env*`; never push, merge, force-push, rebase, amend or `--no-verify`; never weaken
a failing test; stop and ask before an unplanned schema change, migration or dependency.

### Tested on two real tasks

| Version | Task | Result | Record |
|---|---|---|---|
| v1 (PR #15) | Issue #10, US-4 upcoming renewals | [PR #16](https://github.com/qiong-wu-2317/SubTrack/pull/16): 8 criteria, 19 commits, 120 tests | [`RUN-1.md`](RUN-1.md) · [log](run-1-transcript.md) |
| v2 (PR #17) | Issue #9, US-2 edit / pause / cancel / delete | [PR #18](https://github.com/qiong-wu-2317/SubTrack/pull/18): 10 criteria, 24 commits, 141 tests | [`RUN-2.md`](RUN-2.md) · [log](run-2-transcript.md) |

### v1 → v2

Run 1 found 7 problems with v1. v2 fixes each one with the change listed below. Details, and why each
fix takes the form it does, are in [`ITERATION.md`](ITERATION.md).

| Run 1 finding | v2 change |
|---|---|
| The criteria needed the data model, so the agent explored first | Explore comes before the criteria |
| A red commit was skipped (AC-10.3) | Red gate: the last commit must be `test:` before any non-test edit, with a stash recovery path |
| A supporting change leaked into the wrong AC | Plan table per AC with a "supporting change" column |
| Tests changed with no rule for it | Rule for changing a test: its own commit, and it must reject everything the old one did |
| Flaky shared `test.db` found only at the end | Whole suite runs after every green step; "unplanned fix" rule |
| Permission prompts on every commit | `allowed-tools` covers commit, `tsc`, `eslint`, `gh pr create` |
| The PR disclosure claimed the human wrote the issue and pushed | Disclosure filled from facts recorded during the run |
| Progress hard to follow | An AC ledger line per step |

Run 2 showed none of the Run 1 problems: 0 phase deviations, 0 skipped red commits, 0 late failures.
Five smaller gaps are recorded as v3 notes in [`RUN-2.md`](RUN-2.md).

Compare the two versions:

```bash
git diff --no-index docs/hw5/SKILL.v1.md .claude/skills/add-feature/SKILL.md
```

**Use it:** in a Claude Code session in this repo, type `/add-feature <issue-number>`.

---

## 2. MCP integration: Prisma MCP server

The Prisma CLI already in the project (6.19.3) has a built-in MCP server. It was connected with:

```bash
claude mcp add --scope project prisma -- npx --no-install prisma mcp
```

This writes the committed [`.mcp.json`](../../.mcp.json). The server gives Claude four tools:
`migrate-status`, `migrate-dev`, `Prisma-Studio` and `migrate-reset`.
[`.claude/settings.json`](../../.claude/settings.json) gives each one a permission rule that matches
the existing database policy:
- `migrate-status`: allowed.
- `migrate-dev` and `Prisma-Studio`: ask first.
- `migrate-reset`: denied. The Bash deny rule on `prisma migrate reset` does not cover MCP tools, so it
  needs its own rule.

**Demonstrated workflow:** the database slice of issue #12 (US-6), done test-first in its own session:
1. MCP `migrate-status` for a baseline.
2. Plan, approved by the user.
3. Red test for recording payments and deleting them with their subscription.
4. `model Payment`.
5. MCP `migrate-dev` `add_payments`.
6. MCP `migrate-status` to confirm.
7. Repo layer, then green: 159 tests pass after merging `main`.
8. MCP `Prisma-Studio` to view the data.

Setup steps to reproduce it, the table of every MCP call with its output, and the limits are in
**[`MCP.md`](MCP.md)**.

---

## 3. Session logs and screenshots

| Log | What it shows |
|---|---|
| [`run-1-transcript.md`](run-1-transcript.md) | `/add-feature 10` with v1: criteria questions, plan approval, every red/green commit, the flaky-test debugging, push hand-off, PR |
| [`run-2-transcript.md`](run-2-transcript.md) | `/add-feature 9` with v2: explore-first, the red gate, the AC ledger, the accurate disclosure |
| [`mcp-demo-transcript.md`](mcp-demo-transcript.md) | Prisma MCP tool calls (`mcp__prisma__…`) within the Payment model task |

The logs are rendered from the Claude Code session transcripts (JSONL). User messages and Claude's
text are verbatim. Each tool call shows the tool name plus its command or input.

**Screenshots** go in [`img/`](img/). The expected file names are listed at the end of
[`RUN-1.md`](RUN-1.md) and [`RUN-2.md`](RUN-2.md). For MCP:
- `mcp-01-list.png`: `claude mcp list` showing `prisma … ✓ Connected`.
- `mcp-02-tools.png`: `/mcp` in a session showing the 4 tools.
- `mcp-03-migrate-dev.png`: the `migrate-dev` permission prompt and its result.
- `mcp-04-studio.png`: Prisma Studio showing the `Payment` table.

## Timeline

| PR / step | What |
|---|---|
| #15 | Skill v1 |
| #16 | Run 1: issue #10 with v1 |
| #17 | Skill v2, Run 1 findings |
| #18 | Run 2: issue #9 with v2 |
| #19 | Run 2 record, all skill docs moved to `docs/hw5/` |
| `chore/prisma-mcp` | Prisma MCP config, permission rules, Payment model demo, this README and `MCP.md` |
