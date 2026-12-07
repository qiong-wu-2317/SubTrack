## Summary
<!-- 2–4 sentences: what the issue asked for and what this PR does. Cite US-x / BR-x. -->

Closes #<N>

## Acceptance criteria → commits

| AC | Behavior | Rule | Test | Red | Green | Refactor |
|---|---|---|---|---|---|---|
| AC-<N>.1 | … | BR-x | `file.test.ts` › "AC-<N>.1 …" | `abc1234` | `def5678` | — |

<!-- Test updates and unplanned fixes: one line each, with commit and what the test still proves. -->

## Verification
<!-- Real tail of each command's output. -->
- `npm run check`: …
- `npm run test:coverage`: …
- `npm run build`: …

## Docs updated
- …

## Notes
<!-- Doc/code mismatches found, decisions the user made, open questions. Omit if none. -->

## AI disclosure
<!-- Fill every line from what happened in this run. No defaults. -->
- **Tool:** Claude Code, `/add-feature` skill v<version>, model <model id>.
- **Issue written by:** <issue author from Phase 1; say if it was drafted by Claude>.
- **Claude wrote:** <criteria draft, tests, implementation, docs, this description — list what applies>.
- **User decided:** <answers to Phase 3 questions; plan approval>.
- **Pushed by:** <the user | Claude in the user's terminal at the user's request>.
- **Review and merge:** the user.
