import { useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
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
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import { MetricTile } from "@/components/shared/metric-tile";
import { FloatingBottomNav, type MerchantSection } from "@/components/shared/floating-bottom-nav";
import { AuthScreen, type AuthMode } from "@/features/auth/components/auth-screen";
import { BusinessSetup } from "@/features/onboarding/components/business-setup";
import { OperationSetup } from "@/features/onboarding/components/operation-setup";
import { ConnectSetup } from "@/features/connect/components/connect-setup";
import { OperationCard } from "@/features/agenda/components/operation-card";
import {
  moneyLabel,
  nextOperation,
  canCancelOperation,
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
  | "customers";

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
  const [queue, setQueue] = useState(false);
  const [notice, setNotice] = useState("");
  const [period, setPeriod] = useState("7");
  const [selectedService, setSelectedService] = useState("premium");
  const [selectedSlot, setSelectedSlot] = useState("14:00");
  const [customerSearch, setCustomerSearch] = useState("");
  const [capacity, setCapacity] = useState(2);
  const [services, setServices] = useState(demoServices);
  const occupied = items.filter(
    (item) => item.operation_status === "in_service" || item.operation_status === "finishing",
  ).length;
  const activeItems = items.filter((item) =>
    ["received", "in_service", "finishing", "ready"].includes(item.operation_status),
  );
  const colors: Record<string, string> = {
    midnight: "#07131F",
    ocean: "#164B70",
    forest: "#174B3B",
    graphite: "#30343B",
  };

  function go(next: Screen) {
    setNotice("");
    setScreen(next);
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
    setCapacity(2);
    setServices(demoServices);
    setSelectedService("premium");
    setSelectedSlot("14:00");
    setCustomerSearch("");
    setQueue(false);
    setPeriod("7");
    setMode("login");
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
    setNotice("Atendimento atualizado na demonstração.");
  }

  function register() {
    const service = services.find((row) => row.id === selectedService);
    if (!service) {
      setNotice("Selecione um serviço.");
      return;
    }
    const start = new Date("2026-12-16T" + selectedSlot + ":00-03:00");
    const end = new Date(start.getTime() + service.duration_minutes * 60000);
    const existing = items.filter(
      (item) =>
        item.status !== "cancelled" && new Date(item.start) < end && new Date(item.end) > start,
    );
    if (existing.length >= capacity) {
      setNotice("Horário ocupado na demonstração.");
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
        service: service.name,
        price_cents: service.price_cents,
        status: "scheduled",
        operation_status: "scheduled",
      },
    ]);
    go("agenda");
    setNotice("Reserva fictícia adicionada.");
  }

  const banner = (
    <div className="bg-brand-midnight px-4 py-2 text-center text-xs text-white">
      Modo demonstração · dados fictícios · não use dados reais
    </div>
  );

  if (screen === "login")
    return (
      <>
        {banner}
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
          notice={notice || "Acesso simulado. Nenhuma autenticação real."}
        />
      </>
    );
  if (screen === "business")
    return (
      <>
        {banner}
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
        {banner}
        <OperationSetup
          key={screen}
          tenantId={demoTenantId}
          step={screen}
          busy={false}
          error=""
          onSignOut={() => go("login")}
          onSubmit={(data) => {
            if (data.step === "hours") {
              setCapacity(data.payload.capacity);
              go("services");
            } else {
              const next = data.payload.services.map((service, index) => ({
                ...service,
                id: "demo-service-" + index,
              }));
              setServices(next);
              setSelectedService(next[0]?.id ?? "");
              go("setup-connect");
            }
          }}
        />
      </>
    );
  if (screen === "setup-connect")
    return (
      <>
        {banner}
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
        {banner}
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
              <p className="text-xs opacity-70">{slug}.symgo.com · ilustrativo</p>
            </header>
            <section className="space-y-3 p-4">
              <Button className="h-14 w-full" onClick={() => go("register")}>
                <CalendarDays size={20} /> Simular agendamento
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
                  <p className="text-sm text-muted-foreground">
                    Exemplo: segunda a sábado, 08h às 18h.
                  </p>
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
    screen === "customers" ? "more" : screen === "register" ? "home" : screen
  ) as Exclude<MerchantSection, "register">;
  return (
    <>
      {banner}
      <AppShell
        navigation={<FloatingBottomNav active={nav} onNavigate={go} />}
        className="max-w-md"
      >
        <header className="mb-6 flex items-center justify-between">
          <BrandMark />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Ver avisos de demonstração"
            onClick={() => setNotice("Nenhuma notificação real. Este é o modo demonstração.")}
          >
            <Bell size={21} strokeWidth={1.5} />
          </Button>
        </header>
        {notice && (
          <p role="status" className="mb-4 rounded-xl bg-muted p-3 text-sm">
            {notice}
          </p>
        )}
        {screen === "home" && (
          <section className="space-y-5">
            <div>
              <p className="text-sm text-muted-foreground">{name}</p>
              <h1 className="text-3xl font-normal tracking-tight">Olá, empreendedor.</h1>
            </div>
            <div className="relative overflow-hidden rounded-3xl bg-brand-midnight p-5 text-white">
              <div
                aria-hidden="true"
                className="absolute -right-16 -top-20 size-64 rounded-full border-[34px] border-brand-ice/15"
              />
              <div className="relative">
                <div className="flex items-center justify-between text-sm text-brand-ice">
                  <span>Receita do mês</span>
                  <ArrowUpRight size={18} />
                </div>
                <p className="mt-3 text-4xl font-light tabular-nums">R$ 8.450,00</p>
                <p className="mt-2 text-xs text-brand-mint">Exemplo de desempenho · dezembro</p>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/10 p-3">
                    <p className="text-xs text-brand-ice">Recebido hoje</p>
                    <p className="mt-1 text-xl">R$ 420</p>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-3">
                    <p className="text-xs text-brand-ice">Em operação</p>
                    <p className="mt-1 text-xl">{activeItems.length} veículos</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { title: "Registrar", Icon: Plus, target: "register" },
                  { title: "Agenda", Icon: CalendarDays, target: "agenda" },
                  { title: "Clientes", Icon: Users, target: "customers" },
                  { title: "Meu link", Icon: Globe, target: "connect" },
                ] as const
              ).map(({ title, Icon, target }) => (
                <button
                  key={target}
                  className="flex min-w-0 flex-col items-center gap-2 rounded-xl p-1 text-xs"
                  onClick={() => go(target)}
                >
                  <span className="grid size-12 place-items-center rounded-2xl border bg-card">
                    <Icon size={21} strokeWidth={1.6} />
                  </span>
                  {title}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium">Ativar hoje</h2>
              <span className="text-xs text-muted-foreground">Radar · exemplo</span>
            </div>
            <button
              className="flex w-full items-center justify-between rounded-2xl border bg-card p-4 text-left"
              onClick={() => go("customers")}
            >
              <div>
                <p className="font-medium">Clientes para reativar</p>
                <p className="text-sm text-muted-foreground">3 contatos de exemplo</p>
              </div>
              <ArrowUpRight size={18} />
            </button>
            <dl className="grid grid-cols-2 gap-3">
              <MetricTile label="Ticket médio" value="R$ 82,50" detail="Exemplo mensal" />
              <MetricTile label="Visitas" value="102" detail="Exemplo mensal" />
            </dl>
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-sm font-medium">Meta mensal</p>
              <p className="mt-2 text-2xl font-light">84,5%</p>
              <div className="mt-3 h-2 rounded-full bg-muted">
                <div className="h-2 w-[84.5%] rounded-full bg-brand-midnight" />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">R$ 8.450 de R$ 10.000 · exemplo</p>
            </div>
          </section>
        )}
        {screen === "agenda" && (
          <section className="space-y-4">
            <h1 className="text-3xl font-normal">Agenda</h1>
            <div className="grid grid-cols-2 gap-2">
              <Button variant={queue ? "outline" : "default"} onClick={() => setQueue(false)}>
                Agenda
              </Button>
              <Button variant={queue ? "default" : "outline"} onClick={() => setQueue(true)}>
                Em operação
              </Button>
            </div>
            <div className="rounded-2xl bg-brand-midnight p-5 text-white">
              <p className="text-sm text-brand-ice">Capacidade de serviço</p>
              <p className="mt-2 text-3xl font-light">
                {occupied}/{capacity}
              </p>
              <p className="text-xs text-brand-mint">
                {activeItems.length} veículos na operação · simulação
              </p>
            </div>
            <Button className="w-full" variant="outline" onClick={() => go("register")}>
              <Plus size={18} /> Agendar
            </Button>
            {(queue ? activeItems : items).map((item) => (
              <OperationCard
                key={item.id + item.operation_status}
                item={item}
                timezone="America/Bahia"
                busy={false}
                onAdvance={advance}
              />
            ))}
            {queue && activeItems.length === 0 && (
              <p className="rounded-2xl border p-4 text-sm">Nenhum veículo em operação.</p>
            )}
          </section>
        )}
        {screen === "register" && (
          <section className="space-y-4">
            <h1 className="text-3xl font-normal">Registrar</h1>
            <p className="text-sm text-muted-foreground">
              Simule uma reserva sem usar informações pessoais.
            </p>
            <div className="space-y-3 rounded-2xl border bg-card p-4">
              <p className="font-medium">Cliente e veículo fictícios</p>
              <p className="text-sm text-muted-foreground">
                Novo cliente exemplo · veículo exemplo
              </p>
              <label className="block space-y-2 text-sm">
                Serviço
                <select
                  className="h-12 w-full rounded-xl border bg-background px-3"
                  value={selectedService}
                  onChange={(event) => setSelectedService(event.target.value)}
                >
                  {services.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {moneyLabel(item.price_cents)}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-sm">Horário ilustrativo</p>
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
              <Button className="h-12 w-full" onClick={register}>
                Confirmar reserva fictícia
              </Button>
            </div>
          </section>
        )}
        {screen === "customers" && (
          <section className="space-y-4">
            <h1 className="text-3xl font-normal">Clientes</h1>
            <input
              aria-label="Buscar cliente ou placa"
              placeholder="Buscar nome ou placa"
              className="h-12 w-full rounded-xl border bg-card px-3"
              value={customerSearch}
              onChange={(event) => setCustomerSearch(event.target.value)}
            />
            {items
              .filter((item) =>
                (item.customer + item.plate + item.vehicle)
                  .toLowerCase()
                  .includes(customerSearch.toLowerCase()),
              )
              .map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-2xl border bg-card p-4"
                >
                  <span className="grid size-11 place-items-center rounded-xl bg-muted">
                    <CarFront size={22} />
                  </span>
                  <div>
                    <p className="font-medium">{item.customer}</p>
                    <p className="text-sm text-muted-foreground">
                      {item.vehicle} · {item.plate}
                    </p>
                  </div>
                </div>
              ))}
          </section>
        )}
        {screen === "evolution" && (
          <section className="space-y-4">
            <h1 className="text-3xl font-normal">Evolução</h1>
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
              <p className="mt-3 text-sm text-brand-ice">Receita ilustrativa</p>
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
            <p className="text-sm text-muted-foreground">
              Indicadores fictícios; módulo comercial em desenvolvimento.
            </p>
          </section>
        )}
        {screen === "more" && (
          <section className="space-y-3">
            <h1 className="text-3xl font-normal">Mais</h1>
            {(
              [
                { label: "Clientes e veículos", Icon: Users, target: "customers" },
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
        <p className="mt-5 text-center text-xs text-muted-foreground">
          Apenas demonstração visual. Nenhum dado enviado ou salvo.
        </p>
      </AppShell>
    </>
  );
}
