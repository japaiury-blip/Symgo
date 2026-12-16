import { z } from "zod";

const uuid = z.string().uuid();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const signedCents = z.number().int().safe();
export const financeDirection = z.enum(["income", "expense"]);
export const financeCategory = z.enum([
  "other_income",
  "supplies",
  "supplier",
  "staff",
  "utilities",
  "rent",
  "maintenance",
  "other",
]);
export const financeMonthInput = z.object({
  tenantId: uuid,
  month: day.optional(),
  offset: z.number().int().min(0).max(100000),
});
export const financeEntryInput = z
  .object({
    tenantId: uuid,
    requestId: uuid,
    direction: financeDirection,
    category: financeCategory,
    description: z.string().trim().min(3).max(160),
    amountCents: z.number().int().min(1).max(2147483647),
    day,
  })
  .refine((v) => (v.direction === "income") === (v.category === "other_income"));
export const financeReverseInput = z.object({
  tenantId: uuid,
  entryId: uuid,
  requestId: uuid,
  reason: z.string().trim().min(3).max(160),
});
export const financeMonth = z.object({
  month: day,
  today: day,
  income_cents: signedCents,
  expense_cents: signedCents,
  result_cents: signedCents,
  has_more: z.boolean(),
  movements: z.array(
    z.object({
      id: uuid,
      source: z.enum(["manual", "sale"]),
      direction: financeDirection,
      category: z.string(),
      description: z.string(),
      entry_day: day,
      signed_cents: signedCents,
      is_reversal: z.boolean(),
      can_reverse: z.boolean(),
      method: z.string().nullable(),
    }),
  ),
});
export type FinanceMonth = z.infer<typeof financeMonth>;
export type FinanceDirection = z.infer<typeof financeDirection>;
export type FinanceCategory = z.infer<typeof financeCategory>;

export const categoryLabels: Record<FinanceCategory, string> = {
  other_income: "Outras receitas",
  supplies: "Produtos e insumos",
  supplier: "Fornecedores",
  staff: "Pessoal",
  utilities: "Água e energia",
  rent: "Aluguel",
  maintenance: "Manutenção",
  other: "Outras despesas",
};

export function shiftMonth(month: string, delta: number): string {
  const [year, value] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, value! - 1 + delta, 1)).toISOString().slice(0, 10);
}
