import type { AppointmentItem } from "@/features/agenda/domain/agenda-input";

export const demoTenantId = "f0000000-0000-4000-8000-000000000001";
export const demoServices = [
  { id: "wash", name: "Lavagem completa", price_cents: 6000, duration_minutes: 45 },
  { id: "premium", name: "Lavagem premium", price_cents: 8500, duration_minutes: 60 },
  { id: "interior", name: "Higienização interna", price_cents: 15000, duration_minutes: 90 },
];

const examples = [
  {
    vehicle: "Toyota Corolla",
    hour: 10,
    minute: 0,
    service: "Lavagem completa",
    state: "scheduled",
  },
  { vehicle: "Honda Civic", hour: 8, minute: 0, service: "Lavagem completa", state: "ready" },
  { vehicle: "Jeep Compass", hour: 9, minute: 0, service: "Lavagem premium", state: "in_service" },
  { vehicle: "Fiat Strada", hour: 9, minute: 15, service: "Lavagem completa", state: "in_service" },
  {
    vehicle: "Hyundai HB20",
    hour: 9,
    minute: 30,
    service: "Lavagem completa",
    state: "in_service",
  },
  { vehicle: "VW Polo", hour: 8, minute: 30, service: "Lavagem completa", state: "ready" },
  ...[11, 12, 13, 14, 15].map((hour) => ({
    vehicle: "Veículo " + hour,
    hour,
    minute: 0,
    service: "Lavagem completa",
    state: "scheduled" as const,
  })),
  ...Array.from({ length: 7 }, (_, index) => ({
    vehicle: "Veículo " + (index + 1),
    hour: 7 + Math.floor(index / 3),
    minute: (index % 3) * 15,
    service: "Lavagem completa",
    state: "delivered" as const,
  })),
] as const;

export const demoAppointments: AppointmentItem[] = examples.map((item, index) => {
  const start = new Date(Date.UTC(2026, 11, 16, item.hour + 3, item.minute));
  return {
    id: `f0000000-0000-4000-8000-${String(index + 11).padStart(12, "0")}`,
    start: start.toISOString(),
    end: new Date(start.getTime() + 45 * 60_000).toISOString(),
    customer: index < 2 ? "Carlos Lima" : "Cliente exemplo " + (index + 1),
    vehicle: item.vehicle,
    plate: "DEM1A" + String(index + 1).padStart(2, "0"),
    service: item.service,
    price_cents: item.service === "Lavagem premium" ? 8500 : 6000,
    status: "scheduled",
    operation_status: item.state,
  };
});
