import { z } from "zod";

export const connectThemes = ["midnight", "ocean", "forest", "graphite"] as const;

export const connectInput = z.object({
  tenantId: z.string().uuid(),
  bio: z.string().trim().max(240),
  theme: z.enum(connectThemes),
  showServices: z.boolean(),
  showHours: z.boolean(),
  whatsapp: z.string().regex(/^(55[1-9][0-9]{9,10})?$/),
  address: z.string().trim().max(240),
});

export type ConnectInput = z.infer<typeof connectInput>;

export function normalizeWhatsapp(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return "55" + digits;
  return digits;
}
