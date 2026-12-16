import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6 text-foreground">
      <section className="max-w-sm space-y-4 text-center">
        <p className="text-4xl font-light tracking-tight">symgo.</p>
        <h1 className="text-xl font-normal">Gestão que gera crescimento.</h1>
        <p className="text-sm text-muted-foreground">
          Ambiente de desenvolvimento. Os módulos comerciais ainda não estão disponíveis.
        </p>
      </section>
    </main>
  );
}
