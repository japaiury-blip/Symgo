import { useState } from "react";
import { CarFront, ChevronRight, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { moneyLabel, operationLabels } from "@/features/agenda/domain/agenda-input";
import type { CustomerProfile } from "../domain/customer-input";

export function CustomerProfileView({ profile }: { profile: CustomerProfile }) {
  const [vehicleId, setVehicleId] = useState("");
  const history = profile.history.filter((item) => !vehicleId || item.vehicle_id === vehicleId);
  const date = (value: string) =>
    new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: profile.timezone,
    }).format(new Date(value));
  return (
    <section className="space-y-5">
      <div className="rounded-2xl bg-brand-midnight p-5 text-white">
        <Users size={24} className="text-brand-mint" aria-hidden="true" />
        <h2 className="mt-3 text-xl font-medium">{profile.name}</h2>
        <p className="mt-1 text-sm text-brand-ice">{profile.phone ?? "Telefone não cadastrado"}</p>
        <p className="mt-3 text-sm text-brand-mint">
          {profile.vehicles.length}
          {profile.vehicles_truncated ? "+" : ""} veículos cadastrados
        </p>
      </div>
      <div className="space-y-3">
        <h3 className="text-lg font-medium">Veículos</h3>
        {profile.vehicles.map((vehicle) => (
          <button
            key={vehicle.id}
            type="button"
            aria-pressed={vehicleId === vehicle.id}
            onClick={() => setVehicleId(vehicleId === vehicle.id ? "" : vehicle.id)}
            className="flex w-full items-center gap-3 rounded-2xl bg-brand-canvas p-4 text-left"
          >
            <CarFront size={24} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{vehicle.model}</span>
              <span className="text-sm text-muted-foreground">{vehicle.plate}</span>
            </span>
            <span className="text-xs text-muted-foreground">
              {vehicleId === vehicle.id ? "Selecionado" : ""}
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-medium">Histórico</h3>
          {vehicleId && (
            <Button variant="ghost" onClick={() => setVehicleId("")}>
              Todos os veículos
            </Button>
          )}
        </div>
        {profile.history_truncated && (
          <p className="text-xs text-muted-foreground">
            Últimos 50 registros da conta; o filtro de veículo usa esses registros.
          </p>
        )}
        {history.length === 0 && (
          <p className="rounded-2xl bg-brand-canvas p-4 text-sm text-muted-foreground">
            Nenhum atendimento neste histórico.
          </p>
        )}
        {history.map((item) => (
          <article key={item.id} className="space-y-2 rounded-2xl bg-brand-canvas p-4">
            <div className="flex justify-between gap-2">
              <p className="font-medium">{item.vehicle}</p>
              <p className="text-sm font-medium">{moneyLabel(item.price_cents)}</p>
            </div>
            <p className="text-sm">{item.services}</p>
            <p className="text-xs text-muted-foreground">
              {date(item.at)} · {item.source === "walk_in" ? "Chegada" : "Reserva"}
            </p>
            <p className="text-sm">{operationLabels[item.state]}</p>
          </article>
        ))}
        <p className="text-xs text-muted-foreground">
          Valores dos serviços contratados, não confirmação de pagamento.
        </p>
      </div>
    </section>
  );
}
