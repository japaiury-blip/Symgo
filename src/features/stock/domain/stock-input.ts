import { z } from "zod";

const uuid = z.string().uuid();
const quantity = z.number().int().min(0).max(1000000000);
export const stockPurpose = z.enum(["resale", "supply"]);
export const stockUnit = z.enum(["unit", "ml", "g"]);
export const stockListInput = z.object({
  tenantId: uuid,
  offset: z.number().int().min(0).max(100000),
});
export const stockCreateInput = z
  .object({
    tenantId: uuid,
    requestId: uuid,
    name: z.string().trim().min(2).max(100),
    purpose: stockPurpose,
    unit: stockUnit,
    minimumQty: quantity,
    priceCents: z.number().int().min(0).max(2147483647).optional(),
  })
  .refine((v) =>
    v.purpose === "resale" ? v.unit === "unit" && v.priceCents !== undefined : v.priceCents === undefined,
  );
export const stockMoveInput = z.object({
  tenantId: uuid,
  requestId: uuid,
  itemId: uuid,
  delta: z.number().int().min(-1000000000).max(1000000000).refine((v) => v !== 0),
  reason: z.string().trim().min(3).max(160),
});
export const stockItem = z.object({
  id: uuid,
  name: z.string(),
  purpose: stockPurpose,
  unit: stockUnit,
  minimum_qty: quantity,
  quantity,
  sale_price_cents: z.number().int().nonnegative().nullable(),
  low_stock: z.boolean(),
});
export const stockList = z.object({ items: z.array(stockItem), has_more: z.boolean() });
export const stockHistoryInput = stockListInput.extend({ itemId: uuid });
export const stockHistory = z.object({
  items: z.array(
    z.object({
      id: uuid,
      delta_qty: z.number().int(),
      reason: z.string(),
      created_at: z.string(),
    }),
  ),
  has_more: z.boolean(),
});
export type StockList = z.infer<typeof stockList>;
export type StockItem = z.infer<typeof stockItem>;
export type StockHistory = z.infer<typeof stockHistory>;
export type StockPurpose = z.infer<typeof stockPurpose>;
export type StockUnit = z.infer<typeof stockUnit>;

export const unitLabels: Record<StockUnit, string> = { unit: "un.", ml: "ml", g: "g" };

export function parseQuantity(value: string): number | null {
  if (!/^\d{1,10}$/.test(value.trim())) return null;
  const parsed = quantity.safeParse(Number(value));
  return parsed.success ? parsed.data : null;
}
