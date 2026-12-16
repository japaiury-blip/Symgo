import { z } from "zod";

const reserved = new Set([
  "app",
  "admin",
  "www",
  "api",
  "auth",
  "support",
  "status",
  "mail",
  "assets",
  "cdn",
  "connect",
  "dashboard",
]);

export const timezones = [
  { value: "America/Bahia", label: "Bahia" },
  { value: "America/Sao_Paulo", label: "Brasília" },
  { value: "America/Manaus", label: "Manaus" },
  { value: "America/Rio_Branco", label: "Rio Branco" },
  { value: "America/Noronha", label: "Fernando de Noronha" },
] as const;

export function suggestSlug(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63)
    .replace(/-+$/g, "");
}

export const businessInput = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(63)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .refine((value) => !reserved.has(value)),
  timezone: z.enum(timezones.map((zone) => zone.value)),
});

export type BusinessInput = z.infer<typeof businessInput>;
