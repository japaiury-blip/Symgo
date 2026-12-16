import { z } from "zod";

const uuid = z.string().uuid();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const plate = z.string().regex(/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/);
const phone = z.string().regex(/^(55[1-9][0-9]{9,10})?$/);

export const agendaDayInput = z.object({ tenantId: uuid, day: day.optional() });
export const vehicleLookupInput = z.object({ tenantId: uuid, plate });
export const registrationInput = vehicleLookupInput.extend({
  customerId: uuid,
  vehicleId: uuid,
  name: z.string().trim().min(2).max(120),
  phone,
  model: z.string().trim().min(2).max(100),
});
export const slotsInput = z.object({ tenantId: uuid, day, serviceId: uuid, vehicleId: uuid });
export const bookingInput = slotsInput.extend({
  customerId: uuid,
  requestId: uuid,
  startMinute: z.number().int().min(0).max(1439),
});

export const agendaDay = z.object({
  day,
  today: day,
  timezone: z.string(),
  capacity: z.number().int().nullable(),
  truncated: z.boolean(),
  services: z.array(
    z.object({
      id: uuid,
      name: z.string(),
      price_cents: z.number().int(),
      duration_minutes: z.number().int(),
    }),
  ),
  appointments: z.array(
    z.object({
      id: uuid,
      start: z.string(),
      end: z.string(),
      customer: z.string(),
      vehicle: z.string(),
      plate: z.string(),
      service: z.string(),
      price_cents: z.number().int(),
      status: z.enum(["scheduled", "cancelled"]),
    }),
  ),
});
export type AgendaDay = z.infer<typeof agendaDay>;
export type VehicleChoice = {
  id: string;
  customerId: string;
  name: string;
  model: string;
  plate: string;
};

export function normalizePlate(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function minuteLabel(value: number) {
  return (
    String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0")
  );
}

export function moneyLabel(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}
