import { CalendarDays, ChartNoAxesCombined, House, Plus, UserRound } from "lucide-react";

const items = [
  { id: "home", label: "Início", Icon: House },
  { id: "agenda", label: "Agenda", Icon: CalendarDays },
  { id: "evolution", label: "Evolução", Icon: ChartNoAxesCombined },
  { id: "more", label: "Mais", Icon: UserRound },
] as const;

export type MerchantSection = (typeof items)[number]["id"] | "register";

type FloatingBottomNavProps = {
  active: Exclude<MerchantSection, "register">;
  onNavigate: (section: MerchantSection) => void;
};

export function FloatingBottomNav({ active, onNavigate }: FloatingBottomNavProps) {
  return (
    <nav className="symgo-bottom-nav" aria-label="Navegação do estabelecimento">
      <div className="symgo-nav-group">
        {items.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            aria-current={active === id ? "page" : undefined}
            onClick={() => onNavigate(id)}
            className="symgo-nav-item"
          >
            <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-label="Registrar"
        className="symgo-nav-plus"
        onClick={() => onNavigate("register")}
      >
        <Plus size={29} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </nav>
  );
}
