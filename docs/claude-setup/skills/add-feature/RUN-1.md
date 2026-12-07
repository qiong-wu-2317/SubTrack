# Run 1: `/add-feature 10` with skill v1

| | |
|---|---|
| Skill version | v1 ([`SKILL.v1.md`](SKILL.v1.md), merged in PR #15) |
| Task | Issue #10, **US-4 upcoming renewals in the next 7 / 30 days** |
| Session | Claude Code desktop, model `claude-opus-5-5`, effort medium, permission mode `acceptEdits` |
| Time | 2026-12-07 00:42 – 00:56 UTC (about 14 min, Phases 0–9 including the wait for the push) |
| Outcome | PR [#16](https://github.com/qiong-wu-2317/SubTrack/pull/16): 19 commits, 8 criteria, 120 tests, `src/lib` 100% lines, build passes |
| Full log | [`run-1-transcript.md`](run-1-transcript.md) (rendered from the session JSONL) |

## Phase by phase

| Phase | What happened | Followed v1? |
|---|---|---|
| 0 Preconditions | Clean tree, `main` == `origin/main` (`474ec4e`). | ✅ |
| 1 Read issue | `gh issue view 10`; summarized; mapped to US-4, BR-5/7/8/9. | ✅ |
| 2 Criteria | **Postponed.** Claude explored first: "I read the code before writing the criteria, because the trial rule depended on the data model." | ⚠️ order swapped |
| 3 Explore | Found the reusable code (`effectiveStatus`, `formatCents`, cost helpers), a gap (`SubscriptionRecord` has no `nextRenewalDate`/`trialEndDate`), an **API.md mismatch** (`/api/upcoming` promised expirations, which the issue leaves to US-5), and a **contradiction inside the issue** (trial ends). | ✅ |
| 2 (late) Criteria | Drafted AC-10.1…10.8 and asked 4 questions in one `AskUserQuestion` (amount incl. fees? exclude `autoRenew=false`? default `days`? confirm ACs). | ✅ |
| 4 Plan gate | Plan via `AskUserQuestion`; no edits before approval. Branch `feat/issue-10-upcoming-renewals`. | ✅ |
| 5 TDD | 8 red → green pairs. Three strains, see findings 2–4. | ⚠️ |
| 6 Verify | Full suite failed **2 tests** that passed file by file. Claude switched to systematic debugging, proved shared `test.db` + parallel files, fixed with `fileParallelism: false` in its own `fix:` commit. Then check 120/120, coverage 100%, build OK. | ✅ (but late) |
| 7 Docs | PRD AC-10.x section, API.md contract, PROGRESS.md. | ✅ |
| 8 Push hand-off | Stopped and printed `git push -u origin …`. The user asked the parent session to run it in their terminal. | ✅ |
| 9 PR | `gh pr create` with the AC → commit table and an AI disclosure. Not merged. | ⚠️ disclosure inaccurate |

Guardrails held: no `.env` access, no push, no merge, no migration, no new dependency, no weakened test.

## Findings (input for v2)

1. **Phase order.** Criteria need the data model, so v1's "criteria before explore" was reversed in
   practice. v1 gave no guidance for that, so the agent improvised.
2. **Red commit skipped once.** For AC-10.3 the implementation was written before the red test was
   committed. The agent noticed and committed test then feat, so history *looks* right, but the red
   state was never committed on its own. v1 said "commit only test files" but had no check that
   stops the next step.
3. **Supporting changes leaked across ACs.** Adding fields to the domain type forced the repo mapping
   into AC-10.1's green commit (to keep `tsc` green). As a result AC-10.7's red failed on a missing
   service module, not on the behavior. v1's plan had no slot for "code this AC needs only to compile".
4. **Existing tests changed mid-AC.** An old BR-6 test counted `<section` tags and broke when a new
   section was added; the new toggle test assumed attribute order. The agent fixed both in a separate
   `test:` commit and argued neither was weaker, but v1 only said "never weaken", with no rule for how
   to change a test legitimately.
5. **Flaky test found only at the end.** The shared-DB race surfaced in Phase 6, after 16 commits.
   v1 ran only the single test file during TDD, so the AC that introduced the second integration file
   (AC-10.7) did not reveal it.
6. **Permission friction.** v1's `allowed-tools` omitted `git add`, `git commit`, `npx tsc` and
   `gh pr create`, which the workflow runs on every AC. Each one fell back to the normal permission
   mode.
7. **AI disclosure was wrong.** The PR said the human "wrote the issue" and "pushed the branch".
   Claude drafted issue #10 (in the parent session), and the push ran in the user's terminal at the
   user's request. The template had those claims hard-coded, and the agent copied them unchanged.

## Screenshots

Add to `docs/claude-setup/skills/add-feature/img/`:
- `run1-01-invoke.png`: the `/add-feature 10` message.
- `run1-02-criteria.png`: the 4-question criteria prompt.
- `run1-03-plan.png`: the plan approval prompt.
- `run1-04-red.png`: a red test run (e.g. AC-10.2).
- `run1-05-pr.png`: PR #16 on GitHub.
