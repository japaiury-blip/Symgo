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
const distinctServices = z
  .array(uuid)
  .min(1)
  .max(20)
  .refine((ids) => new Set(ids).size === ids.length);
export const slotsInput = z.object({
  tenantId: uuid,
  day,
  serviceIds: distinctServices,
  vehicleId: uuid,
});
export const bookingInput = slotsInput.extend({
  customerId: uuid,
  requestId: uuid,
  startMinute: z.number().int().min(0).max(1439),
});

export const attendanceMode = z.enum(["queue", "booking", "hybrid"]);
export type AttendanceMode = z.infer<typeof attendanceMode>;
export const serviceAttendanceMode = z.enum(["inherit", "queue", "booking", "hybrid"]);
export type ServiceAttendanceMode = z.infer<typeof serviceAttendanceMode>;
export const serviceAttendanceModeInput = z.object({
  tenantId: uuid,
  serviceId: uuid,
  mode: serviceAttendanceMode,
});
export const attendanceModeInput = z.object({ tenantId: uuid, mode: attendanceMode });
export const walkInInput = z.object({
  tenantId: uuid,
  requestId: uuid,
  customerId: uuid,
  vehicleId: uuid,
  serviceIds: distinctServices,
});

export const operationState = z.enum([
  "scheduled",
  "received",
  "in_service",
  "finishing",
  "ready",
  "delivered",
  "cancelled",
]);
export type OperationState = z.infer<typeof operationState>;

export const operationLabels: Record<OperationState, string> = {
  scheduled: "Agendado",
  received: "Recebido",
  in_service: "Em serviço",
  finishing: "Acabamento",
  ready: "Pronto para retirada",
  delivered: "Entregue",
  cancelled: "Cancelado",
};

const transitions: Record<OperationState, OperationState | null> = {
  scheduled: "received",
  received: "in_service",
  in_service: "finishing",
  finishing: "ready",
  ready: "delivered",
  delivered: null,
  cancelled: null,
};

export function nextOperation(state: OperationState) {
  return transitions[state];
}

export function canCancelOperation(state: OperationState) {
  return state === "scheduled" || state === "received";
}

export const transitionInput = z
  .object({
    tenantId: uuid,
    appointmentId: uuid,
    requestId: uuid,
    expected: operationState,
    next: operationState,
    reason: z.string().trim().max(240),
  })
  .refine((value) =>
    value.next === "cancelled"
      ? canCancelOperation(value.expected) && value.reason.length >= 3
      : nextOperation(value.expected) === value.next && value.reason === "",
  );

export const appointmentItem = z.object({
  id: uuid,
  start: z.string(),
  end: z.string(),
  customer: z.string(),
  vehicle: z.string(),
  plate: z.string(),
  service: z.string(),
  price_cents: z.number().int(),
  status: z.enum(["scheduled", "cancelled"]),
  operation_status: operationState,
  source: z.enum(["booking", "walk_in"]).optional(),
  appointment_id: uuid.nullable().optional(),
  received_at: z.string().nullable().optional(),
  estimated_minutes: z.number().int().positive().optional(),
});
export type AppointmentItem = z.infer<typeof appointmentItem>;

export const operationQueue = z.object({
  items: z.array(appointmentItem),
  truncated: z.boolean(),
  occupied: z.number().int().min(0),
  capacity: z.number().int().nullable(),
  attendance_mode: attendanceMode.nullable().optional(),
  walk_ins_today: z.number().int().min(0).optional(),
});
export type OperationQueue = z.infer<typeof operationQueue>;
export const operationQueueInput = z.object({ tenantId: uuid });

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
      attendance_mode: serviceAttendanceMode.optional(),
    }),
  ),
  appointments: z.array(appointmentItem),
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
