import { useEffect, useRef, useState, type FormEvent } from "react";
import { CarFront, ChevronRight, Plus, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { attachVehicle, loadCustomerProfile, searchCustomers } from "@/features/agenda/application/agenda-actions";
import { moneyLabel, normalizePlate, operationLabels } from "@/features/agenda/domain/agenda-input";
import { attachVehicleInput, type CustomerList, type CustomerProfile } from "../domain/customer-input";

const field = "min-h-12 min-w-0 w-full rounded-xl border border-input bg-card px-3 text-base";

export function CustomerProfileView({ profile }: { profile: CustomerProfile }) {
  const [vehicleId, setVehicleId] = useState("");
  const history = profile.history.filter((item) => !vehicleId || item.vehicle_id === vehicleId);
  const date = (value: string) => new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short", timeStyle: "short", timeZone: profile.timezone,
  }).format(new Date(value));
  return (
    <section className="space-y-5">
      <div className="rounded-2xl bg-brand-midnight p-5 text-white">
        <Users size={24} className="text-brand-mint" aria-hidden="true" />
        <h2 className="mt-3 text-xl font-medium">{profile.name}</h2>
        <p className="mt-1 text-sm text-brand-ice">{profile.phone ?? "Telefone não cadastrado"}</p>
        <p className="mt-3 text-sm text-brand-mint">{profile.vehicles.length}{profile.vehicles_truncated ? "+" : ""} veículos cadastrados</p>
      </div>
      <div className="space-y-3">
        <h3 className="text-lg font-medium">Veículos</h3>
        {profile.vehicles.map((vehicle) => (
          <button key={vehicle.id} type="button" aria-pressed={vehicleId === vehicle.id} onClick={() => setVehicleId(vehicleId === vehicle.id ? "" : vehicle.id)}
            className="flex w-full items-center gap-3 rounded-2xl bg-brand-canvas p-4 text-left">
            <CarFront size={24} aria-hidden="true" />
            <span className="min-w-0 flex-1"><span className="block font-medium">{vehicle.model}</span><span className="text-sm text-muted-foreground">{vehicle.plate}</span></span>
            <span className="text-xs text-muted-foreground">{vehicleId === vehicle.id ? "Selecionado" : ""}</span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-medium">Histórico</h3>
          {vehicleId && <Button variant="ghost" onClick={() => setVehicleId("")}>Todos os veículos</Button>}
        </div>
        {profile.history_truncated && <p className="text-xs text-muted-foreground">Últimos 50 registros da conta; o filtro de veículo usa esses registros.</p>}
        {history.length === 0 && <p className="rounded-2xl bg-brand-canvas p-4 text-sm text-muted-foreground">Nenhum atendimento neste histórico.</p>}
        {history.map((item) => (
          <article key={item.id} className="space-y-2 rounded-2xl bg-brand-canvas p-4">
            <div className="flex justify-between gap-2"><p className="font-medium">{item.vehicle}</p><p className="text-sm font-medium">{moneyLabel(item.price_cents)}</p></div>
            <p className="text-sm">{item.services}</p>
            <p className="text-xs text-muted-foreground">{date(item.at)} · {item.source === "walk_in" ? "Chegada" : "Reserva"}</p>
            <p className="text-sm">{operationLabels[item.state]}</p>
          </article>
        ))}
        <p className="text-xs text-muted-foreground">Valores dos serviços contratados, não confirmação de pagamento.</p>
      </div>
    </section>
  );
}

export function CustomerPanel({ tenantId }: { tenantId: string }) {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [list, setList] = useState<CustomerList>([]);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const retry = useRef<{ key: string; id: string } | null>(null);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setProfile(null);
    void (async () => {
      try {
        if (selected) {
          const result = await loadCustomerProfile({ data: { tenantId, customerId: selected } });
          if (alive) { if (result.ok) setProfile(result.value); else setError(result.message); }
        } else {
          const result = await searchCustomers({ data: { tenantId, query: submitted } });
          if (alive) { if (result.ok) setList(result.value); else { setList([]); setError(result.message); } }
        }
      } catch { if (alive) setError("Não foi possível carregar os clientes."); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [tenantId, selected, submitted, revision]);
  async function addVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || pending.current) return;
    const form = new FormData(event.currentTarget);
    const payload = { tenantId, customerId: selected, plate: normalizePlate(String(form.get("plate") ?? "")), model: String(form.get("model") ?? "").trim() };
    const key = JSON.stringify(payload);
    if (retry.current?.key !== key) retry.current = { key, id: crypto.randomUUID() };
    const input = attachVehicleInput.safeParse({ ...payload, vehicleId: retry.current.id });
    if (!input.success) { setError("Confira a placa e o modelo."); return; }
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await attachVehicle({ data: input.data });
      if (!result.ok) { setError(result.message); return; }
      retry.current = null;
      setAdding(false);
      setNotice("Veículo vinculado ao cliente.");
      setRevision((value) => value + 1);
    } catch { setError("Não foi possível vincular o veículo."); }
    finally { pending.current = false; setBusy(false); }
  }
  return (
    <section className="space-y-4">
      {selected ? (
        <Button variant="ghost" disabled={busy} onClick={() => { setSelected(null); setAdding(false); setNotice(""); }}>Voltar aos clientes</Button>
      ) : (
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); setSubmitted(query.trim()); setRevision((value) => value + 1); }}>
          <input className={field} aria-label="Buscar cliente" placeholder="Nome, telefone ou placa" value={query} maxLength={120} onChange={(event) => setQuery(event.target.value)} />
          <Button type="submit" disabled={loading} variant="outline"><Search size={18} /> Buscar</Button>
        </form>
      )}
      {loading && <p role="status" className="text-sm text-muted-foreground">Carregando…</p>}
      {error && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{error}</p><Button variant="outline" disabled={busy} onClick={() => setRevision((value) => value + 1)}>Atualizar</Button></div>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {!loading && !selected && !error && (
        <>
          <p className="text-sm text-muted-foreground">{list.length === 30 ? "Primeiros 30 resultados. Refine a busca." : list.length + " clientes"}</p>
          {list.map((customer) => (
            <button key={customer.id} type="button" className="flex w-full items-center gap-3 rounded-2xl bg-brand-canvas p-4 text-left" onClick={() => setSelected(customer.id)}>
              <span className="grid size-11 place-items-center rounded-xl bg-muted"><Users size={22} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1"><span className="block font-medium">{customer.name}</span><span className="block text-sm text-muted-foreground">{customer.vehicle_count} veículos · {customer.phone ?? "Sem telefone"}</span></span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          ))}
        </>
      )}
      {profile && !loading && (
        <>
          <CustomerProfileView profile={profile} />
          <Button variant="outline" className="w-full" onClick={() => setAdding((value) => !value)} disabled={busy}><Plus size={18} /> {adding ? "Fechar cadastro" : "Adicionar veículo"}</Button>
          {adding && <form className="space-y-3 rounded-2xl border p-4" onSubmit={(event) => void addVehicle(event)}>
            <p className="font-medium">Vincular a {profile.name}</p>
            <label className="block space-y-1 text-sm">Placa<input name="plate" className={field} required maxLength={8} disabled={busy} /></label>
            <label className="block space-y-1 text-sm">Modelo<input name="model" className={field} required maxLength={100} disabled={busy} /></label>
            <Button type="submit" className="w-full" disabled={busy}>{busy ? "Salvando…" : "Vincular veículo"}</Button>
          </form>}
        </>
      )}
    </section>
  );
}
