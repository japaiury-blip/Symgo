import { useEffect, useState } from "react";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { AppShell } from "@/components/shared/app-shell";
import { BrandMark } from "@/components/shared/brand-mark";
import { FeedbackState } from "@/components/shared/feedback-state";
import { FloatingBottomNav, type MerchantSection } from "@/components/shared/floating-bottom-nav";
import { MerchantPageHeader } from "@/components/shared/merchant-page-header";
import { MerchantHome } from "@/features/home/components/merchant-home";
import { AuthGate } from "@/features/auth/components/auth-gate";
import { Button } from "@/components/ui/button";
import { SalePanel } from "@/features/sales/components/sale-panel";
import { FinancePanel } from "@/features/finance/components/finance-panel";
import { StockPanel } from "@/features/stock/components/stock-panel";
import { CustomerPanel } from "@/features/customers/components/customer-panel";
import { AgendaPanel } from "@/features/agenda/components/agenda-panel";
import { loadAgendaDay, loadOperationQueue } from "@/features/agenda/application/agenda-actions";
import { summarizeOperation } from "@/features/home/domain/operation-summary";
import { DemoExperience } from "@/features/demo/components/demo-experience";
import { TrackingPage } from "@/features/tracking/components/tracking-page";
import type { TrackingShare } from "@/features/tracking/domain/tracking-input";
import { shouldOpenDemo } from "@/features/demo/domain/demo-access";

export const Route = createFileRoute("/")({
  component: Index,
});

type MerchantPage = MerchantSection | "finance" | "stock" | "customers" | "sale";

const titles: Record<MerchantPage, string> = {
  home: "Início",
  agenda: "Minha agenda",
  register: "Registrar",
  operation: "Operação",
  finance: "Financeiro",
  stock: "Estoque",
  sale: "Comanda",
  customers: "Clientes",
  more: "Meu negócio",
};

function Index() {
  const search = useLocation({ select: (location) => location.searchStr });
  const [demo, setDemo] = useState<boolean | null>(null);

  useEffect(() => {
    setDemo(shouldOpenDemo(window.location.hostname, window.location.search));
  }, [search]);

  if (new URLSearchParams(search).get("track") === "1") return <TrackingPage />;
  if (demo === null) {
    return (
      <main className="grid min-h-dvh place-items-center bg-brand-midnight text-white">
        <div className="space-y-3 text-center">
          <BrandMark className="text-5xl" />
          <p role="status">Carregando…</p>
        </div>
      </main>
    );
  }
  if (demo) return <DemoExperience />;
  return (
    <AuthGate onDemo={() => setDemo(true)}>
      {(tenant, signOut, busy, error) => (
        <MerchantPreview
          key={tenant.id}
          name={tenant.name}
          tenantId={tenant.id}
          role={tenant.role}
          canReceivePayments={tenant.role === "owner" || tenant.canReceivePayments === true}
          signOut={signOut}
          busy={busy}
          error={error}
        />
      )}
    </AuthGate>
  );
}

