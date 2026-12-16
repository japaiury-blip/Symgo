import { useId, useState } from "react";
import { ArrowUpRight, Eye, EyeOff } from "lucide-react";

export type RevenueSummary = {
  monthly: string;
  today: string;
  vehicles: string;
  comparison: string | null;
};

export function RevenueCard({ summary }: { summary: RevenueSummary | null }) {
  const [visible, setVisible] = useState(true);
  const id = useId();
  const display = (value: string | undefined) => (visible ? (value ?? "—") : "••••••");

  return (
    <section className="symgo-revenue-card" aria-label="Resumo do faturamento">
      <svg
        className="symgo-revenue-art"
        viewBox="0 0 340 205"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={id + "-accent"}>
            <stop stopColor="#A9CDEF" />
            <stop offset="1" stopColor="#A6E5D2" />
          </linearGradient>
          <linearGradient id={id + "-fade"} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#80BBD3" stopOpacity=".75" />
            <stop offset="1" stopColor="#A6E5D2" stopOpacity=".12" />
          </linearGradient>
        </defs>
        <path
          d="M-25 83C76 95 96 179 35 230H-25Z"
          fill={`url(#${id}-fade)`}
        />
        <path
          d="M75 215L355 147V225Z"
          fill={`url(#${id}-accent)`}
          opacity=".75"
        />
        <path
          d="M264 -25C300 35 243 33 216 36C184 40 211 71 242 53S291 44 287 70S259 112 280 118S294 54 331 65S351 107 366 111"
          fill="none"
          stroke={`url(#${id}-accent)`}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </svg>
      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-normal text-white/80">Faturamento do mês</h3>
          <button
            type="button"
            className="grid size-11 shrink-0 place-items-center rounded-full text-white/90"
            aria-label={visible ? "Ocultar valores" : "Mostrar valores"}
            aria-pressed={!visible}
            onClick={() => setVisible((value) => !value)}
          >
            {visible ? <Eye size={21} strokeWidth={1.5} /> : <EyeOff size={21} strokeWidth={1.5} />}
          </button>
        </div>
        <p className="symgo-revenue-total tabular-nums" aria-live="polite">
          {display(summary?.monthly)}
        </p>
        {summary?.comparison && (
          <p className="mt-2 flex items-center gap-1 text-xs text-brand-mint">
            <ArrowUpRight size={15} aria-hidden="true" />
            {visible ? summary.comparison : "••• em relação ao mês anterior"}
          </p>
        )}
        <div className="symgo-revenue-glass">
          <div className="min-w-0">
            <p className="text-xs text-white/85">Hoje</p>
            <p className="mt-1 text-lg font-medium tabular-nums">{display(summary?.today)}</p>
          </div>
          <div className="min-w-0 border-l border-white/20 pl-3">
            <p className="text-xs text-white/85">Veículos atendidos</p>
            <p className="mt-1 text-lg font-medium tabular-nums">{summary?.vehicles ?? "—"}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
