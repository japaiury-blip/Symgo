import { CarFront, Check, Circle, Clock } from "lucide-react";
import {
  moneyLabel,
  operationLabels,
  type OperationState,
} from "@/features/agenda/domain/agenda-input";
import type { TrackingProjection } from "../domain/tracking-input";

const stages: OperationState[] = [
  "scheduled",
  "received",
  "in_service",
  "finishing",
  "ready",
  "delivered",
];

export function TrackingView({ data }: { data: TrackingProjection }) {
  const index = stages.indexOf(data.state);
  const steps = data.scheduled_at ? stages : stages.slice(1);
  const date = (value: string) =>
    new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: data.timezone,
    }).format(new Date(value));
  return (
    <section className="space-y-5">
      <header className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-midnight text-brand-mint">
          <CarFront size={26} aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-medium">{data.business}</h1>
          <p className="text-sm text-muted-foreground">Seu atendimento</p>
        </div>
      </header>
      <div className="space-y-3 rounded-3xl bg-brand-midnight p-5 text-white">
        <p className="text-sm text-brand-ice">Acompanhamento</p>
        <h2 className="text-3xl font-medium">{data.vehicle}</h2>
        <p className="text-sm text-brand-ice">{data.plate_masked}</p>
        <div className="h-px bg-white/15" />
        <p className="text-xl text-brand-mint">{operationLabels[data.state]}</p>
        {data.scheduled_at && (
          <p className="text-sm text-brand-ice">Reserva: {date(data.scheduled_at)}</p>
        )}
        <p className="text-sm text-brand-ice">Última atualização: {date(data.updated_at)}</p>
        {data.state === "ready" && <p className="text-sm">Seu veículo já pode ser retirado.</p>}
      </div>
      <div className="space-y-3">
        <h2 className="text-lg font-medium">Andamento do serviço</h2>
        {data.state === "cancelled" ? (
          <p className="rounded-xl bg-muted p-4 text-sm">
            Atendimento cancelado. Entre em contato com o estabelecimento.
          </p>
        ) : (
          steps.map((state) => {
            const completed = stages.indexOf(state) < index;
            const current = state === data.state;
            const Icon = completed ? Check : current ? Clock : Circle;
            return (
              <div key={state} className="flex items-center gap-3">
                <span
                  className={
                    completed || current
                      ? "grid size-9 place-items-center rounded-full bg-brand-mint text-brand-midnight"
                      : "grid size-9 place-items-center rounded-full bg-muted text-muted-foreground"
                  }
                >
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className={current ? "flex-1 font-medium" : "flex-1 text-sm"}>
                  {operationLabels[state]}
                </span>
                {current && <span className="text-xs text-muted-foreground">Agora</span>}
              </div>
            );
          })
        )}
      </div>
      <div className="space-y-3 rounded-2xl bg-brand-canvas p-4">
        <h2 className="font-medium">Serviços contratados</h2>
        {data.items.map((item, i) => (
          <div key={i} className="flex justify-between gap-3 text-sm">
            <span>
              {item.name}
              {item.quantity > 1 ? " × " + item.quantity : ""}
            </span>
            <span>{moneyLabel(item.price_cents * item.quantity)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t pt-3 font-medium">
          <span>Total contratado</span>
          <span>
            {moneyLabel(
              data.items.reduce((sum, item) => sum + item.price_cents * item.quantity, 0),
            )}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">Não representa confirmação de pagamento.</p>
      </div>
      <p className="text-center text-xs text-muted-foreground">powered by symgo.</p>
    </section>
  );
}
