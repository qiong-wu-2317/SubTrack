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

/** A calendar day as `YYYY-MM-DD`, stored as UTC midnight (BR-7). */
const CalendarDateSchema = z.iso
  .date({ error: "must be a date (YYYY-MM-DD)" })
  .transform((day) => new Date(`${day}T00:00:00Z`));

const SubscriptionFieldsSchema = z.object({
  name: z.string().trim().min(1, { error: "name is required" }).max(100),
  vendor: z.string().trim().max(100).nullable().optional(),
  category: z.string().trim().max(50).optional(),
  // BR-1: integer minor units.
  amountCents: z
    .number({ error: "amountCents must be a number" })
    .int({ error: "amountCents must be an integer" })
    .nonnegative({ error: "amountCents must not be negative" }),
  currency: CurrencySchema,
  billingCycle: BillingCycleSchema,
  intervalDays: z.number().int().positive().nullable().optional(),
  startDate: CalendarDateSchema,
  nextRenewalDate: CalendarDateSchema.optional(),
  endDate: CalendarDateSchema.nullable().optional(),
  trialEndDate: CalendarDateSchema.nullable().optional(),
  autoRenew: z.boolean().optional(),
  status: SubscriptionStatusSchema.optional(),
  paymentMethodId: z.string().min(1).nullable().optional(),
});

// BR-2: a custom cycle needs its length.
const customNeedsInterval = {
  check: (v: { billingCycle?: string; intervalDays?: number | null }) =>
    v.billingCycle !== "custom" || (v.intervalDays ?? null) !== null,
  options: { error: "intervalDays is required for a custom cycle", path: ["intervalDays"] },
};

/** US-1: a whole subscription. */
export const SubscriptionInputSchema = SubscriptionFieldsSchema.refine(
  customNeedsInterval.check,
  customNeedsInterval.options,
);
export type SubscriptionInput = z.infer<typeof SubscriptionInputSchema>;

/** US-2: any subset of the US-1 fields, validated by the same rules. */
export const SubscriptionUpdateSchema = SubscriptionFieldsSchema.partial().refine(
  customNeedsInterval.check,
  customNeedsInterval.options,
);
export type SubscriptionUpdate = z.infer<typeof SubscriptionUpdateSchema>;

export const SubscriptionIdSchema = z.string().min(1, { error: "id is required" });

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
