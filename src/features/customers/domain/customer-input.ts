import { z } from "zod";
import { operationState } from "@/features/agenda/domain/agenda-input";

const uuid = z.string().uuid();
export const searchCustomersInput = z.object({
  tenantId: uuid,
  query: z.string().trim().max(120),
});
export const customerProfileInput = z.object({ tenantId: uuid, customerId: uuid });
export const attachVehicleInput = customerProfileInput.extend({
  vehicleId: uuid,
  plate: z.string().regex(/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/),
  model: z.string().trim().min(2).max(100),
});
export const customerList = z
  .array(
    z.object({
      id: uuid,
      name: z.string(),
      phone: z.string().nullable(),
      vehicle_count: z.number().int().nonnegative(),
    }),
  )
  .max(30);
export const customerProfile = z.object({
  id: uuid,
  name: z.string(),
  phone: z.string().nullable(),
  created_at: z.string(),
  timezone: z.string(),
  vehicles: z.array(z.object({ id: uuid, model: z.string(), plate: z.string() })).max(100),
  vehicles_truncated: z.boolean(),
  history: z
    .array(
      z.object({
        id: uuid,
        at: z.string(),
        vehicle_id: uuid,
        vehicle: z.string(),
        plate: z.string(),
        state: operationState,
        source: z.enum(["booking", "walk_in"]),
        services: z.string(),
        price_cents: z.number().int().nonnegative(),
      }),
    )
    .max(50),
  history_truncated: z.boolean(),
});
export type CustomerList = z.infer<typeof customerList>;
export type CustomerProfile = z.infer<typeof customerProfile>;
