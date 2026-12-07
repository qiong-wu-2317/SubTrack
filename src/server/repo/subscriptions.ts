import "server-only";
import type { Fee as FeeRow, Subscription as SubscriptionRow } from "@prisma/client";
import { cents } from "@/lib/money";
import {
  BILLING_CYCLES,
  FEE_KINDS,
  SUBSCRIPTION_STATUSES,
  type Fee,
  type SubscriptionDetail,
  type SubscriptionRecord,
} from "@/lib/types";
import { db } from "@/server/repo/db";
import type { SubscriptionUpdate } from "@/server/schemas";

// ADR-6: the DB stores plain strings. A value outside the domain list is bad data;
// fail loudly rather than silently miscounting spend.
function oneOf<T extends string>(allowed: readonly T[], value: string, field: string): T {
  const match = allowed.find((v) => v === value);
  if (match === undefined) throw new Error(`Unexpected ${field} in database: "${value}"`);
  return match;
}

function toFee(row: FeeRow): Fee {
  return {
    kind: oneOf(FEE_KINDS, row.kind, "fee kind"),
    amountCents: cents(row.amountCents),
    recurring: row.recurring,
  };
}

function toRecord(row: SubscriptionRow & { fees: FeeRow[] }): SubscriptionRecord {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    currency: row.currency,
    amountCents: cents(row.amountCents),
    billingCycle: oneOf(BILLING_CYCLES, row.billingCycle, "billingCycle"),
    intervalDays: row.intervalDays,
    status: oneOf(SUBSCRIPTION_STATUSES, row.status, "status"),
    autoRenew: row.autoRenew,
    endDate: row.endDate,
    nextRenewalDate: row.nextRenewalDate,
    trialEndDate: row.trialEndDate,
    fees: row.fees.map(toFee),
  };
}

export async function listSubscriptionsWithFees(): Promise<SubscriptionRecord[]> {
  // Name order for lists; ties by id so the order is stable.
  const rows = await db.subscription.findMany({
    include: { fees: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  return rows.map(toRecord);
}

function toDetail(row: SubscriptionRow & { fees: FeeRow[] }): SubscriptionDetail {
  return {
    ...toRecord(row),
    vendor: row.vendor,
    startDate: row.startDate,
    nextRenewalDate: row.nextRenewalDate,
    trialEndDate: row.trialEndDate,
    paymentMethodId: row.paymentMethodId,
  };
}

export async function findSubscriptionById(id: string): Promise<SubscriptionDetail | null> {
  const row = await db.subscription.findUnique({ where: { id }, include: { fees: true } });
  return row === null ? null : toDetail(row);
}

export async function updateSubscriptionById(
  id: string,
  changes: SubscriptionUpdate,
): Promise<SubscriptionDetail> {
  const row = await db.subscription.update({ where: { id }, data: changes, include: { fees: true } });
  return toDetail(row);
}

/** Hard delete; the DB foreign key cascades the fees. Returns false when no row matched. */
export async function deleteSubscriptionById(id: string): Promise<boolean> {
  // deleteMany reports a count instead of throwing a Prisma error on a missing id.
  const { count } = await db.subscription.deleteMany({ where: { id } });
  return count > 0;
}
