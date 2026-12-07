import Link from "next/link";
import { CurrencySummaryCard } from "@/components/CurrencySummaryCard";
import { UpcomingList } from "@/components/UpcomingList";
import { UpcomingQuerySchema } from "@/server/schemas";
import { getSpendSummary } from "@/server/services/summary";
import { getUpcoming } from "@/server/services/upcoming";

// Spend and the upcoming window depend on today's date (BR-5), so render on every request.
export const dynamic = "force-dynamic";

const WINDOWS = [7, 30] as const;
const DEFAULT_DAYS = 30;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** A bad `?days=` on a page link shouldn't break the dashboard; show the default window instead. */
function daysFrom(raw: string | string[] | undefined): number {
  const parsed = UpcomingQuerySchema.safeParse({ days: typeof raw === "string" ? raw : undefined });
  return parsed.success ? parsed.data.days : DEFAULT_DAYS;
}

/** US-3: spend per currency (BR-6). US-4: renewals due in the next 7 / 30 days. */
export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const days = daysFrom((await searchParams).days);
  // `now` is taken here at the edge; domain code always receives it as a parameter.
  const now = new Date();
  const [summaries, upcoming] = await Promise.all([
    getSpendSummary({ now }),
    getUpcoming({ days, now }),
  ]);

  return (
    <main className="mx-auto max-w-5xl p-6 sm:p-8">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-semibold">SubTrack</h1>
        <Link href="/subscriptions" className="text-sm text-neutral-500 hover:underline">
          Manage subscriptions →
        </Link>
      </div>
      <p className="mt-1 text-sm text-neutral-500">
        Active subscriptions only. Each currency is totalled separately.
      </p>

      {summaries.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500 dark:border-neutral-700">
          No active subscriptions yet.
        </p>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {summaries.map((summary) => (
            <CurrencySummaryCard key={summary.currency} summary={summary} />
          ))}
        </div>
      )}

      <section
        aria-labelledby="upcoming"
        className="mt-8 rounded-xl border border-neutral-200 p-6 dark:border-neutral-800"
      >
        <header className="mb-3 flex items-baseline justify-between">
          <h2 id="upcoming" className="text-lg font-semibold">
            Upcoming
          </h2>
          <nav aria-label="Upcoming window" className="flex gap-1 text-sm">
            {WINDOWS.map((window) => (
              <Link
                key={window}
                href={`/?days=${window}`}
                aria-current={window === days ? "page" : undefined}
                className="rounded-md px-2 py-1 text-neutral-500 aria-[current=page]:bg-neutral-100 aria-[current=page]:font-medium aria-[current=page]:text-neutral-900 dark:aria-[current=page]:bg-neutral-800 dark:aria-[current=page]:text-neutral-100"
              >
                {window} days
              </Link>
            ))}
          </nav>
        </header>
        <UpcomingList items={upcoming} days={days} />
      </section>
    </main>
  );
}
