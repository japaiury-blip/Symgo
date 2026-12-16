import { AlertCircle, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";

type FeedbackStateProps = {
  kind: "empty" | "error";
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
};

export function FeedbackState({ kind, title, description, action }: FeedbackStateProps) {
  const Icon = kind === "error" ? AlertCircle : Inbox;
  return (
    <section
      role={kind === "error" ? "alert" : undefined}
      className="rounded-2xl border border-border bg-card p-6 text-center"
    >
      <Icon
        className="mx-auto mb-3 text-muted-foreground"
        size={28}
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <h2 className="text-lg font-medium">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      {action && (
        <Button type="button" className="mt-4" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </section>
  );
}
