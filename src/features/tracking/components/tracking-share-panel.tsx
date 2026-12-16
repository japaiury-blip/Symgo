import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Link2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  issueTrackingLink,
  revokeTrackingLink,
} from "@/features/agenda/application/agenda-actions";
import type { AppointmentItem } from "@/features/agenda/domain/agenda-input";
import { trackingMessage, trackingWhatsApp, type TrackingShare } from "../domain/tracking-input";

export function TrackingSharePanel({
  tenantId,
  item,
  share,
  setShare,
}: {
  tenantId: string;
  item: AppointmentItem;
  share: TrackingShare | null;
  setShare: (value: TrackingShare | null) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const subject = { tenantId, subjectId: item.id };
  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice("");
    try {
      await action();
    } catch {
      setNotice("Não foi possível concluir. Tente novamente.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const message = share ? trackingMessage(item.operation_status, item.vehicle, share.url) : "";
  const whatsapp = share?.phone ? trackingWhatsApp(share.phone, message) : null;
  return (
    <details className="space-y-3 rounded-xl border p-3">
      <summary className="cursor-pointer text-sm font-medium">Acompanhamento do cliente</summary>
      <p className="text-xs text-muted-foreground">
        Quem receber o link poderá ver este atendimento. Gerar outro link invalida o anterior.
      </p>
      {item.operation_status !== "delivered" && item.operation_status !== "cancelled" && (
        <Button
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={() => {
            if (!confirm) {
              setConfirm(true);
              return;
            }
            void run(async () => {
              const result = await issueTrackingLink({ data: subject });
              if (!result.ok) {
                setNotice(result.message);
                return;
              }
              setShare(result.value);
              setConfirm(false);
              setNotice("Novo link gerado.");
            });
          }}
        >
          <Link2 size={18} />{" "}
          {confirm
            ? "Confirmar geração de novo link"
            : share
              ? "Gerar outro link"
              : "Gerar link individual"}
        </Button>
      )}
      {share && (
        <div className="space-y-2">
          <div className="flex flex-col items-center gap-2 rounded-xl bg-white p-3 text-[#101518]">
            <QRCodeSVG
              value={share.url}
              size={208}
              level="M"
              marginSize={4}
              title="QR Code do acompanhamento individual"
            />
            <p className="text-center text-xs">O cliente pode escanear para acompanhar.</p>
          </div>
          <p className="break-all rounded-lg bg-muted p-2 text-xs">{share.url}</p>
          <p className="text-xs text-muted-foreground">
            Válido até {new Date(share.expiresAt).toLocaleDateString("pt-BR")}.
          </p>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              void navigator.clipboard.writeText(share.url).then(
                () => setNotice("Link copiado."),
                () => setNotice("Selecione o endereço para copiar."),
              );
            }}
          >
            <Copy size={18} /> Copiar link
          </Button>
          {whatsapp ? (
            <a
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-midnight px-3 text-sm font-medium text-white"
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
            >
              <MessageCircle size={18} /> Abrir WhatsApp
            </a>
          ) : (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                void navigator.clipboard.writeText(message).then(
                  () => setNotice("Mensagem copiada."),
                  () => setNotice("Não foi possível copiar."),
                );
              }}
            >
              Copiar mensagem
            </Button>
          )}
          <p className="text-xs text-muted-foreground">O envio deve ser confirmado no WhatsApp.</p>
        </div>
      )}
      <Button
        variant="ghost"
        className="w-full"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const result = await revokeTrackingLink({ data: subject });
            if (!result.ok) {
              setNotice(result.message);
              return;
            }
            setShare(null);
            setConfirm(false);
            setNotice("Acesso ao link revogado.");
          })
        }
      >
        Revogar acesso
      </Button>
      {notice && (
        <p role="status" className="text-xs">
          {notice}
        </p>
      )}
    </details>
  );
}
