import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronRight, Plus, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  attachVehicle,
  loadCustomerProfile,
  searchCustomers,
} from "@/features/agenda/application/agenda-actions";
import { normalizePlate } from "@/features/agenda/domain/agenda-input";
import {
  attachVehicleInput,
  type CustomerList,
  type CustomerProfile,
} from "../domain/customer-input";

import { CustomerProfileView } from "./customer-profile-view";

const field = "min-h-12 min-w-0 w-full rounded-xl border border-input bg-card px-3 text-base";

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
          if (alive) {
            if (result.ok) setProfile(result.value);
            else setError(result.message);
          }
        } else {
          const result = await searchCustomers({ data: { tenantId, query: submitted } });
          if (alive) {
            if (result.ok) setList(result.value);
            else {
              setList([]);
              setError(result.message);
            }
          }
        }
      } catch {
        if (alive) setError("Não foi possível carregar os clientes.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [tenantId, selected, submitted, revision]);
  async function addVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || pending.current) return;
    const form = new FormData(event.currentTarget);
    const payload = {
      tenantId,
      customerId: selected,
      plate: normalizePlate(String(form.get("plate") ?? "")),
      model: String(form.get("model") ?? "").trim(),
    };
    const key = JSON.stringify(payload);
    if (retry.current?.key !== key) retry.current = { key, id: crypto.randomUUID() };
    const input = attachVehicleInput.safeParse({ ...payload, vehicleId: retry.current.id });
    if (!input.success) {
      setError("Confira a placa e o modelo.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await attachVehicle({ data: input.data });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      retry.current = null;
      setAdding(false);
      setNotice("Veículo vinculado ao cliente.");
      setRevision((value) => value + 1);
    } catch {
      setError("Não foi possível vincular o veículo.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4">
      {selected ? (
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            setSelected(null);
            setAdding(false);
            setNotice("");
          }}
        >
          Voltar aos clientes
        </Button>
      ) : (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(query.trim());
            setRevision((value) => value + 1);
          }}
        >
          <input
            className={field}
            aria-label="Buscar cliente"
            placeholder="Nome, telefone ou placa"
            value={query}
            maxLength={120}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button type="submit" disabled={loading} variant="outline">
            <Search size={18} /> Buscar
          </Button>
        </form>
      )}
      {loading && (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando…
        </p>
      )}
      {error && (
        <div role="alert" className="space-y-2 text-sm text-destructive">
          <p>{error}</p>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setRevision((value) => value + 1)}
          >
            Atualizar
          </Button>
        </div>
      )}
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      {!loading && !selected && !error && (
        <>
          <p className="text-sm text-muted-foreground">
            {list.length === 30
              ? "Primeiros 30 resultados. Refine a busca."
              : list.length + " clientes"}
          </p>
          {list.map((customer) => (
            <button
              key={customer.id}
              type="button"
              className="flex w-full items-center gap-3 rounded-2xl bg-brand-canvas p-4 text-left"
              onClick={() => setSelected(customer.id)}
            >
              <span className="grid size-11 place-items-center rounded-xl bg-muted">
                <Users size={22} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{customer.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {customer.vehicle_count} veículos · {customer.phone ?? "Sem telefone"}
                </span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          ))}
        </>
      )}
      {profile && !loading && (
        <>
          <CustomerProfileView profile={profile} />
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setAdding((value) => !value)}
            disabled={busy}
          >
            <Plus size={18} /> {adding ? "Fechar cadastro" : "Adicionar veículo"}
          </Button>
          {adding && (
            <form
              className="space-y-3 rounded-2xl border p-4"
              onSubmit={(event) => void addVehicle(event)}
            >
              <p className="font-medium">Vincular a {profile.name}</p>
              <label className="block space-y-1 text-sm">
                Placa
                <input name="plate" className={field} required maxLength={8} disabled={busy} />
              </label>
              <label className="block space-y-1 text-sm">
                Modelo
                <input name="model" className={field} required maxLength={100} disabled={busy} />
              </label>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Salvando…" : "Vincular veículo"}
              </Button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
