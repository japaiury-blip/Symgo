import { z } from "zod";
import { attendanceMode, serviceAttendanceMode } from "@/features/agenda/domain/agenda-input";

const day = z
  .object({
    weekday: z.number().int().min(0).max(6),
    opens_minute: z.number().int().min(0).max(1439),
    closes_minute: z.number().int().min(1).max(1440),
  })
  .refine((value) => value.opens_minute < value.closes_minute);

const service = z.object({
  name: z.string().trim().min(2).max(100),
  price_cents: z.number().int().min(0).max(100000000),
  duration_minutes: z.number().int().min(5).max(1440),
  return_days: z.number().int().min(1).max(3650).nullable(),
  attendance_mode: serviceAttendanceMode.optional(),
});

export const operationInput = z.discriminatedUnion("step", [
  z.object({
    tenantId: z.string().uuid(),
    step: z.literal("hours"),
    payload: z.object({
      capacity: z.number().int().min(1).max(50),
      attendance_mode: attendanceMode.optional(),
      days: z
        .array(day)
        .min(1)
        .max(7)
        .refine((days) => new Set(days.map((item) => item.weekday)).size === days.length),
    }),
  }),
  z.object({
    tenantId: z.string().uuid(),
    step: z.literal("services"),
    payload: z.object({
      services: z
        .array(service)
        .min(1)
        .max(20)
        .refine(
          (services) =>
            new Set(services.map((item) => item.name.toLowerCase())).size === services.length,
        ),
    }),
  }),
]);

export type OperationInput = z.infer<typeof operationInput>;

export function timeMinutes(value: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
  const [hours = "", minutes = ""] = value.split(":");
  return Number(hours) * 60 + Number(minutes);
}

export function priceCents(value: string) {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(normalized)) return NaN;
  const [whole = "", fraction = ""] = normalized.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function nextOperationStep(steps: readonly string[]) {
  if (!steps.includes("hours")) return "hours";
  if (!steps.includes("services")) return "services";
  return null;
}
