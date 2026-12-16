import { CalendarDays, ChevronRight, Gift, Link, Plus, Repeat, Users, Zap } from "lucide-react";
import { RevenueCard, type RevenueSummary } from "./revenue-card";

export type HomeDestination =
  "register" | "agenda" | "customers" | "connect" | "evolution" | "radar";

const shortcuts = [
  { label: "Venda", Icon: Plus, target: "register" },
  { label: "Agenda", Icon: CalendarDays, target: "agenda" },
  { label: "Clientes", Icon: Users, target: "customers" },
  { label: "Meu link", Icon: Link, target: "connect" },
] as const;

const icons = { return: Repeat, birthday: Gift, idle: Zap };

export type HomeOpportunity = {
  kind: keyof typeof icons;
  title: string;
  description: string;
};

export function MerchantHome({
  summary,
  opportunities,
  onNavigate,
  onOpportunity,
}: {
  summary: RevenueSummary | null;
  opportunities: HomeOpportunity[];
  onNavigate: (destination: HomeDestination) => void;
  onOpportunity: (opportunity: HomeOpportunity) => void;
}) {
  return (
    <section className="space-y-7">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Seu negócio</h2>
          <button
            type="button"
            className="flex min-h-11 items-center gap-1 text-sm text-muted-foreground"
            onClick={() => onNavigate("evolution")}
          >
            Evolução <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
        <RevenueCard summary={summary} />
      </div>
      <div className="grid grid-cols-4 gap-2">
        {shortcuts.map(({ label, Icon, target }, index) => (
          <button
            key={target}
            type="button"
            className="flex min-w-0 flex-col items-center gap-2 rounded-xl text-xs font-medium"
            onClick={() => onNavigate(target)}
          >
            <span
              className={`symgo-home-shortcut ${index === 0 ? "symgo-home-shortcut-primary" : ""}`}
            >
              <Icon size={23} strokeWidth={1.5} aria-hidden="true" />
            </span>
            {label}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Ativar hoje</h2>
          <button
            type="button"
            className="flex min-h-11 items-center gap-1 text-sm text-muted-foreground"
            onClick={() => onNavigate("radar")}
          >
            Ver tudo <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
        <div className="symgo-opportunity-list">
          {opportunities.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Nenhuma oportunidade disponível.</p>
          ) : (
            opportunities.map((item) => {
              const Icon = icons[item.kind];
              return (
                <button
                  key={item.kind}
                  type="button"
                  className="symgo-opportunity-row"
                  onClick={() => onOpportunity(item)}
                >
                  <span className="symgo-opportunity-icon">
                    <Icon size={21} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{item.title}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {item.description}
                    </span>
                  </span>
                  <ChevronRight size={17} className="shrink-0" aria-hidden="true" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
