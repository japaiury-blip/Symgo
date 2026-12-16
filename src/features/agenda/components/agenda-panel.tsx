import { useEffect, useRef, useState, type FormEvent } from "react";
import { CalendarDays, Car, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeedbackState } from "@/components/shared/feedback-state";
import { normalizeWhatsapp } from "@/features/connect/domain/connect-input";
import {
  createAppointment,
  advanceAppointment,
  loadOperationQueue,
  findVehicle,
  loadAgendaDay,
  loadAvailableSlots,
  registerVehicle,
  receiveWalkIn,
  changeAttendanceMode,
  changeServiceAttendanceMode,
  searchCustomers,
  attachVehicle,
} from "../application/agenda-actions";
import {
  bookingInput,
  walkInInput,
  attendanceMode,
  serviceAttendanceMode,
  type ServiceAttendanceMode,
  type AttendanceMode,
  minuteLabel,
  moneyLabel,
  normalizePlate,
  registrationInput,
  vehicleLookupInput,
  type AgendaDay,
  type AppointmentItem,
  type OperationQueue,
  type OperationState,
  type VehicleChoice,
} from "../domain/agenda-input";

import { attachVehicleInput, type CustomerList } from "@/features/customers/domain/customer-input";
import { OperationCard } from "./operation-card";
import { TrackingSharePanel } from "@/features/tracking/components/tracking-share-panel";
import type { TrackingShare } from "@/features/tracking/domain/tracking-input";

const field = "min-h-12 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base";

