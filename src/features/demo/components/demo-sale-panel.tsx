import { useState } from "react";
import { Button } from "@/components/ui/button";
import { moneyLabel, type AppointmentItem } from "@/features/agenda/domain/agenda-input";
import {
  parsePaymentCents,
  paymentLabels,
  paymentMethod,
  type PaymentMethod,
  type SaleCatalog,
} from "@/features/sales/domain/sale-input";

export function DemoSalePanel({
  services,
  order,
}: {
  services: SaleCatalog;
  order: AppointmentItem | null;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [opened, setOpened] = useState(false);
  const [paid, setPaid] = useState<{ amount: number; method: PaymentMethod }[]>([]);
  const [method, setMethod] = useState<PaymentMethod>("pix");
  const [amount, setAmount] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const total =
    order?.price_cents ??
    services
      .filter((item) => selected.includes(item.id))
      .reduce((sum, item) => sum + item.price_cents, 0);
  const received = paid.reduce((sum, item) => sum + item.amount, 0);
  const balance = total - received;
  const cents = parsePaymentCents(amount);
  return (
    <section className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Demonstração. Nenhum pagamento real é realizado.
      </p>
      {order && (
        <div className="rounded-2xl bg-brand-canvas p-4">
          <p className="font-medium">{order.vehicle}</p>
          <p className="text-sm">{order.service}</p>
        </div>
      )}
      {!order && !opened && (
        <div className="space-y-2">
          <h2 className="text-lg font-medium">Serviços realizados</h2>
          {services.map((item) => (
            <label
              key={item.id}
              className="flex items-center gap-3 rounded-xl bg-brand-canvas p-3 text-sm"
            >
              <input
                type="checkbox"
                checked={selected.includes(item.id)}
                onChange={(event) =>
                  setSelected((old) =>
                    event.target.checked ? [...old, item.id] : old.filter((id) => id !== item.id),
                  )
                }
              />
              <span className="flex-1">{item.name}</span>
              <span>{moneyLabel(item.price_cents)}</span>
            </label>
          ))}
        </div>
      )}
      <div className="space-y-3 rounded-3xl bg-brand-midnight p-5 text-white">
        <p className="text-sm text-brand-ice">Total da comanda</p>
        <h2 className="text-3xl font-medium">{moneyLabel(total)}</h2>
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/20 p-3">
          <div>
            <p className="text-xs text-brand-ice">Recebido</p>
            <p className="text-lg text-brand-mint">{moneyLabel(received)}</p>
          </div>
          <div>
            <p className="text-xs text-brand-ice">Em aberto</p>
            <p className="text-lg">{moneyLabel(balance)}</p>
          </div>
        </div>
      </div>
      {!opened ? (
        <Button
          className="w-full"
          disabled={!order && !selected.length}
          onClick={() => setOpened(true)}
        >
          Criar comanda
        </Button>
      ) : (
        <>
          {balance > 0 ? (
            <div className="space-y-3 rounded-2xl border p-4">
              <label className="block text-sm">
                Forma de pagamento
                <select
                  className="min-h-12 w-full rounded-xl border bg-card px-3"
                  value={method}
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
                  className="min-h-12 w-full rounded-xl border bg-card px-3"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setConfirmed(false);
                  }}
                />
              </label>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setAmount((balance / 100).toFixed(2).replace(".", ","));
                  setConfirmed(false);
                }}
              >
                Preencher saldo total
              </Button>
              <label className="flex gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />{" "}
                Simular confirmação do recebimento
              </label>
              <Button
                className="w-full"
                disabled={!confirmed || cents === null || cents > balance}
                onClick={() => {
                  if (cents !== null && cents <= balance && confirmed) {
                    setPaid((old) => [...old, { method, amount: cents }]);
                    setAmount("");
                    setConfirmed(false);
                  }
                }}
              >
                Registrar recebimento de exemplo
              </Button>
            </div>
          ) : (
            <p role="status" className="rounded-xl bg-brand-canvas p-3 text-sm">
              Comanda quitada na demonstração.
            </p>
          )}
          {paid.map((item, i) => (
            <div key={i} className="flex justify-between rounded-xl bg-brand-canvas p-3 text-sm">
              <span>{paymentLabels[item.method]}</span>
              <span>{moneyLabel(item.amount)}</span>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
