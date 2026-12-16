import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type AppShellProps = {
  children: ReactNode;
  navigation?: ReactNode;
  className?: string;
};

export function AppShell({ children, navigation, className }: AppShellProps) {
  return (
    <div className="symgo-shell">
      <main className={cn("symgo-content", navigation && "symgo-content-with-nav", className)}>
        {children}
      </main>
      {navigation}
    </div>
  );
}
