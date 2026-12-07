import "server-only";
import type { Payment as PaymentRow } from "@prisma/client";
import { cents, type Cents } from "@/lib/money";
import type { PaymentRecord } from "@/lib/types";
import { db } from "@/server/repo/db";

export type NewPayment = {
  subscriptionId: string;
  amountCents: Cents;
  currency: string;
  paidAt: Date;
  periodStartDate: Date;
  periodEndDate: Date;
};

function toPayment(row: PaymentRow): PaymentRecord {
  return {
    id: row.id,
    subscriptionId: row.subscriptionId,
    amountCents: cents(row.amountCents),
    currency: row.currency,
    paidAt: row.paidAt,
    periodStartDate: row.periodStartDate,
    periodEndDate: row.periodEndDate,
  };
}

// Validation (BR-1 positive integer, BR-6 same currency) belongs to the logPayment
// service and its Zod schema; the repo only stores and maps.
export async function createPayment(input: NewPayment): Promise<PaymentRecord> {
  const row = await db.payment.create({ data: input });
  return toPayment(row);
}

export async function listPaymentsForSubscription(subscriptionId: string): Promise<PaymentRecord[]> {
  const rows = await db.payment.findMany({
    where: { subscriptionId },
    orderBy: [{ paidAt: "asc" }, { id: "asc" }],
  });
  return rows.map(toPayment);
}
