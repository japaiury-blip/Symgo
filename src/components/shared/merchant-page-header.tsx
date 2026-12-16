import { Bell, ChevronLeft } from "lucide-react";

type HeaderProps =
  | { name: string; greeting: string; onNotifications: () => void }
  | { title: string; onBack: () => void };

export function MerchantPageHeader(props: HeaderProps) {
  if ("name" in props) {
    return (
      <header className="flex items-center gap-3">
        <span className="symgo-avatar" aria-hidden="true">
          {props.name.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">{props.greeting}</p>
          <h1 className="truncate text-lg font-medium">{props.name}</h1>
        </div>
        <button
          type="button"
          className="symgo-round-action"
          aria-label="Notificações"
          onClick={props.onNotifications}
        >
          <Bell size={21} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </header>
    );
  }
  return (
    <header className="grid grid-cols-[44px_1fr_44px] items-center gap-2">
      <button
        type="button"
        className="symgo-round-action"
        aria-label="Voltar ao início"
        onClick={props.onBack}
      >
        <ChevronLeft size={22} strokeWidth={1.6} aria-hidden="true" />
      </button>
      <h1 className="text-center text-lg font-medium">{props.title}</h1>
      <span aria-hidden="true" />
    </header>
  );
}
