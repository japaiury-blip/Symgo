import { cn } from "@/lib/utils";

type BrandMarkProps = { className?: string };

// Text-only until the approved mark and its production assets are versioned.
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span className={cn("text-3xl font-light tracking-[-0.07em]", className)} aria-label="Symgo">
      symgo
      <span className="text-brand-mint" aria-hidden="true">
        .
      </span>
    </span>
  );
}
