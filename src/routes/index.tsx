import { useState } from "react";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { AppShell } from "@/components/shared/app-shell";
import { BrandMark } from "@/components/shared/brand-mark";
import { FeedbackState } from "@/components/shared/feedback-state";
import { FloatingBottomNav, type MerchantSection } from "@/components/shared/floating-bottom-nav";
import { MetricTile } from "@/components/shared/metric-tile";
import { AuthGate } from "@/features/auth/components/auth-gate";
import { Button } from "@/components/ui/button";
import { AgendaPanel } from "@/features/agenda/components/agenda-panel";
import { DemoExperience } from "@/features/demo/components/demo-experience";

export const Route = createFileRoute("/")({
  component: Index,
});

const titles: Record<MerchantSection, string> = {
  home: "Início",
  agenda: "Agenda",
  register: "Registrar",
  evolution: "Evolução",
  more: "Mais",
};

function Index() {
  const search = useLocation({ select: (location) => location.searchStr });
  if (new URLSearchParams(search).get("demo") === "1") return <DemoExperience />;
  return (
    <AuthGate>
      {(tenant, signOut, busy, error) => (
        <MerchantPreview
          key={tenant.id}
          name={tenant.name}
          tenantId={tenant.id}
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
  signOut,
  busy,
  error,
}: {
  name: string;
  tenantId: string;
  signOut: () => void;
  busy: boolean;
  error: string;
}) {
  const [section, setSection] = useState<MerchantSection>("home");
  const [active, setActive] = useState<Exclude<MerchantSection, "register">>("home");

  function navigate(next: MerchantSection) {
    setSection(next);
    if (next !== "register") setActive(next);
  }

  return (
    <AppShell navigation={<FloatingBottomNav active={active} onNavigate={navigate} />}>
      <header className="mb-6 flex items-center justify-between">
        <BrandMark />
        <Button type="button" variant="ghost" disabled={busy} onClick={signOut}>
          Sair
        </Button>
      </header>
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <section className="space-y-4">
        <h1 className="text-3xl font-normal tracking-tight">{titles[section]}</h1>
        <p className="text-sm text-muted-foreground">{name}</p>
        {section === "home" && (
          <>
            <div className="rounded-3xl bg-brand-midnight p-6 text-white">
              <p className="text-sm text-brand-ice">Gestão que gera crescimento.</p>
              <p className="mt-3 text-3xl font-light">Seu negócio em evolução.</p>
              <p className="mt-4 text-sm text-brand-mint">Fundação visual em desenvolvimento</p>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <MetricTile label="Receita" value="—" detail="Sem conexão de dados" />
              <MetricTile label="Atendimentos" value="—" detail="Sem conexão de dados" />
            </dl>
          </>
        )}
        {section === "agenda" ? (
          <AgendaPanel key={tenantId} tenantId={tenantId} />
        ) : (
          <FeedbackState
            kind="empty"
            title="Módulo em desenvolvimento"
            description="Este módulo ainda está em desenvolvimento."
          />
        )}
      </section>
    </AppShell>
  );
}
