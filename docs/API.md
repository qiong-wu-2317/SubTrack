# SubTrack — API & Server Actions

All inputs are validated with Zod schemas in `src/server/schemas.ts`. Money fields are
integer cents. Dates are ISO-8601 strings in UTC.

## Server Actions
| Action | Input | Effect |
|---|---|---|
| `createSubscription` | `SubscriptionInput` | Insert; compute `nextRenewalDate` if omitted |
| `updateSubscription` | `id`, partial `SubscriptionInput` | Update; enforce BR-4 against the status as of now (BR-5). `INVALID_TRANSITION` for a disallowed change or any change to an expired subscription; `NOT_FOUND` for an unknown `id` |
| `deleteSubscription` | `id` | Hard delete (cascades payments and fees) — UI must confirm. `NOT_FOUND` for an unknown `id` |
| `logPayment` | `subscriptionId`, `amountCents`, `paidAt` | Insert Payment; advance `nextRenewalDate` one cycle |
| `addFee` | `subscriptionId`, `kind`, `amountCents`, `recurring` | Insert Fee |

Server Actions return `{ data }` on success or the error body below (`{ error: { code, message, fields? } }`);
the HTTP status listed for each code applies to REST routes. Dates in `SubscriptionInput` are calendar days
(`YYYY-MM-DD`) stored as UTC midnight. The edit page uses form adapters (`saveSubscriptionForm`,
`changeStatusForm`, `deleteSubscriptionForm`) that call the actions above; `deleteSubscriptionForm` also
requires the `confirm` checkbox.

## REST routes
| Method | Path | Returns |
|---|---|---|
| GET | `/api/subscriptions` | `Subscription[]` with fees |
| GET | `/api/summary?currency=USD` | `{ summaries: CurrencySummary[] }`, see below |
| GET | `/api/upcoming?days=30` | `{ upcoming: UpcomingItem[] }`, renewals within N days (see below). Trial-end and expiry events come with US-5 |
| GET | `/api/export?format=csv\|json` | File download |

## `GET /api/summary`
`currency` is optional (3-letter uppercase ISO code). Without it you get one summary per currency (BR-6).
```json
{
  "summaries": [{
    "currency": "USD",
    "monthlyCents": 10207,
    "yearlyCents": 122483,
    "activeCount": 6,
    "byCategory": [{ "category": "fitness", "monthlyCents": 3780, "yearlyCents": 45360, "count": 1, "share": 0.37, "percent": 37 }],
    "topSubscriptions": [{ "id": "ckx…", "name": "FitClub", "monthlyCents": 3780, "yearlyCents": 45360 }],
    "trials": { "count": 1, "monthlyCentsAfterTrial": 799 }
  }]
}
```
`byCategory` is sorted by `monthlyCents`, highest first. `share` is the exact fraction of that currency's monthly spend;
`percent` is a whole number, and a currency's rows always add up to 100. Category names are normalized: trimmed,
lower-cased, and `other` when blank. `topSubscriptions` lists the 3 most expensive active subscriptions (ties: name, then `id`); each carries its
subscription `id`, since names are not unique.
Each subscription's cost (amount + recurring fees) is rounded once, half up, to whole cents. Currency and
category totals are sums of those rounded values, so rows always add up to the total. Status is evaluated
as of the request time: a non-renewing `active` or `cancelled` plan counts as `expired` from the day after
its `endDate` (BR-5). Currencies with neither active nor trial subscriptions are omitted. `percent` uses the
largest-remainder method; `share` and `percent` are 0 when the currency's monthly total is 0.
The dashboard limits the breakdown to 5 rows (smaller categories roll into `other`). The API returns every category.
An invalid `currency` returns 400 `VALIDATION_ERROR` with `fields.currency`.

## `GET /api/upcoming`
`days` is optional: an integer from 1 to 365, default 30. Anything else returns 400 `VALIDATION_ERROR`
with `fields.days`.
```json
{
  "upcoming": [
    { "id": "ckx…", "name": "StreamFlix", "date": "2026-03-17T00:00:00.000Z", "amountCents": 1599, "currency": "USD" }
  ]
}
```
Lists plans due from today through today + `days`, both ends inclusive, in UTC calendar days. Sorted by
`date`, then name, then `id`. Only plans that will actually bill again: effective status `active` or
`trial` (BR-5, BR-8) with `autoRenew` on. A trial's `date` is its `trialEndDate` when set. `amountCents`
is the per-cycle amount plus recurring fees (BR-9), in the subscription's currency. Evaluated as of
the request time.

## Error shape
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "amountCents must be an integer", "fields": { "amountCents": "..." } } }
```
Codes: `VALIDATION_ERROR` (400), `NOT_FOUND` (404), `INVALID_TRANSITION` (409), `INTERNAL` (500).
