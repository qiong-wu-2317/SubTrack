import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteSubscriptionForm } from "@/components/DeleteSubscriptionForm";
import { StatusControls } from "@/components/StatusControls";
import { SubscriptionEditForm } from "@/components/SubscriptionEditForm";
import { effectiveStatus } from "@/lib/status";
import { getSubscription } from "@/server/services/subscriptions";

// Status shown and allowed depends on today's date (BR-5), so render on every request.
export const dynamic = "force-dynamic";

/** US-2: edit one subscription. */
export default async function SubscriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const subscription = await getSubscription(id);
  if (subscription === null) notFound();
  // `now` is taken here at the edge; BR-5 may already have expired it.
  const status = effectiveStatus(subscription, new Date());

  return (
    <main className="mx-auto max-w-3xl p-6 sm:p-8">
      <Link href="/subscriptions" className="text-sm text-neutral-500 hover:underline">
        ← All subscriptions
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">{subscription.name}</h1>
      <p className="mt-1 text-sm text-neutral-500">Status: {status}</p>

      <section aria-label="Status" className="mt-6">
        <StatusControls id={subscription.id} status={status} />
      </section>

      <section aria-label="Edit" className="mt-6">
        <SubscriptionEditForm subscription={subscription} />
      </section>

      <section aria-label="Delete" className="mt-10 border-t border-neutral-200 pt-6 dark:border-neutral-800">
        <DeleteSubscriptionForm id={subscription.id} name={subscription.name} />
      </section>
    </main>
  );
}
