import { useState, type FormEvent } from "react";
import { ArrowRight, Store } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import {
  businessInput,
  suggestSlug,
  timezones,
  type BusinessInput,
} from "../domain/business-input";

type Props = {
  busy: boolean;
  error: string;
  onSubmit: (data: BusinessInput) => void;
  onSignOut: () => void;
};

export function BusinessSetup({ busy, error, onSubmit, onSignOut }: Props) {
  const [name, setName] = useState("");
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [validation, setValidation] = useState("");
  const slug = customSlug ?? suggestSlug(name);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const parsed = businessInput.safeParse({
      name,
      slug,
      timezone: form.get("timezone"),
    });
    if (!parsed.success) {
      setValidation("Confira o nome, o endereço e o fuso horário.");
      return;
    }
    setValidation("");
    onSubmit(parsed.data);
  }

  return (
    <main className="symgo-shell bg-background">
      <section className="mx-auto flex min-h-dvh max-w-md flex-col gap-7 px-5 py-8">
        <header className="flex items-center justify-between">
          <BrandMark />
          <span className="text-xs text-muted-foreground">Etapa 1 de 5</span>
        </header>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full w-1/5 rounded-full bg-brand-midnight" />
        </div>
        <div className="space-y-3">
          <Store size={30} strokeWidth={1.5} aria-hidden="true" />
          <h1 className="text-3xl font-normal tracking-tight">Seu estabelecimento</h1>
          <p className="text-sm text-muted-foreground">Vamos começar pelo básico.</p>
        </div>
        <form className="flex flex-col gap-5" onSubmit={submit}>
          <label className="flex flex-col gap-2 text-sm">
            Nome do negócio
            <input
              className="h-14 rounded-xl border border-input bg-card px-4 text-base"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Prime Estética"
              autoComplete="organization"
              maxLength={120}
              required
              disabled={busy}
            />
          </label>
          <label className="flex flex-col gap-2 text-sm">
            Endereço do Connect
            <input
              className="h-14 rounded-xl border border-input bg-card px-4 text-base"
              value={slug}
              onChange={(event) => setCustomSlug(event.target.value)}
              autoCapitalize="none"
              spellCheck={false}
              maxLength={63}
              required
              disabled={busy}
            />
            <span className="break-all text-xs text-muted-foreground">
              {slug || "seu-negocio"}.symgo.com · endereço planejado, ainda não publicado
            </span>
          </label>
          <label className="flex flex-col gap-2 text-sm">
            Fuso horário
            <select
              name="timezone"
              defaultValue="America/Bahia"
              className="h-14 rounded-xl border border-input bg-card px-4 text-base"
              disabled={busy}
            >
              {timezones.map((zone) => (
                <option key={zone.value} value={zone.value}>
                  {zone.label}
                </option>
              ))}
            </select>
          </label>
          {(validation || error) && (
            <p role="alert" className="text-sm text-destructive">
              {validation || error}
            </p>
          )}
          <Button type="submit" disabled={busy} className="h-14 w-full">
            {busy ? "Configurando…" : "Continuar"}
            <ArrowRight size={18} aria-hidden="true" />
          </Button>
        </form>
        <Button variant="ghost" type="button" disabled={busy} onClick={onSignOut}>
          Sair
        </Button>
      </section>
    </main>
  );
}
