import { formatCents } from "@/lib/money";
import type { UpcomingItem } from "@/lib/upcoming";

// Renewal dates are calendar days stored at UTC midnight (BR-7). Formatting them in UTC keeps
// the day the user entered; a local zone west of UTC would show the day before.
const dayFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function UpcomingList({ items, days }: { items: readonly UpcomingItem[]; days: number }) {
  if (items.length === 0) {
    return <p className="text-sm text-neutral-500">No renewals in the next {days} days.</p>;
  }

  return (
    <ol className="divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
      {items.map((item) => (
        <li key={item.id} className="flex items-baseline justify-between gap-4 py-2">
          <span className="w-28 shrink-0 tabular-nums text-neutral-500">
            {dayFormat.format(item.date)}
          </span>
          <span className="flex-1">{item.name}</span>
          <span className="tabular-nums">{formatCents(item.amountCents, item.currency)}</span>
        </li>
      ))}
    </ol>
  );
}
