import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  attendanceMode,
  serviceAttendanceMode,
  type AttendanceMode,
  type ServiceAttendanceMode,
} from "@/features/agenda/domain/agenda-input";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import {
  operationInput,
  priceCents,
  timeMinutes,
  type OperationInput,
} from "../domain/operation-input";

const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const field = "min-h-11 min-w-0 w-full rounded-xl border border-input bg-card px-3 text-base";

type Props = {
  tenantId: string;
  step: "hours" | "services";
  attendanceMode?: AttendanceMode;
  busy: boolean;
  error: string;
  onSubmit: (data: OperationInput) => void;
  onSignOut: () => void;
};

export function OperationSetup({
  tenantId,
  step,
  attendanceMode: savedMode,
  busy,
  error,
  onSubmit,
  onSignOut,
}: Props) {
  const [days, setDays] = useState(
    weekdays.map((_, weekday) => ({
      weekday,
      enabled: weekday > 0,
      open: "08:00",
      close: "18:00",
    })),
  );
  const [capacity, setCapacity] = useState("1");
  const [mode, setMode] = useState<AttendanceMode>(savedMode ?? "hybrid");
  const [rows, setRows] = useState([
    {
      id: 1,
      name: "",
      price: "",
      duration: "60",
      cycle: "",
      mode: "inherit" as ServiceAttendanceMode,
    },
  ]);
  const [nextId, setNextId] = useState(2);
  const [validation, setValidation] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const parsed = operationInput.safeParse({
      tenantId,
      step,
      payload:
        step === "hours"
          ? {
              capacity: Number(capacity),
              attendance_mode: mode,
              days: days
                .filter((day) => day.enabled)
                .map((day) => ({
                  weekday: day.weekday,
                  opens_minute: timeMinutes(day.open),
                  closes_minute: timeMinutes(day.close),
                })),
            }
          : {
              services: rows.map((row) => ({
                name: row.name,
                price_cents: priceCents(row.price),
                duration_minutes: Number(row.duration),
                return_days: row.cycle.trim() ? Number(row.cycle) : null,
                attendance_mode: row.mode,
              })),
            },
    });
    if (!parsed.success) {
      setValidation("Confira os campos, horários e valores antes de continuar.");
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
          <span className="text-xs text-muted-foreground">
            Etapa {step === "hours" ? 2 : 3} de 5
          </span>
        </header>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div
            className={
              step === "hours"
                ? "h-full w-2/5 rounded-full bg-brand-midnight"
                : "h-full w-3/5 rounded-full bg-brand-midnight"
            }
          />
        </div>
        <h1 className="text-3xl font-normal tracking-tight">
          {step === "hours" ? "Sua operação" : "Seus serviços"}
        </h1>
        <form onSubmit={submit} className="space-y-5">
          <fieldset disabled={busy} className="space-y-4">
            {step === "hours" ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Ajuste os dias e horários sugeridos para o seu negócio.
                </p>
                <label className="flex flex-col gap-2 text-sm">
                  Como você atende?
                  <select
                    className={field}
                    value={mode}
                    onChange={(event) => {
                      const parsed = attendanceMode.safeParse(event.target.value);
                      if (parsed.success) setMode(parsed.data);
                    }}
                  >
                    <option value="hybrid">Híbrido: chegada e agendamento</option>
                    <option value="queue">Ordem de chegada</option>
                    <option value="booking">Somente agendamento</option>
                  </select>
                </label>
                {days.map((day) => (
                  <div
                    key={day.weekday}
                    className="grid grid-cols-[4rem_1fr_1fr] items-center gap-2"
                  >
                    <label className="flex min-h-11 items-center gap-1 text-sm">
                      <input
                        type="checkbox"
                        checked={day.enabled}
                        onChange={(event) =>
                          setDays((old) =>
                            old.map((item) =>
                              item.weekday === day.weekday
                                ? { ...item, enabled: event.target.checked }
                                : item,
                            ),
                          )
                        }
                      />
                      {weekdays[day.weekday]}
                    </label>
                    <input
                      aria-label={`Abertura ${weekdays[day.weekday]}`}
                      type="time"
                      className={field}
                      disabled={!day.enabled}
                      required={day.enabled}
                      value={day.open}
                      onChange={(event) =>
                        setDays((old) =>
                          old.map((item) =>
                            item.weekday === day.weekday
                              ? { ...item, open: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                    <input
                      aria-label={`Fechamento ${weekdays[day.weekday]}`}
                      type="time"
                      className={field}
                      disabled={!day.enabled}
                      required={day.enabled}
                      value={day.close}
                      onChange={(event) =>
                        setDays((old) =>
                          old.map((item) =>
                            item.weekday === day.weekday
                              ? { ...item, close: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
                <label className="flex flex-col gap-2 text-sm">
                  Veículos atendidos simultaneamente
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    className={field}
                    value={capacity}
                    onChange={(event) => setCapacity(event.target.value)}
                  />
                </label>
              </>
            ) : (
              <>
                {rows.map((row, index) => (
                  <section
                    key={row.id}
                    className="space-y-3 rounded-2xl border border-border bg-card p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-medium">Serviço {index + 1}</h2>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={rows.length === 1}
                        aria-label={`Remover serviço ${index + 1}`}
                        onClick={() => setRows((old) => old.filter((item) => item.id !== row.id))}
                      >
                        <Trash2 size={18} />
                      </Button>
                    </div>
                    {(
                      [
                        { key: "name", label: "Nome", type: "text" },
                        { key: "price", label: "Preço (R$)", type: "text" },
                        { key: "duration", label: "Duração (min)", type: "number" },
                        {
                          key: "cycle",
                          label: "Retorno sugerido (dias, opcional)",
                          type: "number",
                        },
                      ] as const
                    ).map((item) => (
                      <label key={item.key} className="flex flex-col gap-1 text-sm">
                        {item.label}
                        <input
                          className={field}
                          type={item.type}
                          inputMode={item.key === "price" ? "decimal" : undefined}
                          required={item.key !== "cycle"}
                          value={row[item.key]}
                          onChange={(event) =>
                            setRows((old) =>
                              old.map((current) =>
                                current.id === row.id
                                  ? { ...current, [item.key]: event.target.value }
                                  : current,
                              ),
                            )
                          }
                        />
                      </label>
                    ))}
                    <label className="flex flex-col gap-1 text-sm">
                      Modelo do serviço
                      <select
                        className={field}
                        value={row.mode}
                        onChange={(event) => {
                          const parsed = serviceAttendanceMode.safeParse(event.target.value);
                          if (parsed.success)
                            setRows((old) =>
                              old.map((current) =>
                                current.id === row.id ? { ...current, mode: parsed.data } : current,
                              ),
                            );
                        }}
                      >
                        <option value="inherit">Mesmo do estabelecimento</option>
                        {mode !== "booking" && <option value="queue">Ordem de chegada</option>}
                        {mode !== "queue" && <option value="booking">Somente agendamento</option>}
                      </select>
                    </label>
                  </section>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={rows.length >= 20}
                  onClick={() => {
                    setRows((old) => [
                      ...old,
                      {
                        id: nextId,
                        name: "",
                        price: "",
                        duration: "60",
                        cycle: "",
                        mode: "inherit",
                      },
                    ]);
                    setNextId((old) => old + 1);
                  }}
                >
                  <Plus size={18} /> Adicionar serviço
                </Button>
              </>
            )}
            {(validation || error) && (
              <p role="alert" className="text-sm text-destructive">
                {validation || error}
              </p>
            )}
            <Button type="submit" className="h-14 w-full" disabled={busy}>
              {busy ? "Salvando…" : "Continuar"}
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
