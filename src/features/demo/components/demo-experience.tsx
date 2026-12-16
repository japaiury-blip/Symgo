import { useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  CarFront,
  ChartNoAxesCombined,
  Globe,
  Plus,
  RotateCcw,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/shared/app-shell";
import { MerchantPageHeader } from "@/components/shared/merchant-page-header";
import { MerchantHome, type HomeOpportunity } from "@/features/home/components/merchant-home";
import { summarizeOperation } from "@/features/home/domain/operation-summary";
import { Button } from "@/components/ui/button";
import { MetricTile } from "@/components/shared/metric-tile";
import { FloatingBottomNav, type MerchantSection } from "@/components/shared/floating-bottom-nav";
import { AuthScreen, type AuthMode } from "@/features/auth/components/auth-screen";
import { BusinessSetup } from "@/features/onboarding/components/business-setup";
import { OperationSetup } from "@/features/onboarding/components/operation-setup";
import { ConnectSetup } from "@/features/connect/components/connect-setup";
import { CustomerProfileView } from "@/features/customers/components/customer-profile-view";
import type { CustomerProfile } from "@/features/customers/domain/customer-input";
import { TrackingView } from "@/features/tracking/components/tracking-view";
import { trackingMessage } from "@/features/tracking/domain/tracking-input";
import { DemoSalePanel } from "./demo-sale-panel";
import { OperationCard } from "@/features/agenda/components/operation-card";
import {
  moneyLabel,
  nextOperation,
  canCancelOperation,
  type AttendanceMode,
  type ServiceAttendanceMode,
  type AppointmentItem,
  type OperationState,
} from "@/features/agenda/domain/agenda-input";
import { demoAppointments, demoServices, demoTenantId } from "../domain/demo-data";

type Screen =
  | MerchantSection
  | "login"
  | "business"
  | "hours"
  | "services"
  | "setup-connect"
  | "connect"
  | "customers"
  | "radar"
  | "register-menu"
  | "finance"
  | "sale"
  | "receive"
  | "operation-mode";

const opportunities: HomeOpportunity[] = [
  {
    kind: "return",
    title: "8 clientes no período de retorno",
    description: "Convide para a próxima lavagem",
  },
  {
    kind: "birthday",
    title: "Aniversário de Carlos Lima",
    description: "Crie uma oportunidade especial",
  },
  { kind: "idle", title: "Preencha os horários ociosos", description: "Quarta-feira à tarde" },
];

const pageTitles: Record<string, string> = {
  agenda: "Minha agenda",
  register: "Novo agendamento",
  "register-menu": "Registrar",
  operation: "Operação",
  finance: "Financeiro",
  sale: "Comanda",
  receive: "Receber veículo",
  "operation-mode": "Modelo de atendimento",
  more: "Meu negócio",
  customers: "Clientes",
  radar: "Ativar hoje",
};

export function DemoExperience() {
  const [screen, setScreen] = useState<Screen>("login");
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("Prime Estética");
  const [slug, setSlug] = useState("prime-estetica");
  const [bio, setBio] = useState("Cuidado automotivo em cada detalhe.");
  const [theme, setTheme] = useState("midnight");
  const [showServices, setShowServices] = useState(true);
  const [showHours, setShowHours] = useState(true);
  const [items, setItems] = useState(() => demoAppointments.map((item) => ({ ...item })));
  const [notice, setNotice] = useState("");
  const [saleOrder, setSaleOrder] = useState<AppointmentItem | null>(null);
  const [trackingItemId, setTrackingItemId] = useState<string | null>(null);
  const [period, setPeriod] = useState("7");
  const [selectedServices, setSelectedServices] = useState<string[]>(["premium"]);
  const [selectedSlot, setSelectedSlot] = useState("14:00");
  const [customerSearch, setCustomerSearch] = useState("");
  const [capacity, setCapacity] = useState(3);
  const [services, setServices] =
    useState<
      ((typeof demoServices)[number] & { attendance_mode?: ServiceAttendanceMode | undefined })[]
    >(demoServices);
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<AttendanceMode>("hybrid");
  const [receiveServices, setReceiveServices] = useState<string[]>([]);
  const [identified, setIdentified] = useState(false);
  const occupied = items.filter(
    (item) => item.operation_status === "in_service" || item.operation_status === "finishing",
  ).length;
  const activeItems = items.filter((item) =>
    ["received", "in_service", "finishing", "ready"].includes(item.operation_status),
  );
  const reservations = items.filter((item) => item.source !== "walk_in");
  const walkIns = items.filter(
    (item) => item.source === "walk_in" && item.operation_status !== "cancelled",
  );
  const home = summarizeOperation(reservations, activeItems, "America/Bahia", walkIns.length);
  const colors: Record<string, string> = {
    midnight: "#07131F",
    ocean: "#164B70",
    forest: "#174B3B",
    graphite: "#30343B",
  };

  function demoProfile(customer: string): CustomerProfile {
    const history = items.filter((item) => item.customer === customer);
    return {
      id: customer,
      name: customer,
      phone: null,
      created_at: "2026-12-16T00:00:00Z",
      timezone: "America/Bahia",
      vehicles: [
        ...new Map(
          history.map((item) => [
            item.plate,
            { id: item.plate, model: item.vehicle, plate: item.plate },
          ]),
        ).values(),
      ],
      vehicles_truncated: false,
      history: history.map((item) => ({
        id: item.id,
        at: item.start,
        vehicle_id: item.plate,
        vehicle: item.vehicle,
        plate: item.plate,
        state: item.operation_status,
        source: item.source ?? "booking",
        services: item.service,
        price_cents: item.price_cents,
      })),
      history_truncated: false,
    };
  }

  function go(next: Screen) {
    setNotice("");
    setScreen(next);
    setTrackingItemId(null);
    if (next === "sale") setSaleOrder(null);
    if (next !== "customers") setSelectedCustomer(null);
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }

  function reset() {
    setItems(demoAppointments.map((item) => ({ ...item })));
    setName("Prime Estética");
    setSlug("prime-estetica");
    setBio("Cuidado automotivo em cada detalhe.");
    setTheme("midnight");
    setShowServices(true);
    setShowHours(true);
    setCapacity(3);
    setServices(demoServices);
    setSelectedServices(["premium"]);
    setSelectedSlot("14:00");
    setCustomerSearch("");
    setSelectedCustomer(null);
    setPeriod("7");
    setMode("login");
    setAttendance("hybrid");
    setReceiveServices([]);
    setIdentified(false);
    go("login");
  }

  function advance(item: AppointmentItem, next: OperationState, reason: string) {
    if (
      next === "cancelled"
        ? !canCancelOperation(item.operation_status) || reason.trim().length < 3
        : nextOperation(item.operation_status) !== next
    )
      return;
    if (next === "in_service" && occupied >= capacity) {
      setNotice("Capacidade de serviço ocupada. Finalize outro atendimento.");
      return;
    }
    setItems((current) =>
      current.map((row) =>
        row.id === item.id
          ? {
              ...row,
              operation_status: next,
              status: next === "cancelled" ? "cancelled" : row.status,
            }
          : row,
      ),
    );
    setNotice("Atendimento atualizado.");
  }

  function register() {
    if (attendance === "queue") {
      setNotice("Agendamento desativado neste modelo.");
      return;
    }
    const chosen = services.filter(
      (row) => selectedServices.includes(row.id) && row.attendance_mode !== "queue",
    );
    if (!chosen.length || chosen.length !== selectedServices.length) {
      setNotice("Selecione um serviço.");
      return;
    }
    const start = new Date("2026-12-16T" + selectedSlot + ":00-03:00");
    const duration = chosen.reduce((sum, service) => sum + service.duration_minutes, 0);
    const end = new Date(start.getTime() + duration * 60000);
    const existing = reservations.filter(
      (item) =>
        item.status !== "cancelled" && new Date(item.start) < end && new Date(item.end) > start,
    );
    if (existing.length >= capacity) {
      setNotice("Horário ocupado.");
      return;
    }
    setItems((current) => [
      ...current,
      {
        id: "demo-" + String(current.length + 1),
        start: start.toISOString(),
        end: end.toISOString(),
        customer: "Cliente exemplo " + String(current.length + 1),
        vehicle: "Veículo exemplo",
        plate: "DEM1A" + String(current.length + 1).padStart(2, "0"),
        service: chosen.map((service) => service.name).join(" + "),
        price_cents: chosen.reduce((sum, service) => sum + service.price_cents, 0),
        estimated_minutes: duration,
        status: "scheduled",
        operation_status: "scheduled",
      },
    ]);
    go("agenda");
    setNotice("Reserva adicionada.");
  }

  function receiveDemo() {
    if (attendance === "booking" || !identified || !receiveServices.length) return;
    if (
      items.some(
        (item) =>
          item.plate === "DEM9A99" &&
          ["received", "in_service", "finishing", "ready", "scheduled"].includes(
            item.operation_status,
          ),
      )
    ) {
      setNotice("Este veículo já está em atendimento.");
      return;
    }
    const chosen = services.filter(
      (service) => receiveServices.includes(service.id) && service.attendance_mode !== "booking",
    );
    if (!chosen.length) return;
    const duration = chosen.reduce((sum, service) => sum + service.duration_minutes, 0);
    const receivedAt = "2026-12-16T13:00:00Z";
    setItems((current) => [
      ...current,
      {
        id: "demo-walk-in-" + String(current.length + 1),
        start: receivedAt,
        end: new Date(new Date(receivedAt).getTime() + duration * 60000).toISOString(),
        received_at: receivedAt,
        estimated_minutes: duration,
        source: "walk_in",
        appointment_id: null,
        customer: "Cliente exemplo",
        vehicle: "Chevrolet Onix",
        plate: "DEM9A99",
        service: chosen.map((service) => service.name).join(" + "),
        price_cents: chosen.reduce((sum, service) => sum + service.price_cents, 0),
        status: "scheduled",
        operation_status: "received",
      },
    ]);
    setIdentified(false);
    setReceiveServices([]);
    go("operation");
    setNotice("Veículo recebido.");
  }

  if (screen === "login")
    return (
      <>
        <AuthScreen
          demonstration
          mode={mode}
          onModeChange={(value) => {
            setMode(value);
            setNotice("");
          }}
          onSubmit={() => {
            if (mode === "reset") {
              setNotice("Simulação: nenhum e-mail foi enviado.");
              setMode("login");
            } else go(mode === "signup" ? "business" : "home");
          }}
          onGoogle={() => go(mode === "signup" ? "business" : "home")}
          notice={notice || "Demonstração · não informe dados pessoais."}
        />
      </>
    );
  if (screen === "business")
    return (
      <>
        <BusinessSetup
          busy={false}
          error=""
          onSignOut={() => go("login")}
          onSubmit={(data) => {
            setName(data.name);
            setSlug(data.slug);
            go("hours");
          }}
        />
      </>
    );
  if (screen === "hours" || screen === "services")
    return (
      <>
        <OperationSetup
          key={screen}
          tenantId={demoTenantId}
          step={screen}
          attendanceMode={attendance}
          busy={false}
          error=""
          onSignOut={() => go("login")}
          onSubmit={(data) => {
            if (data.step === "hours") {
              setCapacity(data.payload.capacity);
              setAttendance(data.payload.attendance_mode ?? "hybrid");
              go("services");
            } else {
              const next = data.payload.services.map((service, index) => ({
                ...service,
                id: "demo-service-" + index,
              }));
              setServices(next);
              setSelectedServices(next[0] ? [next[0].id] : []);
              go("setup-connect");
            }
          }}
        />
      </>
    );
  if (screen === "setup-connect")
    return (
      <>
        <ConnectSetup
          tenantId={demoTenantId}
          name={name}
          slug={slug}
          busy={false}
          error=""
          onSignOut={() => go("login")}
          onSubmit={(data) => {
            setBio(data.bio);
            setTheme(data.theme);
            setShowServices(data.showServices);
            setShowHours(data.showHours);
            go("home");
          }}
        />
      </>
    );

  if (screen === "connect")
    return (
      <>
        <AppShell>
          <Button variant="ghost" onClick={() => go("more")}>
            <ArrowLeft size={18} /> Voltar ao painel
          </Button>
          <div className="mt-3 overflow-hidden rounded-3xl border bg-card">
            <header
              className="space-y-4 px-6 py-10 text-center text-white"
              style={{ background: colors[theme] ?? colors["midnight"] }}
            >
              <div className="mx-auto grid size-20 place-items-center rounded-full border border-white/30">
                <CarFront size={36} strokeWidth={1.4} />
              </div>
              <h1 className="text-3xl font-light">{name}</h1>
              <p className="text-sm">{bio}</p>
              <p className="text-xs opacity-70">{slug}.symgo.com</p>
            </header>
            <section className="space-y-3 p-4">
              <Button className="h-14 w-full" onClick={() => go("register")}>
                <CalendarDays size={20} /> Agendar
              </Button>
              {showServices && (
                <div className="space-y-2 rounded-2xl border p-4">
                  <h2 className="font-medium">Serviços</h2>
                  {services.map((service) => (
                    <div key={service.id} className="flex justify-between gap-2 text-sm">
                      <span>{service.name}</span>
                      <span>{moneyLabel(service.price_cents)}</span>
                    </div>
                  ))}
                </div>
              )}
              {showHours && (
                <div className="rounded-2xl border p-4">
                  <h2 className="font-medium">Horários de funcionamento</h2>
                  <p className="text-sm text-muted-foreground">Segunda a sábado, 08h às 18h.</p>
                </div>
              )}
              <p className="text-center text-xs text-muted-foreground">
                powered by symgo. · página não publicada
              </p>
            </section>
          </div>
        </AppShell>
      </>
    );

  const nav = (
    screen === "customers" ||
    screen === "radar" ||
    screen === "finance" ||
    screen === "operation-mode"
      ? "more"
      : screen === "register" ||
          screen === "register-menu" ||
          screen === "receive" ||
          screen === "sale"
        ? "home"
        : screen
  ) as Exclude<MerchantSection, "register">;
  return (
    <>
      <AppShell
        navigation={
          <FloatingBottomNav
            active={nav}
            onNavigate={(next) => go(next === "register" ? "register-menu" : next)}
          />
        }
        className="max-w-md"
      >
        <div className="mb-6">
          {screen === "home" ? (
            <MerchantPageHeader
              greeting="Bom dia,"
              name="Marcos Silva"
              onNotifications={() => setNotice("Nenhuma notificação.")}
            />
          ) : (
            <MerchantPageHeader
              title={pageTitles[screen] ?? "Meu negócio"}
              onBack={() => go("home")}
            />
          )}
        </div>
        {notice && (
          <p role="status" className="mb-4 rounded-xl bg-muted p-3 text-sm">
            {notice}
          </p>
        )}
        {screen === "home" && (
          <MerchantHome
            summary={home.summary}
            activities={home.activities}
            onActivity={(item) => go(item.ready ? "operation" : "agenda")}
            opportunities={opportunities}
            onNavigate={(target) => go(target === "register" ? "sale" : target)}
            onOpportunity={(item) => {
              go("radar");
              setNotice(item.title);
            }}
          />
        )}
        {screen === "register-menu" && (
          <section className="space-y-3">
            <h2 className="text-xl font-medium">O que deseja registrar?</h2>
            <Button
              variant="outline"
              className="h-14 w-full justify-start"
              disabled={attendance === "booking"}
              onClick={() => go("receive")}
            >
              <CarFront size={20} /> Receber veículo
            </Button>
            <Button
              variant="outline"
              className="h-14 w-full justify-start"
              disabled={attendance === "queue"}
              onClick={() => go("register")}
            >
              <CalendarDays size={20} /> Agendar
            </Button>
            <Button
              variant="outline"
              className="h-14 w-full justify-start"
              onClick={() => go("sale")}
            >
              <Wallet size={20} /> Registrar venda
            </Button>
          </section>
        )}
        {screen === "sale" && <DemoSalePanel services={services} order={saleOrder} />}
        {screen === "receive" && (
          <section className="space-y-4">
            <div className="space-y-3 rounded-2xl border bg-card p-4">
              <label className="block space-y-2 text-sm">
                Placa do veículo
                <input
                  className="h-12 w-full rounded-xl border bg-background px-3"
                  value="DEM9A99"
                  readOnly
                />
              </label>
              {!identified ? (
                <Button className="w-full" onClick={() => setIdentified(true)}>
                  Buscar veículo
                </Button>
              ) : (
                <>
                  <div className="rounded-xl bg-muted p-3">
                    <p className="font-medium">Chevrolet Onix</p>
                    <p className="text-sm text-muted-foreground">Cliente exemplo · DEM9A99</p>
                  </div>
                  <p className="text-sm font-medium">Serviços</p>
                  {services
                    .filter((service) => service.attendance_mode !== "booking")
                    .map((service) => (
                      <label
                        key={service.id}
                        className="flex items-center gap-3 rounded-xl border p-3 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={receiveServices.includes(service.id)}
                          onChange={(event) =>
                            setReceiveServices((current) =>
                              event.target.checked
                                ? [...current, service.id]
                                : current.filter((id) => id !== service.id),
                            )
                          }
                        />
                        <span className="flex-1">{service.name}</span>
                        <span>{moneyLabel(service.price_cents)}</span>
                      </label>
                    ))}
                  <p className="font-medium">
                    Total:{" "}
                    {moneyLabel(
                      services
                        .filter((service) => receiveServices.includes(service.id))
                        .reduce((sum, service) => sum + service.price_cents, 0),
                    )}
                  </p>
                  <Button
                    className="w-full"
                    disabled={!receiveServices.length}
                    onClick={receiveDemo}
                  >
                    Adicionar à operação
                  </Button>
                </>
              )}
            </div>
          </section>
        )}
        {screen === "operation-mode" && (
          <section className="space-y-3">
            {(
              [
                { id: "queue", label: "Ordem de chegada" },
                { id: "booking", label: "Somente agendamento" },
                { id: "hybrid", label: "Híbrido" },
              ] as const
            ).map((option) => (
              <Button
                key={option.id}
                variant={attendance === option.id ? "default" : "outline"}
                className="w-full"
                aria-pressed={attendance === option.id}
                onClick={() => setAttendance(option.id)}
              >
                {option.label}
              </Button>
            ))}
            <Button variant="outline" className="w-full" onClick={() => go("more")}>
              Voltar
            </Button>
          </section>
        )}
        {screen === "radar" && (
          <section className="space-y-3">
            {opportunities.map((item) => (
              <button
                key={item.kind}
                type="button"
                className="w-full rounded-2xl bg-brand-canvas p-4 text-left"
                onClick={() => go(item.kind === "idle" ? "agenda" : "customers")}
              >
                <p className="font-medium">{item.title}</p>
                <p className="text-sm text-muted-foreground">{item.description}</p>
              </button>
            ))}
          </section>
        )}
        {(screen === "agenda" || screen === "operation") && (
          <section className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={screen === "operation" ? "outline" : "default"}
                onClick={() => {
                  go("agenda");
                }}
              >
                Agenda
              </Button>
              <Button
                variant={screen === "operation" ? "default" : "outline"}
                onClick={() => {
                  go("operation");
                }}
              >
                Em operação
              </Button>
            </div>
            <div className="rounded-2xl bg-brand-midnight p-5 text-white">
              <p className="text-sm text-brand-ice">Capacidade de serviço</p>
              <p className="mt-2 text-3xl font-light">
                {occupied}/{capacity}
              </p>
              <p className="text-xs text-brand-mint">{activeItems.length} veículos na operação</p>
            </div>
            <Button
              className="w-full"
              variant="outline"
              disabled={screen === "operation" ? attendance === "booking" : attendance === "queue"}
              onClick={() => go(screen === "operation" ? "receive" : "register")}
            >
              <Plus size={18} /> {screen === "operation" ? "Receber veículo" : "Agendar"}
            </Button>
            {(screen === "operation" ? activeItems : reservations).map((item) => (
              <OperationCard
                key={item.id + item.operation_status}
                item={item}
                timezone="America/Bahia"
                busy={false}
                onAdvance={advance}
              >
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setTrackingItemId(trackingItemId === item.id ? null : item.id)}
                >
                  {trackingItemId === item.id
                    ? "Fechar acompanhamento"
                    : "Visualizar acompanhamento"}
                </Button>
                {trackingItemId === item.id && (
                  <div className="space-y-4 rounded-2xl border p-3">
                    <p className="text-xs text-muted-foreground">
                      Prévia do cliente, sem link real ou envio de mensagem.
                    </p>
                    <TrackingView
                      data={{
                        business: name,
                        vehicle: item.vehicle,
                        plate_masked: item.plate.slice(0, 3) + "••" + item.plate.slice(-2),
                        state: item.operation_status,
                        updated_at: item.start,
                        timezone: "America/Bahia",
                        scheduled_at: item.source === "walk_in" ? null : item.start,
                        items: [{ name: item.service, price_cents: item.price_cents, quantity: 1 }],
                      }}
                    />
                    <details className="rounded-xl bg-muted p-3">
                      <summary className="cursor-pointer text-sm font-medium">
                        Mensagem WhatsApp
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap text-sm">
                        {trackingMessage(item.operation_status, item.vehicle, "[link individual]")}
                      </p>
                    </details>
                  </div>
                )}
                {(item.operation_status === "ready" || item.operation_status === "delivered") && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      go("sale");
                      setSaleOrder(item);
                    }}
                  >
                    Abrir comanda
                  </Button>
                )}
              </OperationCard>
            ))}
            {screen === "operation" && activeItems.length === 0 && (
              <p className="rounded-2xl border p-4 text-sm">Nenhum veículo em operação.</p>
            )}
          </section>
        )}
        {screen === "register" && (
          <section className="space-y-4">
            <p className="text-sm text-muted-foreground">Selecione os serviços e o horário.</p>
            <div className="space-y-3 rounded-2xl border bg-card p-4">
              <p className="font-medium">Cliente e veículo</p>
              <p className="text-sm text-muted-foreground">Novo cliente · veículo</p>
              <p className="text-sm font-medium">Selecione os serviços</p>
              {services
                .filter((item) => item.attendance_mode !== "queue")
                .map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl border p-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selectedServices.includes(item.id)}
                      onChange={(event) =>
                        setSelectedServices((current) =>
                          event.target.checked
                            ? [...current, item.id]
                            : current.filter((id) => id !== item.id),
                        )
                      }
                    />
                    <span className="flex-1">
                      {item.name}
                      <span className="block text-xs text-muted-foreground">
                        {item.duration_minutes} min
                      </span>
                    </span>
                    <span>{moneyLabel(item.price_cents)}</span>
                  </label>
                ))}
              <div className="rounded-xl bg-muted p-3 text-sm">
                <p className="font-medium">
                  Total:{" "}
                  {moneyLabel(
                    services
                      .filter((item) => selectedServices.includes(item.id))
                      .reduce((sum, item) => sum + item.price_cents, 0),
                  )}
                </p>
                <p className="text-muted-foreground">
                  Duração estimada:{" "}
                  {services
                    .filter((item) => selectedServices.includes(item.id))
                    .reduce((sum, item) => sum + item.duration_minutes, 0)}{" "}
                  min
                </p>
              </div>
              <p className="text-sm">Horário</p>
              <div className="grid grid-cols-3 gap-2">
                {["14:00", "14:30", "15:00", "15:30", "16:00", "16:30"].map((slot) => (
                  <Button
                    key={slot}
                    variant={selectedSlot === slot ? "default" : "outline"}
                    onClick={() => setSelectedSlot(slot)}
                  >
                    {slot}
                  </Button>
                ))}
              </div>
              <Button
                className="h-12 w-full"
                disabled={!selectedServices.length}
                onClick={register}
              >
                Confirmar agendamento
              </Button>
            </div>
          </section>
        )}
        {screen === "customers" && (
          <section className="space-y-4">
            {selectedCustomer ? (
              <>
                <Button variant="ghost" onClick={() => setSelectedCustomer(null)}>
                  Voltar aos clientes
                </Button>
                <CustomerProfileView
                  key={selectedCustomer}
                  profile={demoProfile(selectedCustomer)}
                />
              </>
            ) : (
              <>
                <input
                  aria-label="Buscar cliente ou placa"
                  placeholder="Buscar nome ou placa"
                  className="h-12 w-full rounded-xl border bg-card px-3"
                  value={customerSearch}
                  onChange={(event) => setCustomerSearch(event.target.value)}
                />
                {[
                  ...new Set(
                    items
                      .filter((item) =>
                        (item.customer + item.plate + item.vehicle)
                          .toLowerCase()
                          .includes(customerSearch.toLowerCase()),
                      )
                      .map((item) => item.customer),
                  ),
                ].map((customer) => (
                  <button
                    key={customer}
                    type="button"
                    className="flex w-full items-center gap-3 rounded-2xl bg-brand-canvas p-4 text-left"
                    onClick={() => setSelectedCustomer(customer)}
                  >
                    <span className="grid size-11 place-items-center rounded-xl bg-muted">
                      <Users size={22} />
                    </span>
                    <span className="flex-1">
                      <span className="block font-medium">{customer}</span>
                      <span className="block text-sm text-muted-foreground">
                        {demoProfile(customer).vehicles.length} veículos
                      </span>
                    </span>
                  </button>
                ))}
              </>
            )}
          </section>
        )}
        {screen === "finance" && (
          <section className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {["7", "30", "90"].map((p) => (
                <Button
                  key={p}
                  variant={period === p ? "default" : "outline"}
                  onClick={() => setPeriod(p)}
                >
                  {p} dias
                </Button>
              ))}
            </div>
            <div className="rounded-3xl bg-brand-midnight p-5 text-white">
              <ChartNoAxesCombined size={24} className="text-brand-mint" />
              <p className="mt-3 text-sm text-brand-ice">Faturamento total</p>
              <p className="text-3xl font-light">
                {period === "7" ? "R$ 2.160" : period === "30" ? "R$ 8.450" : "R$ 24.800"}
              </p>
              <div className="mt-5 flex h-24 items-end gap-2" aria-label="Gráfico demonstrativo">
                {(period === "7"
                  ? [40, 65, 45, 80, 55, 95, 75]
                  : period === "30"
                    ? [30, 55, 48, 70, 62, 85, 98]
                    : [20, 43, 35, 67, 72, 80, 95]
                ).map((v, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t-md bg-brand-mint"
                    style={{ height: v + "%" }}
                  />
                ))}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <MetricTile label="Ticket médio" value="R$ 82,50" />
              <MetricTile label="Recorrência" value="42%" />
            </dl>
          </section>
        )}
        {screen === "more" && (
          <section className="space-y-3">
            {(
              [
                { label: "Clientes e veículos", Icon: Users, target: "customers" },
                { label: "Financeiro", Icon: Wallet, target: "finance" },
                { label: "Modelo de atendimento", Icon: CarFront, target: "operation-mode" },
                { label: "Meu Symgo Connect", Icon: Globe, target: "connect" },
                { label: "Configurar estabelecimento", Icon: CarFront, target: "business" },
                { label: "Horários e capacidade", Icon: CalendarDays, target: "hours" },
                { label: "Serviços", Icon: Wallet, target: "services" },
                { label: "Configurar Connect", Icon: Globe, target: "setup-connect" },
                { label: "Tela de login", Icon: ArrowLeft, target: "login" },
              ] as const
            ).map(({ label, Icon, target }) => (
              <button
                key={target}
                className="flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left"
                onClick={() => go(target)}
              >
                <Icon size={20} strokeWidth={1.5} />
                <span className="flex-1 text-sm font-medium">{label}</span>
                <ArrowUpRight size={16} />
              </button>
            ))}
            <Button variant="outline" className="w-full" onClick={reset}>
              <RotateCcw size={18} /> Reiniciar demonstração
            </Button>
          </section>
        )}
      </AppShell>
    </>
  );
}
