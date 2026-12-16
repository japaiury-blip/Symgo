import type { ReactNode } from "react";

type MetricTileProps = {
  label: string;
  value: ReactNode;
  detail?: string;
};

export function MetricTile({ label, value, detail }: MetricTileProps) {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-2 break-words text-2xl font-normal tracking-tight tabular-nums">{value}</dd>
      {detail && <dd className="mt-1 text-xs text-muted-foreground">{detail}</dd>}
    </div>
  );
}
