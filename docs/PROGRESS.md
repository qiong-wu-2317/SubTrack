# Progress

## Done
- **Scaffold:** Next.js 15.5 (App Router), React 19, TypeScript strict + `noUncheckedIndexedAccess`,
  Tailwind 4, Prisma 6 (SQLite), Zod 4, date-fns 4, Vitest 3, Playwright. npm 11 `allowScripts`
  approves install scripts only for `prisma`, `@prisma/client`, `@prisma/engines` and `esbuild`.
- **US-3 spend dashboard**, built with strict TDD. Workflow record: `docs/workflow/US-3/`
  (explore → plan → implement → refactor, tagged `us3-explore`, `us3-plan`, `us3-implement`, `us3-refactor`).
  The red commit (tag `us3-implement`) had 95 tests with 92 failing in their own feature; then green one layer at a time.
  - Domain (`src/lib`, 100% line coverage): `money` (BR-1), `billing` (BR-2, BR-9, BR-10),
    `status` (BR-4, BR-5), `summary` (BR-6, BR-8, category rows, percents, top 3, 5-row rollup).
  - Migration `add_subscriptions`: Subscription, Fee and PaymentMethod. Payment comes with US-6.
  - `getSpendSummary` service, `GET /api/summary`, and the dashboard at `/` all share one code path.
  - `prisma/seed.ts`: fake USD and EUR data covering every cycle, a trial, a paused plan, an expired plan, and fees.
  - UI tests render with `react-dom/server` (`tests/render.ts`) and assume the `en-US` locale for currency strings.
  - Acceptance criteria AC-3.1…AC-3.8 are in `docs/PRD.md`, each mapped to its tests. Gaps were closed
    one criterion at a time. Tests for behavior that already existed were each verified by a deliberate
    code break, and AC-3.7 (top entries carry `id`) was test-first red → green. Each criterion was
    followed by a refactor.
  - Verified: `npm run check` (105 tests), `npm run test:coverage`, `next build`, and live `/` and
    `/api/summary` against the seed. Totals matched hand-computed values.

- **US-2 edit, pause, cancel, delete** (issue #9), built with `/add-feature` (skill v2): AC-9.1…AC-9.10 in
  `docs/PRD.md`, one red → green commit pair each. `canTransition` (BR-4), `SubscriptionInputSchema` /
  `SubscriptionUpdateSchema`, `updateSubscription` / `deleteSubscription` service and Server Actions,
  `/subscriptions` list and `/subscriptions/[id]` edit page with status controls and confirmed delete.
  Test files now run serially (`fileParallelism: false`) because integration files share `test.db`.

## Decisions made during US-2
- The BR-4 guard uses the effective status (BR-5). An effectively expired subscription cannot be edited at all.
- Keeping the same status is not a transition, so other fields can be edited alongside it.
- `SubscriptionInputSchema` is defined now (US-1 reuses it); updates use its `.partial()` with the same rules.
- The edit form takes the amount in whole cents; a decimal is rejected rather than parsed as a float.

- **US-4 upcoming renewals** (issue #10, branch `feat/issue-10-upcoming-renewals`), built with the
  `/add-feature` skill: strict TDD, one red/green pair per criterion AC-10.1…AC-10.8 (in `docs/PRD.md`).
  - Domain `src/lib/upcoming.ts` (`listUpcoming`), service `getUpcoming`, `GET /api/upcoming`,
    `UpcomingList` and an Upcoming section on `/` with a 7 / 30 day toggle (`?days=`).
  - `SubscriptionRecord` now carries `nextRenewalDate` and `trialEndDate`; `perCycleCostCents` is exported from `billing.ts`.
  - Vitest runs files serially (`fileParallelism: false`): two integration files share `test.db`.
  - Verified: `npm run check` (120 tests), `npm run test:coverage` (100% lines in `src/lib`), `npm run build`.

## Decisions made during US-4
- Trials are listed once, on their `trialEndDate` (first charge). US-5 adds reminder events.
- Active plans with `autoRenew = false` are not upcoming renewals; their end is a US-5 expiry event.
- An item's amount is per-cycle amount + recurring fees (what that renewal charges).
- `days` defaults to 30. The dashboard falls back to 30 on an invalid `?days=` instead of erroring.
- Calendar dates are displayed in UTC so a UTC-midnight day never shows as the day before.

## Decisions made during US-3
- Date fields use the `Date` suffix (`nextRenewalDate`, `trialEndDate`); `API.md` was updated to match.
- Pages read through services; the `ARCHITECTURE.md` diagram was updated to match.
- Rounding: once per subscription (amount + recurring fees), half up; totals are sums of those rounded values.
- BR-5 is computed (`effectiveStatus`), not written to the DB. It applies to `active` and `cancelled` only
  (BR-4 has no trial/paused → expired edge), and starts the day after `endDate`.
- Fees use the subscription's currency (no currency column on Fee).

## Next
- US-1 add subscription (form + `createSubscription` action; `SubscriptionInputSchema` already exists).
  Add a decimal-amount → cents parser (integer math) and use it in both the add and edit forms.
- US-6 log payment: `advanceRenewal` (BR-3 month-end clamp), `logPayment` action/service. The `Payment`
  model, `add_payments` migration and `src/server/repo/payments.ts` are done (via the Prisma MCP server,
  see `docs/hw5/MCP.md`).
- E2E: install chromium; replace the smoke test with the critical flows.
- US-5 trial-end and expiry events on `/api/upcoming`.

## Open questions
- Should a trial with `autoRenew = false` still appear on its trial end? It is excluded today (US-4 AC-10.3).
- BR-7 says dates display in the user's zone, but calendar days are shown in UTC to avoid an off-by-one.
  Confirm that is the intended reading.
- `REMINDER_LEAD_DAYS` default value and where it is configured (US-5).
- `logPayment` input: currency and period start/end (PRD Payment entity) are missing from `API.md`.
- Does a paused subscription's renewal date advance? (US-2 leaves `nextRenewalDate` unchanged on pause/resume; decide in US-6.) Should BR-5 also expire a trial whose `endDate` has passed?
- Should a background job ever persist `expired` to the DB, or is the computed status enough?