function MerchantPreview({
  name,
  tenantId,
  role,
  canReceivePayments,
  signOut,
  busy,
  error,
}: {
  name: string;
  tenantId: string;
  role: string;
  canReceivePayments: boolean;
  signOut: () => void;
  busy: boolean;
  error: string;
}) {
  const [section, setSection] = useState<MerchantPage>("home");
  const [notice, setNotice] = useState("");
  const [openForm, setOpenForm] = useState(false);
  const [checkoutOrderId, setCheckoutOrderId] = useState<string | null>(null);
  const [standaloneSaleId, setStandaloneSaleId] = useState<string | null>(null);
  const [linkedSaleId, setLinkedSaleId] = useState<string | null>(null);
  const [trackingShares, setTrackingShares] = useState<Record<string, TrackingShare>>({});
  const [active, setActive] = useState<Exclude<MerchantSection, "register">>("home");

  const [home, setHome] = useState<ReturnType<typeof summarizeOperation> | null>(null);
  const [homeError, setHomeError] = useState(false);
  const [homeRevision, setHomeRevision] = useState(0);
  useEffect(() => {
    if (section !== "home") return;
    let alive = true;
    setHome(null);
    setHomeError(false);
    void Promise.all([
      loadAgendaDay({ data: { tenantId } }),
      loadOperationQueue({ data: { tenantId } }),
    ])
      .then(([day, queue]) => {
        if (!alive) return;
        if (day.ok && queue.ok && !day.value.truncated && !queue.value.truncated) {
          setHome(
            summarizeOperation(
              day.value.appointments,
              queue.value.items,
              day.value.timezone,
              queue.value.walk_ins_today,
            ),
          );
        } else setHomeError(true);
      })
      .catch(() => {
        if (alive) setHomeError(true);
      });
    return () => {
      alive = false;
    };
  }, [tenantId, section, homeRevision]);

  function navigate(next: MerchantPage) {
    if ((next === "finance" || next === "stock") && role !== "owner") return;
    if (next === "sale" && !canReceivePayments) {
      setNotice("Acesso a recebimentos não autorizado.");
      return;
    }
    if (next === "sale") {
      setCheckoutOrderId(null);
      setLinkedSaleId(null);
    }
    setNotice("");
    setOpenForm(false);
    setSection(next);
    if (next === "finance" || next === "stock" || next === "customers") setActive("more");
    else if (next === "sale") setActive("home");
    else if (next !== "register") setActive(next);
  }

  return (
    <AppShell navigation={<FloatingBottomNav active={active} onNavigate={navigate} />}>
      <div className="mb-6">
        {section === "home" ? (
          <MerchantPageHeader
            greeting="Olá,"
            name={name}
            onNotifications={() => setNotice("Notificações ainda indisponíveis.")}
          />
        ) : (
          <MerchantPageHeader title={titles[section]} onBack={() => navigate("home")} />
        )}
      </div>
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      {section === "home" ? (
        <>
          {homeError && (
            <Button
              variant="outline"
              className="mb-3 w-full"
              onClick={() => setHomeRevision((value) => value + 1)}
            >
              Atualizar operação
            </Button>
          )}
          <MerchantHome
            summary={home?.summary ?? null}
            activities={home?.activities ?? []}
            onActivity={(item) => navigate(item.ready ? "operation" : "agenda")}
            opportunities={[]}
            onNavigate={(next) => {
              if (next === "register") {
                navigate("sale");
                return;
              }
              if (next === "agenda" || next === "operation" || next === "customers") navigate(next);
              else setNotice("Módulo ainda indisponível.");
            }}
            onOpportunity={() => setNotice("Radar comercial ainda indisponível.")}
          />
        </>
      ) : section === "sale" ? (
        <SalePanel
          key={tenantId + (checkoutOrderId ?? "standalone")}
          tenantId={tenantId}
          orderId={checkoutOrderId}
          saleId={checkoutOrderId ? linkedSaleId : standaloneSaleId}
          onSaleId={checkoutOrderId ? setLinkedSaleId : setStandaloneSaleId}
        />
      ) : section === "finance" && role === "owner" ? (
        <FinancePanel key={tenantId} tenantId={tenantId} />
      ) : section === "stock" && role === "owner" ? (
        <StockPanel key={tenantId} tenantId={tenantId} />
      ) : section === "customers" ? (
        <CustomerPanel key={tenantId} tenantId={tenantId} />
      ) : section === "agenda" || section === "operation" ? (
        <AgendaPanel
          key={tenantId + section}
          tenantId={tenantId}
          initialView={section === "operation" ? "queue" : "day"}
          initialForm={openForm}
          canConfigure={role === "owner" || role === "manager"}
          {...(canReceivePayments
            ? {
                onCheckout: (id: string) => {
                  navigate("sale");
                  setCheckoutOrderId(id);
                },
              }
            : {})}
          trackingShares={trackingShares}
          onTrackingShare={(id, value) =>
            setTrackingShares((current) => {
              const next = { ...current };
              if (value) next[id] = value;
              else delete next[id];
              return next;
            })
          }
        />
      ) : (
        <section className="space-y-4">
          {section === "register" && (
            <div className="space-y-3">
              <Button
                className="w-full"
                onClick={() => {
                  navigate("operation");
                  setOpenForm(true);
                }}
              >
                Receber veículo
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  navigate("agenda");
                  setOpenForm(true);
                }}
              >
                Agendar
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => navigate("sale")}
                disabled={!canReceivePayments}
              >
                Registrar venda
              </Button>
            </div>
          )}
          {section === "more" && (
            <Button variant="outline" className="w-full" onClick={() => navigate("customers")}>
              Clientes e veículos
            </Button>
          )}
          {section === "more" && role === "owner" && (
            <Button variant="outline" className="w-full" onClick={() => navigate("finance")}>
              Financeiro
            </Button>
          )}
          {section === "more" && role === "owner" && (
            <Button variant="outline" className="w-full" onClick={() => navigate("stock")}>
              Estoque
            </Button>
          )}
          <FeedbackState
            kind="empty"
            title="Módulo em desenvolvimento"
            description="Este módulo ainda está em desenvolvimento."
          />
          {section === "more" && (
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={signOut}
            >
              Sair
            </Button>
          )}
        </section>
      )}
    </AppShell>
  );
}
