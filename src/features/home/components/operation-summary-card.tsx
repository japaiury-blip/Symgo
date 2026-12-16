import { useId } from "react";

export type OperationSummary = {
  total: number;
  expected: number;
  inService: number;
  ready: number;
};

export function OperationSummaryCard({ summary }: { summary: OperationSummary | null }) {
  const id = useId();
  const count = (value: number | undefined) =>
    value === undefined ? "—" : `${value} ${value === 1 ? "veículo" : "veículos"}`;

  return (
    <section className="symgo-revenue-card symgo-operation-summary" aria-label="Resumo da operação">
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
        <path d="M-25 83C76 95 96 179 35 230H-25Z" fill={`url(#${id}-fade)`} />
        <path d="M75 215L355 147V225Z" fill={`url(#${id}-accent)`} opacity=".75" />
        <path
          d="M264 -25C300 35 243 33 216 36C184 40 211 71 242 53S291 44 287 70S259 112 280 118S294 54 331 65S351 107 366 111"
          fill="none"
          stroke={`url(#${id}-accent)`}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </svg>
      <div className="relative z-10">
        <h3 className="text-sm font-normal text-white/80">Atendimentos de hoje</h3>
        <p className="symgo-revenue-total mt-2 tabular-nums">{count(summary?.total)}</p>
        <p className="mt-2 text-sm text-brand-mint">
          {summary ? `${summary.expected} atendimentos previstos` : "Resumo ainda indisponível"}
        </p>
        <div className="symgo-revenue-glass">
          <div className="min-w-0">
            <p className="text-xs text-white/85">Em serviço</p>
            <p className="mt-1 text-lg font-normal tabular-nums">{count(summary?.inService)}</p>
          </div>
          <div className="min-w-0 border-l border-white/20 pl-3">
            <p className="text-xs text-white/85">Prontos para retirada</p>
            <p className="mt-1 text-lg font-normal tabular-nums">{count(summary?.ready)}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
