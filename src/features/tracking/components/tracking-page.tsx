import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { readTrackingLink } from "@/features/agenda/application/agenda-actions";
import { trackingToken, type TrackingProjection } from "../domain/tracking-input";
import { TrackingView } from "./tracking-view";

export function TrackingPage() {
  const [data, setData] = useState<TrackingProjection | null>(null);
  const [notice, setNotice] = useState("Carregando atendimento…");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const token = trackingToken.safeParse(window.location.hash.slice(1));
    if (!token.success) {
      setNotice("Link indisponível. Solicite um novo link ao estabelecimento.");
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function refresh() {
      if (!alive) return;
      if (document.visibilityState === "hidden") {
        timer = setTimeout(refresh, 20000);
        return;
      }
      try {
        const result = await readTrackingLink({ data: { token: token.data! } });
        if (!alive) return;
        if (!result.ok) {
          setData(null);
          setNotice(result.message);
          return;
        }
        setData(result.value);
        setNotice("");
      } catch {
        if (alive) {
          setData(null);
          setNotice("Não foi possível atualizar. Verifique sua conexão.");
        }
      }
      if (alive) timer = setTimeout(refresh, 20000);
    }
    void refresh();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [revision]);
  return (
    <main className="mx-auto min-h-dvh max-w-md space-y-4 bg-background p-5">
      {data ? (
        <TrackingView data={data} />
      ) : (
        <p role="status" className="rounded-2xl bg-muted p-4 text-sm">
          {notice}
        </p>
      )}
      <Button
        variant="outline"
        className="w-full"
        onClick={() => setRevision((value) => value + 1)}
      >
        Atualizar acompanhamento
      </Button>
    </main>
  );
}
