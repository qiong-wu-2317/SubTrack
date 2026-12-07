import Link from "next/link";
import { notFound } from "next/navigation";
import { SubscriptionEditForm } from "@/components/SubscriptionEditForm";
import { getSubscription } from "@/server/services/subscriptions";

// Status shown and allowed depends on today's date (BR-5), so render on every request.
export const dynamic = "force-dynamic";

/** US-2: edit one subscription. */
export default async function SubscriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const subscription = await getSubscription(id);
  if (subscription === null) notFound();

  return (
    <main className="mx-auto max-w-3xl p-6 sm:p-8">
      <Link href="/subscriptions" className="text-sm text-neutral-500 hover:underline">
        ← All subscriptions
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">{subscription.name}</h1>

      <section aria-label="Edit" className="mt-6">
        <SubscriptionEditForm subscription={subscription} />
      </section>
    </main>
  );
}
