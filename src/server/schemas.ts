import "server-only";
import { z } from "zod";
import { BILLING_CYCLES, FEE_KINDS, SUBSCRIPTION_STATUSES } from "@/lib/types";

// Built from the domain tuples so Zod and src/lib can never disagree (ADR-6).
export const BillingCycleSchema = z.enum(BILLING_CYCLES);
export const SubscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
export const FeeKindSchema = z.enum(FEE_KINDS);

/** ISO 4217 code, uppercase (BR-6). */
export const CurrencySchema = z
  .string()
  .regex(/^[A-Z]{3}$/, { error: "currency must be a 3-letter uppercase ISO code" });

export const SummaryQuerySchema = z.object({
  currency: CurrencySchema.optional(),
});
export type SummaryQuery = z.infer<typeof SummaryQuerySchema>;

const DAYS_ERROR = "days must be a whole number from 1 to 365";

/** US-4: the look-ahead window. Query strings are text, so only plain digits are accepted. */
export const UpcomingQuerySchema = z.object({
  days: z
    .string()
    .regex(/^\d+$/, { error: DAYS_ERROR })
    .transform(Number)
    .pipe(z.number().int().min(1, { error: DAYS_ERROR }).max(365, { error: DAYS_ERROR }))
    .default(30),
});
export type UpcomingQuery = z.infer<typeof UpcomingQuerySchema>;
