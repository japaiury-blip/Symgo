import type { AppointmentItem } from "@/features/agenda/domain/agenda-input";

export const demoTenantId = "f0000000-0000-4000-8000-000000000001";
export const demoServices = [
  { id: "wash", name: "Lavagem completa", price_cents: 6000, duration_minutes: 45 },
  { id: "premium", name: "Lavagem premium", price_cents: 8500, duration_minutes: 60 },
  { id: "interior", name: "Higienização interna", price_cents: 15000, duration_minutes: 90 },
];

export const demoAppointments: AppointmentItem[] = [
  {
    id: "f0000000-0000-4000-8000-000000000011",
    start: "2026-12-16T11:00:00Z",
    end: "2026-12-16T12:00:00Z",
    customer: "Cliente exemplo A",
    vehicle: "Corolla",
    plate: "DEM1A01",
    service: "Lavagem premium",
    price_cents: 8500,
    status: "scheduled",
    operation_status: "in_service",
  },
  {
    id: "f0000000-0000-4000-8000-000000000012",
    start: "2026-12-16T12:00:00Z",
    end: "2026-12-16T12:45:00Z",
    customer: "Cliente exemplo B",
    vehicle: "Civic",
    plate: "DEM1A02",
    service: "Lavagem completa",
    price_cents: 6000,
    status: "scheduled",
    operation_status: "received",
  },
  {
    id: "f0000000-0000-4000-8000-000000000013",
    start: "2026-12-16T13:00:00Z",
    end: "2026-12-16T14:30:00Z",
    customer: "Cliente exemplo C",
    vehicle: "Compass",
    plate: "DEM1A03",
    service: "Higienização interna",
    price_cents: 15000,
    status: "scheduled",
    operation_status: "ready",
  },
];
