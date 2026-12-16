import { CalendarDays, ChartNoAxesCombined, House, LayoutGrid, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { id: "home", label: "Início", Icon: House },
  { id: "agenda", label: "Agenda", Icon: CalendarDays },
  { id: "register", label: "Registrar", Icon: Plus },
  { id: "evolution", label: "Evolução", Icon: ChartNoAxesCombined },
  { id: "more", label: "Mais", Icon: LayoutGrid },
] as const;

export type MerchantSection = (typeof items)[number]["id"];

type FloatingBottomNavProps = {
  active: Exclude<MerchantSection, "register">;
  onNavigate: (section: MerchantSection) => void;
};

export function FloatingBottomNav({ active, onNavigate }: FloatingBottomNavProps) {
  return (
    <nav className="symgo-bottom-nav" aria-label="Navegação do estabelecimento">
      {items.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          aria-label={label}
          aria-current={active === id ? "page" : undefined}
          onClick={() => onNavigate(id)}
          className={cn("symgo-nav-item", id === "register" && "symgo-nav-register")}
        >
          <span className={cn(id === "register" && "symgo-nav-plus")}>
            <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
          </span>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
