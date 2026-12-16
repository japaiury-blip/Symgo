import { useState, type FormEvent } from "react";
import { Globe } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import { connectInput, normalizeWhatsapp, type ConnectInput } from "../domain/connect-input";

const themes = [
  { id: "midnight", label: "Midnight", color: "#07131F" },
  { id: "ocean", label: "Ocean", color: "#164B70" },
  { id: "forest", label: "Forest", color: "#174B3B" },
  { id: "graphite", label: "Graphite", color: "#30343B" },
] as const;

type Props = {
  tenantId: string;
  name: string;
  slug: string;
  busy: boolean;
  error: string;
  onSubmit: (data: ConnectInput) => void;
  onSignOut: () => void;
};

const field = "min-h-11 w-full rounded-xl border border-input bg-card px-3 text-base";

export function ConnectSetup({ tenantId, name, slug, busy, error, onSubmit, onSignOut }: Props) {
  const [bio, setBio] = useState("");
  const [theme, setTheme] = useState<ConnectInput["theme"]>("midnight");
  const [showServices, setShowServices] = useState(true);
  const [showHours, setShowHours] = useState(true);
  const [whatsapp, setWhatsapp] = useState("");
  const [address, setAddress] = useState("");
  const [validation, setValidation] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const parsed = connectInput.safeParse({
      tenantId,
      bio,
      theme,
      showServices,
      showHours,
      whatsapp: normalizeWhatsapp(whatsapp),
      address,
    });
    if (!parsed.success) {
      setValidation("Confira os campos e o número de WhatsApp com DDD.");
      return;
    }
    setValidation("");
    onSubmit(parsed.data);
  }

  return (
    <main className="symgo-shell bg-background">
      <section className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-8">
        <header className="flex items-center justify-between">
          <BrandMark />
          <span className="text-xs text-muted-foreground">Etapa 4 de 5</span>
        </header>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full w-4/5 rounded-full bg-brand-midnight" />
        </div>
        <div className="space-y-2">
          <Globe size={30} strokeWidth={1.5} aria-hidden="true" />
          <h1 className="text-3xl font-normal tracking-tight">Seu Symgo Connect</h1>
          <p className="break-all text-sm text-muted-foreground">
            {slug}.symgo.com · endereço planejado
          </p>
        </div>
        <form onSubmit={submit} className="space-y-5">
          <fieldset disabled={busy} className="space-y-5">
            <label className="flex flex-col gap-2 text-sm">
              Bio do negócio (opcional)
              <textarea
                className={field + " min-h-24 py-3"}
                maxLength={240}
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                placeholder="Conte um pouco sobre seu negócio"
              />
            </label>
            <fieldset className="space-y-2">
              <legend className="text-sm">Tema</legend>
              <div className="grid grid-cols-2 gap-2">
                {themes.map((item) => (
                  <label
                    key={item.id}
                    className="flex min-h-11 items-center gap-2 rounded-xl border p-3 text-sm"
                  >
                    <input
                      type="radio"
                      name="theme"
                      checked={theme === item.id}
                      onChange={() => setTheme(item.id)}
                    />
                    <span
                      className="size-5 rounded-full"
                      style={{ background: item.color }}
                      aria-hidden="true"
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={showServices}
                onChange={(event) => setShowServices(event.target.checked)}
              />
              Exibir catálogo de serviços
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={showHours}
                onChange={(event) => setShowHours(event.target.checked)}
              />
              Exibir horários de funcionamento
            </label>
            <label className="flex flex-col gap-2 text-sm">
              WhatsApp comercial (opcional)
              <input
                className={field}
                type="tel"
                autoComplete="tel"
                maxLength={24}
                value={whatsapp}
                onChange={(event) => setWhatsapp(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm">
              Endereço comercial (opcional)
              <input
                className={field}
                autoComplete="street-address"
                maxLength={240}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            </label>
            <section
              className="overflow-hidden rounded-3xl border bg-card"
              aria-label="Prévia privada"
            >
              <div
                className="space-y-3 p-5 text-white"
                style={{ background: themes.find((item) => item.id === theme)?.color ?? "#07131F" }}
              >
                <p className="text-xs">Prévia privada</p>
                <h2 className="break-words text-2xl font-normal">{name}</h2>
                {bio && <p className="break-words text-sm">{bio}</p>}
              </div>
              <div className="space-y-3 p-4 text-sm">
                {showServices && <p>Catálogo de serviços</p>}
                {showHours && <p>Horários de funcionamento</p>}
                {whatsapp && <p>WhatsApp comercial</p>}
                {address && <p className="break-words">{address}</p>}
                <p className="text-xs text-muted-foreground">A página ainda não está publicada.</p>
              </div>
            </section>
            {(validation || error) && (
              <p role="alert" className="text-sm text-destructive">
                {validation || error}
              </p>
            )}
            <Button type="submit" className="h-14 w-full" disabled={busy}>
              {busy ? "Salvando…" : "Salvar rascunho"}
            </Button>
          </fieldset>
        </form>
        <Button type="button" variant="ghost" disabled={busy} onClick={onSignOut}>
          Sair
        </Button>
      </section>
    </main>
  );
}
