import { z } from "zod";
import { operationState, type OperationState } from "@/features/agenda/domain/agenda-input";

export const trackingSubject = z.object({
  tenantId: z.string().uuid(),
  subjectId: z.string().uuid(),
});
export const trackingToken = z.string().regex(/^[0-9a-f]{64}$/);
export const trackingReadInput = z.object({ token: trackingToken });
export const trackingIssueResult = z.object({
  expires_at: z.string(),
  phone: z
    .string()
    .regex(/^55[1-9][0-9]{9,10}$/)
    .nullable(),
  state: operationState,
});
export const trackingProjection = z.object({
  business: z.string(),
  vehicle: z.string(),
  plate_masked: z.string(),
  state: operationState,
  updated_at: z.string(),
  timezone: z.string(),
  scheduled_at: z.string().nullable(),
  items: z
    .array(
      z.object({
        name: z.string(),
        price_cents: z.number().int().nonnegative(),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(20),
});
export type TrackingProjection = z.infer<typeof trackingProjection>;
export type TrackingShare = { url: string; phone: string | null; expiresAt: string };

export function trackingMessage(state: OperationState, vehicle: string, url: string) {
  const message: Record<OperationState, string> = {
    scheduled: "Seu atendimento foi agendado.",
    received: "Recebemos seu veículo. Acompanhe o atendimento.",
    in_service: "Já iniciamos o serviço no seu veículo.",
    finishing: "Seu veículo está na etapa de acabamento.",
    ready: "Seu veículo está pronto para retirada!",
    delivered: "Seu veículo foi entregue. Obrigado pela preferência!",
    cancelled: "Seu atendimento foi cancelado. Entre em contato com o estabelecimento.",
  };
  return `Olá! ${message[state]}\nVeículo: ${vehicle}\nAcompanhe pelo seu link individual:\n${url}`;
}
export function trackingWhatsApp(phone: string, message: string) {
  if (!/^55[1-9][0-9]{9,10}$/.test(phone)) return null;
  return "https://wa.me/" + phone + "?text=" + encodeURIComponent(message);
}
