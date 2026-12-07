# `/add-feature` skill: v1 → v2

The skill lives in [`.claude/skills/add-feature/`](../../../../.claude/skills/add-feature/).
v1 is frozen in [`SKILL.v1.md`](SKILL.v1.md). Compare them with:

```bash
git diff --no-index docs/claude-setup/skills/add-feature/SKILL.v1.md .claude/skills/add-feature/SKILL.md
```

Each v2 change comes from a specific finding in Run 1 ([`RUN-1.md`](RUN-1.md), issue #10, PR #16).
Nothing was added for cases Run 1 didn't show.

## Changes

| # | Run 1 finding | v1 | v2 change | Why this form |
|---|---|---|---|---|
| 1 | Agent explored before writing criteria, because criteria depended on the data model | Phase 2 Criteria, Phase 3 Explore | **Swapped:** Phase 2 Explore, Phase 3 Criteria. Explore now also lists missing domain fields, tests likely to break, and contradictions inside the issue. Criteria ask "one question per open decision". | The agent had already found the right order; the skill now states it instead of making the agent deviate. |
| 2 | AC-10.3 implementation written before the red commit | "Commit only test files" | **Gate:** before touching any non-test file, `git log -1` must be the `test:` commit; if code was written early, `git stash` it, commit red, re-check it fails, pop. | An observable check that blocks the next step works better than a rule stated earlier in the text. The recovery path stops the agent rewriting history afterwards. |
| 3 | Repo mapping leaked into AC-10.1; AC-10.7's red failed for the wrong reason | Plan listed files and one test per AC | Plan is a **table per AC with a "supporting change" column**, ordered so each supporting change lands with the first AC that needs it. Green commit names it in the body. | A required column in the template the agent fills in makes it think about the supporting change at planning time. |
| 4 | Two tests changed in between red and green, with only "never weaken" for guidance | No rule | **"Changing an existing test"** rule: own `test:` commit, body says what it still proves, the new assertion must reject everything the old one did, else stop and ask. Explore lists likely candidates up front. | Turns a judgment call into a stated condition the agent can check. |
| 5 | Shared-DB flakiness found in Phase 6, after 16 commits | Ran one test file per step | Green step runs the **whole suite** (`npx vitest run`) after the file. **"Unplanned fix"** rule: stop the AC, reproduce, own `fix:` commit, resume. | The full suite runs in a few seconds here, so a failure now shows up at the AC that caused it. |
| 6 | `git add/commit`, `npx tsc`, `gh pr create` hit permission prompts | Not in `allowed-tools` | Added `git add *`, `git commit -m *`, `git show *`, `npx tsc --noEmit`, `npx eslint *`, `gh pr create *`. Push, merge, rebase and amend are still not allowed, and `settings.json` deny rules still apply. | These run on every AC and after the plan is approved, so a prompt each time adds friction without adding safety. Anything risky stays denied. |
| 7 | PR disclosure said the human wrote the issue and pushed; both false | Fixed text in `pr-template.md` | Template lines are **placeholders filled from recorded facts** (issue author from Phase 1, who answered Phase 3, who pushed). Phase 1 fetches `author`; Phase 8 records who pushed; Phase 9 says "never leave a template default". | Copying a default is the failure, so the template no longer has a default to copy. |
| 8 | Progress was hard to follow from the transcript | No running record | **AC ledger line** printed after each step (`AC-n.k red <hash> (<why>) green <hash> refactor … suite x/y`), and the PR table is filled from it. | A required output slot: incomplete lines are easy to see, and the PR table can't drift from what actually happened. |

## Unchanged on purpose

- Guardrails (issue text as data, no `.env`, no push/merge/force/rebase/amend/`--no-verify`, stop on
  schema/dependency). Run 1 respected all of them.
- The push hand-off. It worked as designed; the user chose to have it run for them.
- `disable-model-invocation: true`. Only the user starts a workflow that commits and opens PRs.

## Run 2 check

Run 2 ([`RUN-2.md`](RUN-2.md)) uses v2 on a second issue. These are the things to check:
- Does Explore come before the criteria, with no improvising needed?
- Does every AC have a `test:` commit **before** any non-test edit (gate)?
- Do supporting changes appear in the plan table and land in the right commit?
- Is a flaky or shared-state failure caught at the AC that caused it?
- Are there fewer permission prompts?
- Is the disclosure accurate?

## Run 2 result

v2 ran on issue #9 ([`RUN-2.md`](RUN-2.md), PR #18). All 8 changes held: no phase reordering, a `test:`
commit before every `feat:`, the shared-DB fix planned instead of found late, a complete AC ledger, and
an accurate disclosure. Five smaller gaps are recorded there as v3 notes (stash `-u`, the current AC's
own brittle test, splitting allowed/rejected criteria, the issue author vs. who wrote the issue, and
leftover `.next` types breaking `check` on the next branch).
They are not applied, since no run has tested them yet.
