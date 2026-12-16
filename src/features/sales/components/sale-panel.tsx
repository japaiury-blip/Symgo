import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  createSale,
  loadSaleCatalog,
  readSale,
  recordSalePayment,
} from "@/features/agenda/application/agenda-actions";
import { moneyLabel } from "@/features/agenda/domain/agenda-input";
import {
  parsePaymentCents,
  paymentLabels,
  paymentMethod,
  type PaymentMethod,
  type SaleCatalog,
  type SaleProjection,
} from "../domain/sale-input";

const field = "min-h-12 w-full rounded-xl border border-input bg-card px-3 text-base";

export function SalePanel({
  tenantId,
  orderId,
  saleId,
  onSaleId,
}: {
  tenantId: string;
  orderId: string | null;
  saleId: string | null;
  onSaleId: (id: string | null) => void;
}) {
  const [catalog, setCatalog] = useState<SaleCatalog>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [sale, setSale] = useState<SaleProjection | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("pix");
  const [amount, setAmount] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [lookup, setLookup] = useState("");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const createRequest = useRef<{ key: string; id: string } | null>(null);
  const paymentRequest = useRef<{ key: string; id: string } | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setSale(null);
    setError("");
    void (async () => {
      try {
        if (saleId || orderId) {
          const result = await readSale({
            data: saleId
              ? { tenantId, source: "sale", saleId }
              : { tenantId, source: "order", orderId: orderId! },
          });
          if (!alive) return;
          if (!result.ok) setError(result.message);
          else if (!result.value && saleId) setError("Comanda não localizada.");
          else setSale(result.value);
        } else {
          const result = await loadSaleCatalog({ data: { tenantId } });
          if (!alive) return;
          if (!result.ok) setError(result.message);
          else setCatalog(result.value);
        }
      } catch {
        if (alive) setError("Não foi possível carregar a comanda.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [tenantId, orderId, saleId, revision]);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError("Não foi possível concluir. Confira o registro antes de tentar novamente.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function startSale() {
    if (!orderId && selected.length === 0) return;
    const key = JSON.stringify(orderId ?? [...selected].sort());
    if (createRequest.current?.key !== key)
      createRequest.current = { key, id: crypto.randomUUID() };
    const requestId = createRequest.current.id;
    void run(async () => {
      const result = await createSale({
        data: orderId
          ? { tenantId, source: "order", orderId, requestId }
          : { tenantId, source: "standalone", requestId, serviceIds: [...selected].sort() },
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onSaleId(result.value);
      createRequest.current = null;
    });
  }

  function receivePayment() {
    const cents = parsePaymentCents(amount);
    if (!sale || !confirmed || cents === null || cents > sale.balance_cents) return;
    const key = JSON.stringify([sale.id, method, cents]);
    if (paymentRequest.current?.key !== key)
      paymentRequest.current = { key, id: crypto.randomUUID() };
    const requestId = paymentRequest.current.id;
    void run(async () => {
      const result = await recordSalePayment({
        data: { tenantId, saleId: sale.id, requestId, method, amountCents: cents },
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      paymentRequest.current = null;
      setAmount("");
      setConfirmed(false);
      setRevision((value) => value + 1);
    });
  }

  const paymentCents = parsePaymentCents(amount);
  return (
    <section className="space-y-4">
      {loading && (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando comanda…
        </p>
      )}
      {error && (
        <div role="alert" className="space-y-2 rounded-xl border p-3 text-sm text-destructive">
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
      {!loading && !sale && !error && (
        <>
          {orderId ? (
            <p className="rounded-xl bg-brand-canvas p-4 text-sm">
              Criar a comanda com os serviços e valores contratados no atendimento.
            </p>
          ) : (
            <>
              <h2 className="text-lg font-medium">Serviços já realizados</h2>
              <p className="text-sm text-muted-foreground">
                Venda avulsa, sem criar outro atendimento para o veículo.
              </p>
              {catalog.map((item) => (
                <label
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl bg-brand-canvas p-3 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(item.id)}
                    disabled={busy}
                    onChange={(event) =>
                      setSelected((old) =>
                        event.target.checked
                          ? [...old, item.id]
                          : old.filter((id) => id !== item.id),
                      )
                    }
                  />
                  <span className="flex-1">{item.name}</span>
                  <span>{moneyLabel(item.price_cents)}</span>
                </label>
              ))}
              <p className="font-medium">
                Total:{" "}
                {moneyLabel(
                  catalog
                    .filter((item) => selected.includes(item.id))
                    .reduce((sum, item) => sum + item.price_cents, 0),
                )}
              </p>
            </>
          )}
          <Button
            className="w-full"
            disabled={busy || (!orderId && !selected.length)}
            onClick={startSale}
          >
            Criar comanda
          </Button>
        </>
      )}
      {!orderId && !loading && !sale && (
        <form
          className="space-y-2 rounded-xl border p-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (/^[0-9a-f-]{36}$/i.test(lookup)) onSaleId(lookup.trim());
          }}
        >
          <label className="block text-sm">
            Reabrir comanda pelo identificador
            <input
              className={field}
              value={lookup}
              onChange={(event) => setLookup(event.target.value)}
              maxLength={36}
            />
          </label>
          <Button
            type="submit"
            variant="outline"
            className="w-full"
            disabled={busy || lookup.length !== 36}
          >
            Consultar
          </Button>
          {saleId && (
            <Button type="button" variant="ghost" className="w-full" onClick={() => onSaleId(null)}>
              Voltar à nova venda
            </Button>
          )}
        </form>
      )}
      {sale && (
        <>
          <div className="space-y-3 rounded-3xl bg-brand-midnight p-5 text-white">
            <p className="text-sm text-brand-ice">Total da comanda</p>
            <h2 className="text-3xl font-medium">{moneyLabel(sale.total_cents)}</h2>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/20 p-3">
              <div>
                <p className="text-xs text-brand-ice">Recebido líquido</p>
                <p className="text-lg text-brand-mint">{moneyLabel(sale.paid_cents)}</p>
              </div>
              <div>
                <p className="text-xs text-brand-ice">Em aberto</p>
                <p className="text-lg">{moneyLabel(sale.balance_cents)}</p>
              </div>
            </div>
            <p className="text-sm">
              {sale.status === "voided"
                ? "Comanda cancelada"
                : sale.total_cents === 0
                  ? "Sem cobrança"
                  : sale.balance_cents === 0
                    ? "Pagamento registrado"
                    : sale.paid_cents > 0
                      ? "Pagamento parcial"
                      : "Aguardando pagamento"}
            </p>
          </div>
          <div className="space-y-2 rounded-2xl bg-brand-canvas p-4">
            <h3 className="font-medium">Serviços</h3>
            {sale.items.map((item, i) => (
              <div key={i} className="flex justify-between gap-2 text-sm">
                <span>
                  {item.name} × {item.quantity}
                </span>
                <span>{moneyLabel(item.unit_price_cents * item.quantity)}</span>
              </div>
            ))}
          </div>
          {sale.status === "open" && sale.balance_cents > 0 && (
            <div className="space-y-3 rounded-2xl border p-4">
              <h3 className="font-medium">Registrar recebimento</h3>
              <p className="text-xs text-muted-foreground">
                Apenas registre pagamentos já recebidos. Não gera Pix, débito ou cobrança online.
              </p>
              <label className="block text-sm">
                Forma de pagamento
                <select
                  className={field}
                  value={method}
                  disabled={busy}
                  onChange={(event) => {
                    const parsed = paymentMethod.safeParse(event.target.value);
                    if (parsed.success) setMethod(parsed.data);
                    setConfirmed(false);
                  }}
                >
                  {Object.entries(paymentLabels).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Valor recebido (R$)
                <input
                  className={field}
                  inputMode="decimal"
                  value={amount}
                  disabled={busy}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setConfirmed(false);
                  }}
                />
              </label>
              <Button
                variant="outline"
                className="w-full"
                disabled={busy}
                onClick={() => {
                  setAmount((sale.balance_cents / 100).toFixed(2).replace(".", ","));
                  setConfirmed(false);
                }}
              >
                Preencher saldo total
              </Button>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={busy}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />{" "}
                Confirmei o recebimento fora da Symgo.
              </label>
              <Button
                className="w-full"
                disabled={
                  busy || !confirmed || paymentCents === null || paymentCents > sale.balance_cents
                }
                onClick={receivePayment}
              >
                Registrar recebimento
              </Button>
            </div>
          )}
          <div className="space-y-2 rounded-2xl bg-brand-canvas p-4">
            <h3 className="font-medium">Histórico de recebimentos</h3>
            {sale.payments.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhum recebimento registrado.</p>
            )}
            {sale.payments.map((payment) => (
              <div key={payment.id} className="flex justify-between gap-2 text-sm">
                <span>
                  {paymentLabels[payment.method]} ·{" "}
                  {payment.kind === "receipt" ? "Recebimento" : "Estorno registrado"}
                </span>
                <span>
                  {payment.kind === "reversal" ? "−" : ""}
                  {moneyLabel(payment.amount_cents)}
                </span>
              </div>
            ))}
          </div>
          <p className="break-all text-xs text-muted-foreground">
            Identificador da comanda: {sale.id}
          </p>
          <Button
            variant="outline"
            className="w-full"
            disabled={busy}
            onClick={() => setRevision((value) => value + 1)}
          >
            Atualizar comanda
          </Button>
          {!orderId && (
            <Button
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => {
                onSaleId(null);
                setSelected([]);
                setAmount("");
                setConfirmed(false);
              }}
            >
              Nova venda avulsa
            </Button>
          )}
        </>
      )}
    </section>
  );
}
