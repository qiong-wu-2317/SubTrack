import Link from "next/link";
import { formatCents } from "@/lib/money";
import { effectiveStatus } from "@/lib/status";
import { listSubscriptions } from "@/server/services/subscriptions";

// Status depends on today's date (BR-5), so render on every request.
export const dynamic = "force-dynamic";

/** US-2: every subscription, each linking to its edit page. */
export default async function SubscriptionsPage() {
  const subscriptions = await listSubscriptions();
  // `now` is taken here at the edge; domain code receives it as a parameter.
  const now = new Date();

  return (
    <main className="mx-auto max-w-3xl p-6 sm:p-8">
      <Link href="/" className="text-sm text-neutral-500 hover:underline">
        ← Dashboard
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Subscriptions</h1>

      {subscriptions.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500 dark:border-neutral-700">
          No subscriptions yet.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-neutral-200 dark:divide-neutral-800">
          {subscriptions.map((sub) => (
            <li key={sub.id} className="flex items-center justify-between gap-4 py-3">
              <Link href={`/subscriptions/${sub.id}`} className="font-medium hover:underline">
                {sub.name}
              </Link>
              <span className="text-sm text-neutral-500">
                {formatCents(sub.amountCents, sub.currency)} / {sub.billingCycle} ·{" "}
                {effectiveStatus(sub, now)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
