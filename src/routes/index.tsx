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
import { AgendaPanel } from "@/features/agenda/components/agenda-panel";
import { DemoExperience } from "@/features/demo/components/demo-experience";
import { shouldOpenDemo } from "@/features/demo/domain/demo-access";

export const Route = createFileRoute("/")({
  component: Index,
});

const titles: Record<MerchantSection, string> = {
  home: "Início",
  agenda: "Minha agenda",
  register: "Registrar",
  evolution: "Minha evolução",
  more: "Meu negócio",
};

function Index() {
  const search = useLocation({ select: (location) => location.searchStr });
  const [demo, setDemo] = useState<boolean | null>(null);

  useEffect(() => {
    setDemo(shouldOpenDemo(window.location.hostname, window.location.search));
  }, [search]);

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
  const [notice, setNotice] = useState("");
  const [active, setActive] = useState<Exclude<MerchantSection, "register">>("home");

  function navigate(next: MerchantSection) {
    setNotice("");
    setSection(next);
    if (next !== "register") setActive(next);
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
        <MerchantHome
          summary={null}
          opportunities={[]}
          onNavigate={(next) => {
            if (next === "agenda" || next === "register" || next === "evolution") navigate(next);
            else setNotice("Módulo ainda indisponível.");
          }}
          onOpportunity={() => setNotice("Radar comercial ainda indisponível.")}
        />
      ) : section === "agenda" ? (
        <AgendaPanel key={tenantId} tenantId={tenantId} />
      ) : (
        <section className="space-y-4">
          {section === "register" && (
            <Button className="w-full" onClick={() => navigate("agenda")}>
              Novo agendamento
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