export function AgendaPanel({
  tenantId,
  initialView = "day",
  initialForm = false,
  canConfigure = false,
  trackingShares,
  onTrackingShare,
  onCheckout,
}: {
  tenantId: string;
  initialView?: "day" | "queue";
  initialForm?: boolean;
  canConfigure?: boolean;
  trackingShares?: Record<string, TrackingShare>;
  onTrackingShare?: (id: string, value: TrackingShare | null) => void;
  onCheckout?: (id: string) => void;
}) {
  const [day, setDay] = useState("");
  const [view, setView] = useState<"day" | "queue">(initialView);
  const [queue, setQueue] = useState<OperationQueue | null>(null);
  const [queueError, setQueueError] = useState("");
  const eventRequest = useRef<{ key: string; requestId: string } | null>(null);
  const [revision, setRevision] = useState(0);
  const [agenda, setAgenda] = useState<AgendaDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formOpen, setFormOpen] = useState(initialForm);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [plate, setPlate] = useState("");
  const [vehicle, setVehicle] = useState<VehicleChoice | null>(null);
  const [missing, setMissing] = useState(false);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerMatches, setCustomerMatches] = useState<CustomerList>([]);
  const [existingCustomer, setExistingCustomer] = useState<CustomerList[number] | null>(null);
  const [searchedCustomers, setSearchedCustomers] = useState(false);
  const [serviceModeDrafts, setServiceModeDrafts] = useState<Record<string, ServiceAttendanceMode>>(
    {},
  );
  const linkRequest = useRef<{ key: string; id: string } | null>(null);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [modeDraft, setModeDraft] = useState<AttendanceMode | null>(null);
  const reception = useRef<{ key: string; requestId: string } | null>(null);
  const mode = queue?.attendance_mode;
  const canReceive = mode === "queue" || mode === "hybrid";
  const canBook = mode === "booking" || mode === "hybrid";
  const eligibleServices =
    agenda?.services.filter((service) =>
      view === "queue"
        ? service.attendance_mode !== "booking"
        : service.attendance_mode !== "queue",
    ) ?? [];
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
      setQueue(null);
      setQueueError("");
      try {
        const [result, queueResult] = await Promise.all([
          loadAgendaDay({ data: { tenantId, ...(day ? { day } : {}) } }),
          loadOperationQueue({ data: { tenantId } }),
        ]);
        if (!alive) return;
        if (result.ok) setAgenda(result.value);
        else setLoadError(result.message);
        if (queueResult.ok) setQueue(queueResult.value);
        else setQueueError(queueResult.message);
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
      setExistingCustomer(null);
      setCustomerQuery("");
      setCustomerMatches([]);
      setSearchedCustomers(false);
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

  function searchExisting(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      setExistingCustomer(null);
      setSearchedCustomers(false);
      setCustomerMatches([]);
      const result = await searchCustomers({ data: { tenantId, query: customerQuery.trim() } });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setCustomerMatches(result.value);
      setSearchedCustomers(true);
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
      if (existingCustomer) {
        const payload = {
          tenantId,
          customerId: existingCustomer.id,
          model: values.model,
          plate: values.plate,
        };
        const key = JSON.stringify(payload);
        if (linkRequest.current?.key !== key)
          linkRequest.current = { key, id: crypto.randomUUID() };
        const input = attachVehicleInput.safeParse({
          ...payload,
          vehicleId: linkRequest.current.id,
        });
        if (!input.success) {
          setError("Confira a placa e o modelo.");
          return;
        }
        const result = await attachVehicle({ data: input.data });
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setVehicle({
          id: result.value,
          customerId: existingCustomer.id,
          name: existingCustomer.name,
          model: input.data.model,
          plate: input.data.plate,
        });
        setMissing(false);
        setExistingCustomer(null);
        linkRequest.current = null;
        clearSlots();
        return;
      }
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

  function saveServiceMode(serviceId: string) {
    const mode = serviceModeDrafts[serviceId];
    if (!mode || !canConfigure) return;
    void run(async () => {
      const result = await changeServiceAttendanceMode({ data: { tenantId, serviceId, mode } });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setServiceModeDrafts({});
      setServiceIds([]);
      clearSlots();
      setNotice("Modelo do serviço atualizado.");
      setRevision((value) => value + 1);
    });
  }

  function availability() {
    if (
      !agenda ||
      !vehicle ||
      !serviceIds.length ||
      serviceIds.some((id) => !eligibleServices.some((service) => service.id === id))
    )
      return;
    const data = {
      tenantId,
      day: agenda.day,
      serviceIds: [...serviceIds].sort(),
      vehicleId: vehicle.id,
    };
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
    if (
      !agenda ||
      !vehicle ||
      !serviceIds.length ||
      serviceIds.some((id) => !eligibleServices.some((service) => service.id === id)) ||
      minute === null
    )
      return;
    const values = {
      tenantId,
      day: agenda.day,
      serviceIds: [...serviceIds].sort(),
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
      clearSlots();
      setRevision((value) => value + 1);
    });
  }

  function receive() {
    if (
      !vehicle ||
      !serviceIds.length ||
      !canReceive ||
      serviceIds.some((id) => !eligibleServices.some((service) => service.id === id))
    )
      return;
    const values = {
      tenantId,
      customerId: vehicle.customerId,
      vehicleId: vehicle.id,
      serviceIds: [...serviceIds].sort(),
    };
    void run(async () => {
      const key = JSON.stringify(values);
      if (reception.current?.key !== key)
        reception.current = { key, requestId: crypto.randomUUID() };
      const input = walkInInput.safeParse({ ...values, requestId: reception.current.requestId });
      if (!input.success) {
        setError("Confira o veículo e os serviços.");
        return;
      }
      const result = await receiveWalkIn({ data: input.data });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      reception.current = null;
      setNotice("Veículo recebido. Adicionado à operação.");
      setFormOpen(false);
      setVehicle(null);
      setPlate("");
      setServiceIds([]);
      setRevision((value) => value + 1);
    });
  }

  function saveMode() {
    if (!modeDraft || !canConfigure) return;
    void run(async () => {
      const result = await changeAttendanceMode({ data: { tenantId, mode: modeDraft } });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setModeDraft(null);
      setFormOpen(false);
      setNotice("Modelo de atendimento atualizado.");
      setRevision((value) => value + 1);
    });
  }

  function advance(item: AppointmentItem, next: OperationState, reason: string) {
    void run(async () => {
      const values = {
        tenantId,
        appointmentId: item.id,
        expected: item.operation_status,
        next,
        reason,
      };
      const key = JSON.stringify(values);
      if (eventRequest.current?.key !== key)
        eventRequest.current = { key, requestId: crypto.randomUUID() };
      const result = await advanceAppointment({
        data: { ...values, requestId: eventRequest.current.requestId },
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      eventRequest.current = null;
      setNotice("Atendimento atualizado.");
      clearSlots();
      setRevision((value) => value + 1);
    });
  }

  return (
    <section className="space-y-4" aria-label="Agenda do estabelecimento">
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={view === "day" ? "default" : "outline"}
          disabled={busy}
          aria-pressed={view === "day"}
          onClick={() => {
            setView("day");
            setFormOpen(false);
            setError("");
          }}
        >
          Agenda
        </Button>
        <Button
          type="button"
          variant={view === "queue" ? "default" : "outline"}
          disabled={busy}
          aria-pressed={view === "queue"}
          onClick={() => {
            setView("queue");
            setError("");
            setFormOpen(false);
          }}
        >
          Em operação
        </Button>
      </div>
      <div className="flex items-center gap-3">
        <CalendarDays size={22} strokeWidth={1.5} aria-hidden="true" />
        <input
          type="date"
          aria-label="Dia da agenda"
          className={field}
          value={day || agenda?.day || ""}
          disabled={busy || loading || view === "queue"}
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
      {error && !formOpen && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {view === "queue" && !loading && queueError && (
        <FeedbackState kind="error" title="Fila indisponível" description={queueError} />
      )}
      {formOpen && agenda && !loading && (view === "queue" ? canReceive : canBook) && (
        <div className="space-y-4 rounded-2xl border bg-card p-4">
          <h2 className="text-lg font-medium">
            {view === "queue" ? "Receber veículo" : "Novo agendamento"}
          </h2>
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
                setServiceIds([]);
                setExistingCustomer(null);
                setCustomerQuery("");
                setCustomerMatches([]);
                setSearchedCustomers(false);
                setMissing(false);
                clearSlots();
              }}
            />
            <Button type="submit" variant="outline" disabled={busy}>
              <Search size={18} /> Buscar
            </Button>
          </form>
          {missing && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Veículo não cadastrado. Vincule a um cliente existente ou cadastre um novo.
              </p>
              <form className="flex gap-2" onSubmit={searchExisting}>
                <input
                  className={field}
                  aria-label="Buscar cliente existente"
                  placeholder="Nome, telefone ou placa"
                  value={customerQuery}
                  maxLength={120}
                  disabled={busy}
                  onChange={(event) => {
                    setCustomerQuery(event.target.value);
                    setExistingCustomer(null);
                    setSearchedCustomers(false);
                    setCustomerMatches([]);
                  }}
                />
                <Button variant="outline" type="submit" disabled={busy || !customerQuery.trim()}>
                  <Search size={18} /> Buscar cliente
                </Button>
              </form>
              {searchedCustomers && !customerMatches.length && (
                <p className="text-sm text-muted-foreground">Nenhum cliente localizado.</p>
              )}
              {customerMatches.map((customer) => (
                <Button
                  key={customer.id}
                  type="button"
                  variant={existingCustomer?.id === customer.id ? "default" : "outline"}
                  className="h-auto min-h-12 w-full justify-start whitespace-normal text-left"
                  aria-pressed={existingCustomer?.id === customer.id}
                  disabled={busy}
                  onClick={() => setExistingCustomer(customer)}
                >
                  {customer.name} · {customer.vehicle_count} veículos ·{" "}
                  {customer.phone ?? "Sem telefone"}
                </Button>
              ))}
              {existingCustomer && (
                <Button variant="ghost" disabled={busy} onClick={() => setExistingCustomer(null)}>
                  Cadastrar outro cliente
                </Button>
              )}
              <form onSubmit={register} className="space-y-3">
                {existingCustomer ? (
                  <p className="text-sm font-medium">Vincular a {existingCustomer.name}</p>
                ) : (
                  <>
                    <label className="block space-y-1 text-sm">
                      Novo cliente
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
                  </>
                )}
                <label className="block space-y-1 text-sm">
                  Modelo do veículo
                  <input className={field} name="model" maxLength={100} required disabled={busy} />
                </label>
                <Button type="submit" className="w-full" disabled={busy}>
                  {existingCustomer ? "Vincular veículo" : "Cadastrar"}
                </Button>
              </form>
            </div>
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
              <div className="space-y-3">
                <p className="text-sm font-medium">Selecione os serviços</p>
                {eligibleServices.map((service) => (
                  <label
                    key={service.id}
                    className="flex items-center gap-3 rounded-xl border p-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={serviceIds.includes(service.id)}
                      disabled={busy}
                      onChange={(event) => {
                        setServiceIds((current) =>
                          event.target.checked
                            ? [...current, service.id]
                            : current.filter((id) => id !== service.id),
                        );
                        clearSlots();
                      }}
                    />
                    <span className="flex-1">
                      {service.name}
                      <span className="block text-xs text-muted-foreground">
                        {service.duration_minutes} min
                      </span>
                    </span>
                    <span>{moneyLabel(service.price_cents)}</span>
                  </label>
                ))}
                <div className="rounded-xl bg-muted p-3 text-sm">
                  <p className="font-medium">
                    Total:{" "}
                    {moneyLabel(
                      eligibleServices
                        .filter((service) => serviceIds.includes(service.id))
                        .reduce((sum, service) => sum + service.price_cents, 0),
                    )}
                  </p>
                  <p className="text-muted-foreground">
                    Duração estimada:{" "}
                    {eligibleServices
                      .filter((service) => serviceIds.includes(service.id))
                      .reduce((sum, service) => sum + service.duration_minutes, 0)}{" "}
                    min
                  </p>
                </div>
              </div>
              {view === "queue" ? (
                <Button
                  type="button"
                  className="w-full"
                  disabled={busy || !serviceIds.length}
                  onClick={receive}
                >
                  Adicionar à operação
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={busy || !serviceIds.length}
                    onClick={availability}
                  >
                    Consultar horários
                  </Button>
                  {slots && (
                    <div className="space-y-2">
                      <p className="text-sm">Horários disponíveis</p>
                      {slots.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                          Nenhum horário disponível para estes serviços.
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
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}

      {view === "queue" && !loading && queue && agenda && (
        <>
          {canConfigure && mode && (
            <div className="space-y-2 rounded-xl border p-3">
              <label className="block text-sm">
                Modelo de atendimento
                <select
                  className={field}
                  value={modeDraft ?? mode}
                  disabled={busy}
                  onChange={(event) => {
                    const parsed = attendanceMode.safeParse(event.target.value);
                    if (parsed.success) setModeDraft(parsed.data);
                  }}
                >
                  <option value="queue">Ordem de chegada</option>
                  <option value="booking">Somente agendamento</option>
                  <option value="hybrid">Híbrido</option>
                </select>
              </label>
              {modeDraft && modeDraft !== mode && (
                <Button type="button" className="w-full" disabled={busy} onClick={saveMode}>
                  Salvar modelo
                </Button>
              )}
            </div>
          )}
          {canConfigure && mode && (
            <details className="rounded-xl border p-3">
              <summary className="cursor-pointer text-sm font-medium">Modelos por serviço</summary>
              <div className="mt-3 space-y-3">
                {agenda.services.map((service) => (
                  <div key={service.id} className="space-y-2">
                    <label className="block text-sm">
                      {service.name}
                      <select
                        className={field}
                        value={
                          serviceModeDrafts[service.id] ?? service.attendance_mode ?? "inherit"
                        }
                        disabled={busy}
                        onChange={(event) => {
                          const parsed = serviceAttendanceMode.safeParse(event.target.value);
                          if (parsed.success)
                            setServiceModeDrafts((current) => ({
                              ...current,
                              [service.id]: parsed.data,
                            }));
                        }}
                      >
                        <option value="inherit">Mesmo do estabelecimento</option>
                        {mode !== "booking" && <option value="queue">Ordem de chegada</option>}
                        {mode !== "queue" && <option value="booking">Somente agendamento</option>}
                        <option value="hybrid">Ambos, conforme estabelecimento</option>
                      </select>
                    </label>
                    {serviceModeDrafts[service.id] &&
                      serviceModeDrafts[service.id] !== service.attendance_mode && (
                        <Button
                          variant="outline"
                          className="w-full"
                          disabled={busy}
                          onClick={() => saveServiceMode(service.id)}
                        >
                          Salvar serviço
                        </Button>
                      )}
                  </div>
                ))}
              </div>
            </details>
          )}
          {canReceive ? (
            <Button
              className="w-full"
              disabled={busy || !eligibleServices.length}
              onClick={() => {
                setFormOpen((value) => !value);
                setError("");
              }}
            >
              <Plus size={18} /> {formOpen ? "Fechar recebimento" : "Receber veículo"}
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              Recebimento por agendamento. Confira o modelo de atendimento.
            </p>
          )}

          <div className="rounded-2xl bg-brand-midnight p-4 text-white">
            <p className="text-sm text-brand-ice">Vagas de serviço ocupadas</p>
            <p className="mt-1 text-3xl font-light">
              {queue.occupied}/{queue.capacity ?? "—"}
            </p>
            <p className="mt-2 text-xs text-brand-mint">
              Recebidos, em serviço e aguardando retirada, inclusive de outros dias.
            </p>
          </div>
          {queue.truncated && (
            <p className="text-sm text-muted-foreground">
              Exibindo os primeiros 200 atendimentos ativos.
            </p>
          )}
          {queue.items.length === 0 && (
            <FeedbackState
              kind="empty"
              title="Nenhum veículo em operação"
              description="Receba um veículo ou confirme a chegada de um agendamento."
            />
          )}
          {queue.items.map((item) => (
            <OperationCard
              key={item.id + item.operation_status}
              item={item}
              timezone={agenda.timezone}
              busy={busy}
              onAdvance={advance}
            >
              {onTrackingShare && (
                <TrackingSharePanel
                  tenantId={tenantId}
                  item={item}
                  share={trackingShares?.[item.id] ?? null}
                  setShare={(value) => onTrackingShare(item.id, value)}
                />
              )}
              {onCheckout &&
                (item.operation_status === "ready" || item.operation_status === "delivered") && (
                  <Button variant="outline" className="w-full" onClick={() => onCheckout(item.id)}>
                    Abrir comanda
                  </Button>
                )}
            </OperationCard>
          ))}
        </>
      )}
      {view === "day" && agenda && !loading && (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {agenda.appointments.length} agendamentos · capacidade {agenda.capacity ?? "—"}
            </p>
            <Button
              type="button"
              disabled={
                busy ||
                !canBook ||
                agenda.day < agenda.today ||
                !agenda.services.length ||
                !agenda.capacity
              }
              onClick={() => {
                setFormOpen((value) => !value);
                setError("");
              }}
            >
              <Plus size={18} /> {formOpen ? "Fechar" : "Agendar"}
            </Button>
          </div>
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
            <OperationCard
              key={item.id + item.operation_status}
              item={item}
              timezone={agenda.timezone}
              busy={busy}
              onAdvance={advance}
            >
              {onTrackingShare && (
                <TrackingSharePanel
                  tenantId={tenantId}
                  item={item}
                  share={trackingShares?.[item.id] ?? null}
                  setShare={(value) => onTrackingShare(item.id, value)}
                />
              )}
              {onCheckout &&
                (item.operation_status === "ready" || item.operation_status === "delivered") && (
                  <Button variant="outline" className="w-full" onClick={() => onCheckout(item.id)}>
                    Abrir comanda
                  </Button>
                )}
            </OperationCard>
          ))}
        </>
      )}
    </section>
  );
}
