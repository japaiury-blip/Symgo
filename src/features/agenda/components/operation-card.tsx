import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  canCancelOperation,
  moneyLabel,
  nextOperation,
  operationLabels,
  type AppointmentItem,
  type OperationState,
} from "../domain/agenda-input";

const stateColors: Record<OperationState, string> = {
  scheduled: "bg-[#E2EDFA] text-[#35669C]",
  received: "bg-[#E5E9EA] text-[#465358]",
  in_service: "bg-[#FFF0D9] text-[#8A5518]",
  finishing: "bg-[#FFF0D9] text-[#8A5518]",
  ready: "bg-[#EEE6FA] text-[#7951A8]",
  delivered: "bg-[#DDF1E3] text-[#327749]",
  cancelled: "bg-[#FBE4E4] text-[#A33737]",
};

const actionLabels: Partial<Record<OperationState, string>> = {
  received: "Receber veículo",
  in_service: "Iniciar serviço",
  finishing: "Iniciar acabamento",
  ready: "Marcar como pronto",
  delivered: "Confirmar entrega",
};

type Props = {
  item: AppointmentItem;
  timezone: string;
  busy: boolean;
  children?: ReactNode;
  onAdvance: (item: AppointmentItem, next: OperationState, reason: string) => void;
};

export function OperationCard({ item, timezone, busy, onAdvance, children }: Props) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmDelivery, setConfirmDelivery] = useState(false);
  const next = nextOperation(item.operation_status);
  const time = (value: string) =>
    new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: timezone,
    }).format(new Date(value));

  return (
    <article className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium tabular-nums">
          {item.source === "walk_in" ? "Chegada · " : ""}
          {time(item.start)}
        </p>
        <span className={`rounded-full px-3 py-1 text-xs ${stateColors[item.operation_status]}`}>
          {operationLabels[item.operation_status]}
        </span>
      </div>
      <div>
        <p className="font-medium">
          {item.vehicle} · {item.plate}
        </p>
        <p className="text-sm text-muted-foreground">{item.customer}</p>
      </div>
      <div className="flex justify-between gap-2 text-sm">
        <p>{item.service}</p>
        <p>{moneyLabel(item.price_cents)}</p>
      </div>
      {next && !cancelOpen && (
        <>
          {next === "delivered" && confirmDelivery && (
            <p className="text-sm text-muted-foreground">
              Confirme a entrega física do veículo. Isso não registra pagamento.
            </p>
          )}
          <Button
            type="button"
            className="w-full"
            disabled={busy}
            onClick={() => {
              if (next === "delivered" && !confirmDelivery) setConfirmDelivery(true);
              else onAdvance(item, next, "");
            }}
          >
            {next === "delivered" && !confirmDelivery ? "Entregar veículo" : actionLabels[next]}
          </Button>
        </>
      )}
      {canCancelOperation(item.operation_status) &&
        (cancelOpen ? (
          <div className="space-y-2">
            <label className="block text-sm">
              Motivo do cancelamento
              <textarea
                className="mt-1 min-h-20 w-full rounded-xl border border-input bg-background p-3"
                value={reason}
                maxLength={240}
                disabled={busy}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setCancelOpen(false)}
              >
                Voltar
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={busy || reason.trim().length < 3}
                onClick={() => onAdvance(item, "cancelled", reason.trim())}
              >
                Confirmar cancelamento
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="ghost"
            className="w-full text-muted-foreground"
            disabled={busy}
            onClick={() => setCancelOpen(true)}
          >
            {item.operation_status === "scheduled"
              ? "Cancelar agendamento"
              : "Cancelar atendimento"}
          </Button>
        ))}
      {children}
    </article>
  );
}
