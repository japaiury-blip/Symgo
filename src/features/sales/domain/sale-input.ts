import { z } from "zod";

const uuid = z.string().uuid();
const cents = z.number().int().min(0).max(2147483647);
const services = z
  .array(uuid)
  .min(1)
  .max(20)
  .refine((ids) => new Set(ids).size === ids.length);
export const saleAccessInput = z.object({ tenantId: uuid });
export const createSaleInput = z.discriminatedUnion("source", [
  z.object({ tenantId: uuid, requestId: uuid, source: z.literal("order"), orderId: uuid }),
  z.object({
    tenantId: uuid,
    requestId: uuid,
    source: z.literal("standalone"),
    serviceIds: services,
  }),
]);
export const readSaleInput = z.discriminatedUnion("source", [
  z.object({ tenantId: uuid, source: z.literal("order"), orderId: uuid }),
  z.object({ tenantId: uuid, source: z.literal("sale"), saleId: uuid }),
]);
export const paymentMethod = z.enum(["cash", "pix", "card"]);
export type PaymentMethod = z.infer<typeof paymentMethod>;
export const paymentInput = z.object({
  tenantId: uuid,
  saleId: uuid,
  requestId: uuid,
  method: paymentMethod,
  amountCents: cents.min(1),
});
const correctionReason = z.string().trim().min(3).max(240);
export const reversePaymentInput = z.object({
  tenantId: uuid,
  saleId: uuid,
  paymentId: uuid,
  requestId: uuid,
  reason: correctionReason,
});
export const voidSaleInput = z.object({
  tenantId: uuid,
  saleId: uuid,
  reason: correctionReason,
});
export const saleProjection = z.object({
  can_manage: z.boolean().optional(),
  id: uuid,
  work_order_id: uuid.nullable(),
  status: z.enum(["open", "voided"]),
  currency: z.literal("BRL"),
  total_cents: cents,
  paid_cents: cents,
  balance_cents: cents,
  items: z
    .array(
      z.object({
        name: z.string(),
        unit_price_cents: cents,
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(20),
  payments: z.array(
    z.object({
      id: uuid,
      kind: z.enum(["receipt", "reversal"]),
      method: paymentMethod,
      amount_cents: cents.min(1),
      occurred_at: z.string(),
      reversal_of: uuid.nullable(),
    }),
  ),
});
export type SaleProjection = z.infer<typeof saleProjection>;
export const saleCatalog = z.array(z.object({ id: uuid, name: z.string(), price_cents: cents }));
export type SaleCatalog = z.infer<typeof saleCatalog>;
export const paymentLabels: Record<PaymentMethod, string> = {
  cash: "Dinheiro",
  pix: "Pix",
  card: "Cartão",
};

// Accept explicit decimal BRL amounts without rounding floating point.
export function parsePaymentCents(input: string): number | null {
  const normalized = input.trim().replace(",", ".");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return cents.min(1).safeParse(value).success ? value : null;
}
