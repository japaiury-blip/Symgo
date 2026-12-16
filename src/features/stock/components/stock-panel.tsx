import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  createStockItem,
  loadStockHistory,
  loadStockItems,
  moveStockItem,
} from "@/features/agenda/application/agenda-actions";
import { moneyLabel } from "@/features/agenda/domain/agenda-input";
import { parsePaymentCents } from "@/features/sales/domain/sale-input";
import {
  parseQuantity,
  stockPurpose,
  stockUnit,
  unitLabels,
  type StockHistory,
  type StockItem,
  type StockList,
  type StockPurpose,
  type StockUnit,
} from "../domain/stock-input";

const field = "min-h-12 w-full rounded-xl border border-input bg-card px-3 text-base";

export function StockPanel({ tenantId }: { tenantId: string }) {
  const [list, setList] = useState<StockList | null>(null);
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState<StockPurpose>("resale");
  const [unit, setUnit] = useState<StockUnit>("unit");
  const [minimum, setMinimum] = useState("0");
  const [price, setPrice] = useState("");
  const [movement, setMovement] = useState<{ item: StockItem; sign: 1 | -1 } | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [historyItem, setHistoryItem] = useState<StockItem | null>(null);
  const [history, setHistory] = useState<StockHistory | null>(null);
  const [historyOffset, setHistoryOffset] = useState(0);
  const pending = useRef(false);
  const request = useRef<{ key: string; id: string } | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setList(null);
    void loadStockItems({ data: { tenantId, offset } })
      .then((result) => {
        if (!alive) return;
        if (result.ok) setList(result.value);
        else setError(result.message);
      })
      .catch(() => {
        if (alive) setError("Não foi possível carregar o estoque.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [tenantId, offset, revision]);

  useEffect(() => {
    if (!historyItem) return;
    let alive = true;
    setHistory(null);
    void loadStockHistory({
      data: { tenantId, itemId: historyItem.id, offset: historyOffset },
    })
      .then((result) => {
        if (!alive) return;
        if (result.ok) setHistory(result.value);
        else setError(result.message);
      })
      .catch(() => {
        if (alive) setError("Não foi possível carregar as movimentações.");
      });
    return () => {
      alive = false;
    };
  }, [tenantId, historyItem, historyOffset, revision]);

  function openCreate() {
    setCreating(true);
    setMovement(null);
    setHistoryItem(null);
    setName("");
    setPurpose("resale");
    setUnit("unit");
    setMinimum("0");
    setPrice("");
  }

  function openMovement(item: StockItem, sign: 1 | -1) {
    setCreating(false);
    setHistoryItem(null);
    setMovement({ item, sign });
    setAmount("");
    setReason("");
  }

  async function save() {
    if (pending.current || (!creating && !movement)) return;
    const min = parseQuantity(minimum);
    const cents = price.trim() === "0" ? 0 : parsePaymentCents(price);
    const qty = parseQuantity(amount);
    if (
      movement
        ? qty === null || qty === 0 || reason.trim().length < 3
        : name.trim().length < 2 || min === null || (purpose === "resale" && cents === null)
    ) {
      setError("Confira os campos do cadastro ou da movimentação.");
      return;
    }
    const key = JSON.stringify(
      movement
        ? [movement.item.id, movement.sign, qty, reason.trim()]
        : [name.trim(), purpose, unit, min, cents],
    );
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    const requestId = request.current.id;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const result = movement
        ? await moveStockItem({
            data: {
              tenantId,
              requestId,
              itemId: movement.item.id,
              delta: movement.sign * qty!,
              reason,
            },
          })
        : await createStockItem({
            data: {
              tenantId,
              requestId,
              name,
              purpose,
              unit: purpose === "resale" ? "unit" : unit,
              minimumQty: min!,
              ...(purpose === "resale" ? { priceCents: cents! } : {}),
            },
          });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      request.current = null;
      setCreating(false);
      setMovement(null);
      setRevision((v) => v + 1);
    } catch {
      setError("Confira o estoque antes de repetir a operação.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="w-full" disabled={busy} onClick={openCreate}>
        Novo item
      </Button>
      {(creating || movement) && (
        <form
          className="space-y-3 rounded-2xl border p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <h3 className="font-medium">
            {movement
              ? (movement.sign === 1 ? "Entrada: " : "Saída: ") + movement.item.name
              : "Cadastrar produto ou insumo"}
          </h3>
          {movement ? (
            <>
              <label className="block text-sm">
                Quantidade ({unitLabels[movement.item.unit]})
                <input className={field} inputMode="numeric" value={amount} disabled={busy} onChange={(event) => setAmount(event.target.value)} required />
              </label>
              <label className="block text-sm">
                Motivo
                <input className={field} value={reason} maxLength={160} disabled={busy} onChange={(event) => setReason(event.target.value)} required />
              </label>
              <p className="text-xs text-muted-foreground">Movimenta apenas o estoque; não registra receita ou despesa.</p>
            </>
          ) : (
            <>
              <label className="block text-sm">
                Nome
                <input className={field} value={name} maxLength={100} disabled={busy} onChange={(event) => setName(event.target.value)} required />
              </label>
              <label className="block text-sm">
                Finalidade
                <select className={field} value={purpose} disabled={busy} onChange={(event) => {
                  const parsed = stockPurpose.safeParse(event.target.value);
                  if (parsed.success) {
                    setPurpose(parsed.data);
                    if (parsed.data === "resale") setUnit("unit");
                  }
                }}>
                  <option value="resale">Revenda</option>
                  <option value="supply">Insumo de serviço</option>
                </select>
              </label>
              {purpose === "supply" && (
                <label className="block text-sm">
                  Unidade
                  <select className={field} value={unit} disabled={busy} onChange={(event) => {
                    const parsed = stockUnit.safeParse(event.target.value);
                    if (parsed.success) setUnit(parsed.data);
                  }}>
                    <option value="unit">Unidade</option>
                    <option value="ml">Mililitro</option>
                    <option value="g">Grama</option>
                  </select>
                </label>
              )}
              {purpose === "resale" && (
                <label className="block text-sm">
                  Preço de venda (R$)
                  <input className={field} inputMode="decimal" value={price} disabled={busy} onChange={(event) => setPrice(event.target.value)} required />
                </label>
              )}
              <label className="block text-sm">
                Estoque mínimo ({unitLabels[unit]})
                <input className={field} inputMode="numeric" value={minimum} disabled={busy} onChange={(event) => setMinimum(event.target.value)} required />
              </label>
              <p className="text-xs text-muted-foreground">O saldo começa em zero. Registre a primeira entrada após cadastrar.</p>
            </>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Salvando…" : "Confirmar"}
          </Button>
          <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => { setCreating(false); setMovement(null); }}>
            Cancelar
          </Button>
        </form>
      )}
      {loading && <p role="status">Carregando estoque…</p>}
      {!loading && !list && (
        <Button variant="outline" onClick={() => { setError(""); setRevision((v) => v + 1); }}>Tentar novamente</Button>
      )}
      {list && (
        <>
          {list.items.length === 0 && <p className="text-sm text-muted-foreground">Nenhum item nesta página.</p>}
          {list.items.map((item) => (
            <div key={item.id} className="space-y-3 rounded-2xl border p-4">
              <div className="flex justify-between gap-3">
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.purpose === "resale" ? "Revenda" : "Insumo"}</p>
                  {item.sale_price_cents !== null && <p className="text-sm">{moneyLabel(item.sale_price_cents)}</p>}
                </div>
                <div className="text-right">
                  <p className="text-lg font-medium">{item.quantity} {unitLabels[item.unit]}</p>
                  {item.low_stock && <p className="text-xs text-amber-700">Estoque baixo</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" disabled={busy} onClick={() => openMovement(item, 1)}>Entrada</Button>
                <Button variant="outline" disabled={busy || item.quantity === 0} onClick={() => openMovement(item, -1)}>Saída</Button>
              </div>
              <Button variant="ghost" className="w-full" disabled={busy} onClick={() => { setCreating(false); setMovement(null); setHistoryItem(item); setHistoryOffset(0); }}>Movimentações</Button>
              {historyItem?.id === item.id && (
                <div className="space-y-2 border-t pt-3">
                  {!history && <p role="status">Carregando movimentações…</p>}
                  {history?.items.map((entry) => (
                    <div key={entry.id} className="flex justify-between gap-2 text-sm">
                      <span>{entry.reason}</span>
                      <span>{entry.delta_qty > 0 ? "+" : ""}{entry.delta_qty} {unitLabels[item.unit]}</span>
                    </div>
                  ))}
                  {history?.items.length === 0 && <p className="text-sm">Nenhuma movimentação.</p>}
                  <div className="flex justify-between">
                    <Button variant="ghost" disabled={historyOffset === 0} onClick={() => setHistoryOffset((v) => Math.max(0, v - 30))}>Anterior</Button>
                    <Button variant="ghost" disabled={!history?.has_more} onClick={() => setHistoryOffset((v) => v + 30)}>Mais</Button>
                  </div>
                  <Button variant="ghost" className="w-full" onClick={() => setHistoryItem(null)}>Fechar</Button>
                </div>
              )}
            </div>
          ))}
          <div className="flex justify-between">
            <Button variant="outline" disabled={busy || offset === 0} onClick={() => { setHistoryItem(null); setOffset((v) => Math.max(0, v - 30)); }}>Anterior</Button>
            <Button variant="outline" disabled={busy || !list.has_more} onClick={() => { setHistoryItem(null); setOffset((v) => v + 30); }}>Mais itens</Button>
          </div>
        </>
      )}
    </section>
  );
}
