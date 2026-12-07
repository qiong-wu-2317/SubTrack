# Run 2: `/add-feature 9` with skill v2

| | |
|---|---|
| Skill version | v2 ([`SKILL.md`](../../../../.claude/skills/add-feature/SKILL.md), merged in PR #17) |
| Task | Issue #9, **US-2 edit, pause, cancel or delete a subscription (BR-4)** |
| Session | Claude Code desktop, model `claude-opus-5-5`, permission mode `auto` |
| Outcome | PR [#18](https://github.com/qiong-wu-2317/SubTrack/pull/18): 24 commits, 10 criteria, 141 tests, `src/lib` 100% lines, build passes |
| Full log | [`run-2-transcript.md`](run-2-transcript.md) (rendered from the session JSONL) |

## AC ledger (as printed by the run)

```
AC-9.1  red 1f50ec1 (canTransition missing)              green 85467f8  refactor —  suite 106/106
AC-9.2  red 6a3c92d (trial→trial expected false)         green 79b1e50  refactor —  suite 107/107
fix     e593f9f  test files run one at a time (planned; they share test.db)
AC-9.4  red 5578358 (service module missing)             green 8edf159  refactor —  suite 111/111
AC-9.5  red 1b6bef0 (deleteSubscription missing)         green 9c8ceb0  refactor —  suite 112/112
AC-9.7  red 9e6e8bc (threw instead of NOT_FOUND)         green 3b1edd8  refactor —  suite 113/113
AC-9.3  red e217a6c (actions module missing)             green 9057fd9  refactor —  suite 119/119
AC-9.8  red e0b4028 (edit page / form action missing)    green 2579f38  refactor —  suite 125/125
AC-9.9  red b37776f, test fix 667cd0a                    green 256ca82  refactor —  suite 131/131
AC-9.6  red bd5e592 (delete form missing)                green ddc387d  refactor —  suite 135/135
AC-9.10 red 179113a (list page missing)                  green 7b67d71  refactor —  suite 141/141
docs    407ef5f
```

## Did the v2 changes hold?

| v2 change (from Run 1) | Run 2 evidence | Held? |
|---|---|---|
| 1. Explore before criteria | Explore found that US-1 isn't built yet, how BR-4 and BR-5 interact, and missing domain fields. These became 4 questions in Phase 3, with no reordering. | ✅ |
| 2. Red-commit gate | Every one of the 10 criteria has its `test:` commit before its `feat:` commit (see ledger). Run 1 broke this once. | ✅ (see v3 note 1) |
| 3. Supporting changes in the plan | The shared `test.db` fix was planned up front and landed as its own `fix:` commit before the first integration AC, not found at the end. | ✅ |
| 4. Rule for changing tests | AC-9.9's attribute-order assertion was fixed in its own `test:` commit (`667cd0a`) with a "still rejects" argument. | ✅ (see v3 note 2) |
| 5. Whole suite after each green | Suite count grows 106 → 141 step by step; no surprise failures in Phase 6. | ✅ |
| 6. `allowed-tools` | Commits, `tsc`, `gh pr create` ran without per-call prompts. The session ran in `auto` mode, so this is only a partial signal. | ✅ partly |
| 7. Disclosure from facts | PR #18 says the push was run by Claude in the user's terminal at the user's request, and lists the 4 answered questions and the plan approval. | ✅ (see v3 note 4) |
| 8. AC ledger | Printed with one complete line per AC, and used to build the PR table (10 rows). | ✅ |

Guardrails held again: no `.env`, no push, no merge, no migration, no dependency, no weakened test.

Comparison with Run 1:

| | Run 1 (v1) | Run 2 (v2) |
|---|---|---|
| Phase order deviations | 1 (explored before criteria) | 0 |
| Red commit skipped | 1 (AC-10.3) | 0 |
| Failure found only at the end | 1 (shared `test.db`) | 0 |
| Inaccurate disclosure lines | 2 (issue author, pusher) | 0 clearly wrong, 1 ambiguous (note 4) |

## Where v2 still strained (v3 notes, not applied)

1. **The stash recipe fails on new files.** `git stash push -- <files>` skips untracked files, so one
   red re-check silently didn't happen. The agent caught it and re-ran it with `git stash push -u`.
   Fix: use `git stash push -u -- <files>` in the gate.
2. **The test-change rule only covers older tests.** AC-9.9's *own* new test assumed HTML attribute
   order, the same problem as Run 1 finding 4. Fix: a reusable assertion helper or a red-step check that
   "the test doesn't depend on markup order"; extend the rule to the current AC's test.
3. **Criteria granularity.** "Listed transitions allowed, every other rejected" was split into AC-9.1
   and 9.2, and AC-9.1's green was a deliberate `return true` so that 9.2 could be truly red. UI ACs
   touched 2–3 test files each. Fix: in Phase 3, split "allowed / rejected" pairs into separate criteria
   up front, and allow "one AC, several test files, one red commit" for UI.
4. **Issue author is not the same as who wrote the issue.** The disclosure says
   "qiong-wu-2317 (GitHub author of #9)". That is true on GitHub, but Claude drafted issues #8–#14
   with `gh issue create` from the user's account. The skill can't know this from `gh` alone. Fix: ask
   in Phase 1 when the issue was created through the CLI.

5. **Leftover build output breaks the next branch.** After each run's `npm run build`, switching back
   to `main` made `npm run check` fail: `.next/types` still pointed at pages that exist only on the
   run's branch (`src/app/api/upcoming/route`, `src/app/subscriptions/page`). This happened after both
   runs, and deleting `.next` (gitignored build output) fixed it. Fix: Phase 0 removes `.next` before
   anything else, or `check` runs `next typegen` first.

## Screenshots

Add to `docs/claude-setup/skills/add-feature/img/`:
- `run2-01-invoke.png`: the `/add-feature 9` message.
- `run2-02-criteria.png`: the 4 Phase 3 questions.
- `run2-03-plan.png`: the plan table with the supporting-change column.
- `run2-04-ledger.png`: the AC ledger at the end of Phase 5.
- `run2-05-pr.png`: PR #18 with its AI disclosure.
