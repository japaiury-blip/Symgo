import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  addFinanceEntry,
  loadFinanceMonth,
  reverseFinanceEntry,
} from "@/features/agenda/application/agenda-actions";
import { moneyLabel } from "@/features/agenda/domain/agenda-input";
import { parsePaymentCents } from "@/features/sales/domain/sale-input";
import {
  categoryLabels,
  financeCategory,
  shiftMonth,
  type FinanceCategory,
  type FinanceDirection,
  type FinanceMonth,
} from "../domain/finance-input";

const field = "min-h-12 w-full rounded-xl border border-input bg-card px-3 text-base";

export function FinancePanel({ tenantId }: { tenantId: string }) {
  const [month, setMonth] = useState<string | undefined>();
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<FinanceMonth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [direction, setDirection] = useState<FinanceDirection | null>(null);
  const [category, setCategory] = useState<FinanceCategory>("other");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("");
  const [target, setTarget] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const request = useRef<{ key: string; id: string } | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setReport(null);
    setError("");
    void loadFinanceMonth({ data: { tenantId, offset, ...(month ? { month } : {}) } })
      .then((result) => {
        if (!alive) return;
        if (result.ok) setReport(result.value);
        else setError(result.message);
      })
      .catch(() => {
        if (alive) setError("Não foi possível carregar o financeiro.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [tenantId, month, offset, revision]);

  function navigate(next: string, nextOffset = 0) {
    setDirection(null);
    setTarget(null);
    setMonth(next);
    setOffset(nextOffset);
    setReport(null);
    setLoading(true);
    if (month === next && offset === nextOffset) setRevision((v) => v + 1);
  }

  function openEntry(value: FinanceDirection) {
    if (!report) return;
    setDirection(value);
    setTarget(null);
    setCategory(value === "income" ? "other_income" : "other");
    setDescription("");
    setAmount("");
    setDay(report.today);
  }

  async function submit() {
    if (pending.current || !report) return;
    const cents = parsePaymentCents(amount);
    if (
      target
        ? reason.trim().length < 3
        : !direction ||
          cents === null ||
          description.trim().length < 3 ||
          !day ||
          day > report.today
    ) {
      setError("Confira a descrição, o valor e a data do lançamento.");
      return;
    }
    const key = JSON.stringify(
      target ? [target, reason.trim()] : [direction, category, description.trim(), cents, day],
    );
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    const requestId = request.current.id;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const result = target
        ? await reverseFinanceEntry({ data: { tenantId, requestId, entryId: target, reason } })
        : await addFinanceEntry({
            data: {
              tenantId,
              requestId,
              direction: direction!,
              category,
              description,
              amountCents: cents!,
              day,
            },
          });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      request.current = null;
      setDirection(null);
      setTarget(null);
      setMonth(target ? report.today.slice(0, 7) + "-01" : day.slice(0, 7) + "-01");
      setOffset(0);
      setRevision((v) => v + 1);
    } catch {
      setError("Confira as movimentações antes de repetir o lançamento.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      {error && (
        <div role="alert" className="space-y-2 rounded-xl border p-3 text-sm text-destructive">
          <p>{error}</p>
          <Button variant="outline" disabled={busy} onClick={() => setRevision((v) => v + 1)}>
            Atualizar
          </Button>
        </div>
      )}
      {loading && <p role="status">Carregando financeiro…</p>}
      {report && !loading && (
        <>
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="outline"
              disabled={busy || report.month <= "2000-01-01"}
              onClick={() => navigate(shiftMonth(report.month, -1))}
            >
              Anterior
            </Button>
            <p className="text-sm font-medium">
              {new Intl.DateTimeFormat("pt-BR", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              }).format(new Date(report.month + "T12:00:00Z"))}
            </p>
            <Button
              variant="outline"
              disabled={busy || report.month.slice(0, 7) >= report.today.slice(0, 7)}
              onClick={() => navigate(shiftMonth(report.month, 1))}
            >
              Próximo
            </Button>
          </div>
          <div className="space-y-4 rounded-3xl bg-brand-midnight p-5 text-white">
            <p className="text-sm text-brand-ice">Resultado do período</p>
            <h2 className="text-3xl font-medium">{moneyLabel(report.result_cents)}</h2>
            <div className="grid grid-cols-2 gap-3 border-t border-white/20 pt-3">
              <div>
                <p className="text-xs text-brand-ice">Entradas</p>
                <p className="text-lg text-brand-mint">{moneyLabel(report.income_cents)}</p>
              </div>
              <div>
                <p className="text-xs text-brand-ice">Saídas</p>
                <p className="text-lg">{moneyLabel(report.expense_cents)}</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button disabled={busy} onClick={() => openEntry("income")}>
              Nova entrada
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => openEntry("expense")}>
              Nova saída
            </Button>
          </div>
          {(direction || target) && (
            <form
              className="space-y-3 rounded-2xl border p-4"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <h3 className="font-medium">
                {target
                  ? "Corrigir lançamento"
                  : direction === "income"
                    ? "Nova entrada"
                    : "Nova saída"}
              </h3>
              {target ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    A correção gera uma movimentação compensatória na data de hoje.
                  </p>
                  <label className="block text-sm">
                    Motivo
                    <input
                      className={field}
                      value={reason}
                      maxLength={160}
                      disabled={busy}
                      onChange={(event) => setReason(event.target.value)}
                      required
                    />
                  </label>
                </>
              ) : (
                <>
                  {direction === "income" && (
                    <p className="text-sm text-muted-foreground">
                      Apenas outras receitas. Vendas recebidas entram automaticamente.
                    </p>
                  )}
                  <label className="block text-sm">
                    Descrição
                    <input
                      className={field}
                      value={description}
                      maxLength={160}
                      disabled={busy}
                      onChange={(event) => setDescription(event.target.value)}
                      required
                    />
                  </label>
                  <label className="block text-sm">
                    Valor (R$)
                    <input
                      className={field}
                      inputMode="decimal"
                      value={amount}
                      disabled={busy}
                      onChange={(event) => setAmount(event.target.value)}
                      required
                    />
                  </label>
                  <label className="block text-sm">
                    Categoria
                    <select
                      className={field}
                      value={category}
                      disabled={busy}
                      onChange={(event) => {
                        const value = financeCategory.safeParse(event.target.value);
                        if (value.success) setCategory(value.data);
                      }}
                    >
                      {Object.entries(categoryLabels)
                        .filter(([key]) =>
                          direction === "income" ? key === "other_income" : key !== "other_income",
                        )
                        .map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    Data
                    <input
                      className={field}
                      type="date"
                      value={day}
                      min="2000-01-01"
                      max={report.today}
                      disabled={busy}
                      onChange={(event) => setDay(event.target.value)}
                      required
                    />
                  </label>
                </>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Salvando…" : "Confirmar lançamento"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                disabled={busy}
                onClick={() => {
                  setDirection(null);
                  setTarget(null);
                }}
              >
                Voltar
              </Button>
            </form>
          )}
          <h3 className="text-lg font-medium">Movimentações</h3>
          {report.movements.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma movimentação nesta página.</p>
          )}
          {report.movements.map((entry) => {
            const impact = entry.direction === "income" ? entry.signed_cents : -entry.signed_cents;
            return (
              <div key={entry.source + entry.id} className="space-y-2 rounded-xl border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">{entry.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {entry.entry_day.split("-").reverse().join("/")} ·{" "}
                      {entry.is_reversal
                        ? "Correção"
                        : entry.direction === "income"
                          ? "Entrada"
                          : "Saída"}
                    </p>
                  </div>
                  <span className={impact >= 0 ? "text-sm text-emerald-700" : "text-sm"}>
                    {impact >= 0 ? "+" : "−"} {moneyLabel(Math.abs(impact))}
                  </span>
                </div>
                {entry.can_reverse && (
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setDirection(null);
                      setReason("");
                      setTarget(entry.id);
                    }}
                  >
                    Corrigir
                  </Button>
                )}
              </div>
            );
          })}
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              disabled={busy || offset === 0}
              onClick={() => navigate(report.month, Math.max(0, offset - 30))}
            >
              Página anterior
            </Button>
            <Button
              variant="outline"
              disabled={busy || !report.has_more}
              onClick={() => navigate(report.month, offset + 30)}
            >
              Mais registros
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Resultado = entradas líquidas menos saídas líquidas. Não é lucro contábil.
          </p>
        </>
      )}
    </section>
  );
}
