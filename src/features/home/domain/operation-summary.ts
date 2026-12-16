import type { AppointmentItem } from "@/features/agenda/domain/agenda-input";
import type { HomeActivity } from "../components/merchant-home";
import type { OperationSummary } from "../components/operation-summary-card";

export function summarizeOperation(
  appointments: readonly AppointmentItem[],
  queue: readonly AppointmentItem[],
  timezone: string,
  walkInsToday = 0,
): { summary: OperationSummary; activities: HomeActivity[] } {
  const today = appointments.filter((item) => item.operation_status !== "cancelled");
  const expected = today
    .filter((item) => item.operation_status === "scheduled")
    .sort((a, b) => a.start.localeCompare(b.start));
  const ready = queue.filter((item) => item.operation_status === "ready");
  const time = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });
  const activities = [
    ...expected.slice(0, 1).map((item) => ({
      id: item.id,
      title: item.vehicle,
      description: `${time.format(new Date(item.start))} · ${item.service}`,
      ready: false,
    })),
    ...ready.slice(0, 1).map((item) => ({
      id: item.id,
      title: item.vehicle,
      description: "Aguardando retirada",
      ready: true,
    })),
  ];
  return {
    summary: {
      total: today.length + walkInsToday,
      expected: expected.length,
      inService: queue.filter(
        (item) => item.operation_status === "in_service" || item.operation_status === "finishing",
      ).length,
      ready: ready.length,
    },
    activities,
  };
}
