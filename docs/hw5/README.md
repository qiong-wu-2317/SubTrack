# HW5 Part 1: custom skill `/add-feature`

The skill lives where Claude Code loads it:
[`.claude/skills/add-feature/SKILL.md`](../../.claude/skills/add-feature/SKILL.md) and its
[`pr-template.md`](../../.claude/skills/add-feature/pr-template.md). Everything else is in this folder.

| File | What it shows |
|---|---|
| [`SKILL.v1.md`](SKILL.v1.md) | Frozen copy of v1 (merged in PR #15) |
| [`ITERATION.md`](ITERATION.md) | v1 → v2: each change, the Run 1 finding behind it, and why that form was chosen; Run 2 result |
| [`RUN-1.md`](RUN-1.md) | Run 1 with v1: issue #10 (US-4) → PR #16, phase by phase, 7 findings |
| [`run-1-transcript.md`](run-1-transcript.md) | Run 1 session log, rendered from the Claude Code transcript |
| [`RUN-2.md`](RUN-2.md) | Run 2 with v2: issue #9 (US-2) → PR #18, AC ledger, check of each v2 change, v3 notes |
| [`run-2-transcript.md`](run-2-transcript.md) | Run 2 session log |
| [`img/`](img/) | Screenshots of both runs (file names listed at the end of each RUN file) |

Compare v1 with v2:

```bash
git diff --no-index docs/hw5/SKILL.v1.md .claude/skills/add-feature/SKILL.md
```

Timeline: skill v1 PR #15 → Run 1 (#10 → PR #16) → skill v2 PR #17 → Run 2 (#9 → PR #18) → this record (PR #19).
