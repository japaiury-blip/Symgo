import { useEffect, useRef, useState, type FormEvent } from "react";
import { CalendarDays, Car, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeedbackState } from "@/components/shared/feedback-state";
import { normalizeWhatsapp } from "@/features/connect/domain/connect-input";
import {
  createAppointment,
  findVehicle,
  loadAgendaDay,
  loadAvailableSlots,
  registerVehicle,
} from "../application/agenda-actions";
import {
  bookingInput,
  minuteLabel,
  moneyLabel,
  normalizePlate,
  registrationInput,
  vehicleLookupInput,
  type AgendaDay,
  type VehicleChoice,
} from "../domain/agenda-input";

const field = "min-h-12 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base";

export function AgendaPanel({ tenantId }: { tenantId: string }) {
  const [day, setDay] = useState("");
  const [revision, setRevision] = useState(0);
  const [agenda, setAgenda] = useState<AgendaDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [plate, setPlate] = useState("");
  const [vehicle, setVehicle] = useState<VehicleChoice | null>(null);
  const [missing, setMissing] = useState(false);
  const [serviceId, setServiceId] = useState("");
  const [slots, setSlots] = useState<number[] | null>(null);
  const [minute, setMinute] = useState<number | null>(null);
  const registration = useRef<{ key: string; customerId: string; vehicleId: string } | null>(null);
  const booking = useRef<{ key: string; requestId: string } | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      setLoading(true);
      setLoadError("");
      setAgenda(null);
      try {
        const result = await loadAgendaDay({ data: { tenantId, ...(day ? { day } : {}) } });
        if (!alive) return;
        if (result.ok) setAgenda(result.value);
        else setLoadError(result.message);
      } catch {
        if (alive) setLoadError("Não foi possível carregar a agenda.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [tenantId, day, revision]);

  function clearSlots() {
    setSlots(null);
    setMinute(null);
  }

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch {
      setError("Não foi possível concluir. Tente novamente.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      const input = vehicleLookupInput.safeParse({ tenantId, plate: normalizePlate(plate) });
      if (!input.success) {
        setError("Informe uma placa válida.");
        return;
      }
      setVehicle(null);
      setMissing(false);
      clearSlots();
      const result = await findVehicle({ data: input.data });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setVehicle(result.value);
      setMissing(!result.value);
    });
  }

  function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      tenantId,
      plate: normalizePlate(plate),
      name: String(form.get("name") ?? "").trim(),
      phone: normalizeWhatsapp(String(form.get("phone") ?? "")),
      model: String(form.get("model") ?? "").trim(),
    };
    void run(async () => {
      const key = JSON.stringify(values);
      if (registration.current?.key !== key) {
        registration.current = {
          key,
          customerId: crypto.randomUUID(),
          vehicleId: crypto.randomUUID(),
        };
      }
      const input = registrationInput.safeParse({
        ...values,
        customerId: registration.current.customerId,
        vehicleId: registration.current.vehicleId,
      });
      if (!input.success) {
        setError("Confira os dados do cliente e do veículo.");
        return;
      }
      const result = await registerVehicle({ data: input.data });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setVehicle(result.value);
      setMissing(false);
      registration.current = null;
      clearSlots();
    });
  }

  function availability() {
    if (!agenda || !vehicle || !serviceId) return;
    const data = { tenantId, day: agenda.day, serviceId, vehicleId: vehicle.id };
    void run(async () => {
      clearSlots();
      const result = await loadAvailableSlots({ data });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSlots(result.value);
    });
  }

  function reserve() {
    if (!agenda || !vehicle || !serviceId || minute === null) return;
    const values = {
      tenantId,
      day: agenda.day,
      serviceId,
      vehicleId: vehicle.id,
      customerId: vehicle.customerId,
      startMinute: minute,
    };
    void run(async () => {
      const key = JSON.stringify(values);
      if (booking.current?.key !== key) booking.current = { key, requestId: crypto.randomUUID() };
      const input = bookingInput.safeParse({ ...values, requestId: booking.current.requestId });
      if (!input.success) {
        setError("Confira o agendamento.");
        return;
      }
      const result = await createAppointment({ data: input.data });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      booking.current = null;
      setNotice("Agendamento confirmado.");
      setFormOpen(false);
      setVehicle(null);
      setPlate("");
      setServiceId("");
      clearSlots();
      setRevision((value) => value + 1);
    });
  }

  const time = (value: string) =>
    new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: agenda?.timezone ?? "America/Bahia",
    }).format(new Date(value));

  return (
    <section className="space-y-4" aria-label="Agenda do estabelecimento">
      <div className="flex items-center gap-3">
        <CalendarDays size={22} strokeWidth={1.5} aria-hidden="true" />
        <input
          type="date"
          aria-label="Dia da agenda"
          className={field}
          value={day || agenda?.day || ""}
          disabled={busy || loading}
          onChange={(event) => {
            setDay(event.target.value);
            clearSlots();
            setNotice("");
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={busy || loading}
          onClick={() => {
            clearSlots();
            setRevision((value) => value + 1);
          }}
        >
          Atualizar
        </Button>
      </div>
      {loading && (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando agenda…
        </p>
      )}
      {loadError && (
        <FeedbackState
          kind="error"
          title="Agenda indisponível"
          description={loadError}
          action={{ label: "Tentar novamente", onClick: () => setRevision((value) => value + 1) }}
        />
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-accent p-3 text-sm">
          {notice}
        </p>
      )}
      {agenda && !loading && (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {agenda.appointments.length} agendamentos · capacidade {agenda.capacity ?? "—"}
            </p>
            <Button
              type="button"
              disabled={
                busy || agenda.day < agenda.today || !agenda.services.length || !agenda.capacity
              }
              onClick={() => {
                setFormOpen((value) => !value);
                setError("");
              }}
            >
              <Plus size={18} /> {formOpen ? "Fechar" : "Agendar"}
            </Button>
          </div>
          {formOpen && (
            <div className="space-y-4 rounded-2xl border bg-card p-4">
              <h2 className="text-lg font-medium">Novo agendamento</h2>
              <form onSubmit={search} className="flex gap-2">
                <input
                  aria-label="Placa do veículo"
                  className={field}
                  placeholder="ABC1D23"
                  maxLength={8}
                  value={plate}
                  disabled={busy}
                  onChange={(event) => {
                    setPlate(event.target.value.toUpperCase());
                    setVehicle(null);
                    setMissing(false);
                    clearSlots();
                  }}
                />
                <Button type="submit" variant="outline" disabled={busy}>
                  <Search size={18} /> Buscar
                </Button>
              </form>
              {missing && (
                <form onSubmit={register} className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Veículo não cadastrado. Cadastre o cliente e o veículo.
                  </p>
                  <label className="block space-y-1 text-sm">
                    Cliente
                    <input
                      className={field}
                      name="name"
                      autoComplete="off"
                      maxLength={120}
                      required
                      disabled={busy}
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    Telefone (opcional)
                    <input
                      className={field}
                      name="phone"
                      type="tel"
                      maxLength={24}
                      disabled={busy}
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    Modelo do veículo
                    <input
                      className={field}
                      name="model"
                      maxLength={100}
                      required
                      disabled={busy}
                    />
                  </label>
                  <Button type="submit" className="w-full" disabled={busy}>
                    Cadastrar
                  </Button>
                </form>
              )}
              {vehicle && (
                <>
                  <div className="flex items-center gap-3 rounded-xl bg-muted p-3">
                    <Car size={22} aria-hidden="true" />
                    <div>
                      <p className="font-medium">
                        {vehicle.model} · {vehicle.plate}
                      </p>
                      <p className="text-sm text-muted-foreground">{vehicle.name}</p>
                    </div>
                  </div>
                  <label className="block space-y-1 text-sm">
                    Serviço
                    <select
                      className={field}
                      value={serviceId}
                      disabled={busy}
                      onChange={(event) => {
                        setServiceId(event.target.value);
                        clearSlots();
                      }}
                    >
                      <option value="">Selecione</option>
                      {agenda.services.map((service) => (
                        <option key={service.id} value={service.id}>
                          {service.name} · {moneyLabel(service.price_cents)} ·{" "}
                          {service.duration_minutes} min
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={busy || !serviceId}
                    onClick={availability}
                  >
                    Consultar horários
                  </Button>
                  {slots && (
                    <div className="space-y-2">
                      <p className="text-sm">Horários disponíveis</p>
                      {slots.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                          Nenhum horário disponível para este serviço.
                        </p>
                      )}
                      <div className="grid grid-cols-3 gap-2">
                        {slots.map((slot) => (
                          <Button
                            key={slot}
                            type="button"
                            variant={minute === slot ? "default" : "outline"}
                            aria-pressed={minute === slot}
                            disabled={busy}
                            onClick={() => setMinute(slot)}
                          >
                            {minuteLabel(slot)}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                  <Button
                    type="button"
                    className="w-full"
                    disabled={busy || minute === null}
                    onClick={reserve}
                  >
                    {busy ? "Processando…" : "Confirmar agendamento"}
                  </Button>
                </>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
          )}
          {agenda.truncated && (
            <p className="text-sm text-muted-foreground">
              Exibindo os primeiros 500 registros deste dia.
            </p>
          )}
          {agenda.appointments.length === 0 && (
            <FeedbackState
              kind="empty"
              title="Nenhum agendamento"
              description="Os agendamentos confirmados deste dia aparecerão aqui."
            />
          )}
          {agenda.appointments.map((item) => (
            <article key={item.id} className="space-y-2 rounded-2xl border bg-card p-4">
              <div className="flex justify-between gap-2">
                <p className="font-medium tabular-nums">
                  {time(item.start)} – {time(item.end)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.status === "scheduled" ? "Agendado" : "Cancelado"}
                </p>
              </div>
              <p>
                {item.customer} · {item.vehicle}
              </p>
              <p className="text-sm text-muted-foreground">
                {item.plate} · {item.service}
              </p>
              <p className="text-sm">{moneyLabel(item.price_cents)}</p>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
