import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import {
  createAuthClient,
  noStoreAuth,
  recoveryUser,
  requireAuthOrigin,
} from "@/lib/supabase.server";
import type { Database } from "@/lib/database.types";
import { businessInput } from "../domain/business-input";

type BootstrapResult = { ok: true; id: string } | { ok: false; message: string };

export const bootstrapMerchant = createServerFn({ method: "POST" })
  .inputValidator(businessInput)
  .handler(async ({ data }): Promise<BootstrapResult> => {
    noStoreAuth();
    const unavailable = "Não foi possível configurar o estabelecimento. Tente novamente.";
    try {
      const config = requireAuthOrigin();
      const secret = process.env["SUPABASE_SECRET_KEY"];
      if (!config.onboarding || !secret?.startsWith("sb_secret_")) {
        return { ok: false, message: "Configuração de empresas ainda indisponível." };
      }
      const session = createAuthClient();
      const { data: identity, error } = await session.auth.getUser();
      const user = identity.user;
      if (error || !user || user.is_anonymous || !user.email_confirmed_at) {
        return { ok: false, message: "Entre novamente para continuar." };
      }
      if (recoveryUser() === user.id) {
        return { ok: false, message: "Finalize a recuperação de senha primeiro." };
      }
      // The privileged client has no user session and exists only in this server handler.
      const server = createClient<Database>(config.url, secret, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const result = await server.rpc("bootstrap_merchant", {
        p_user_id: user.id,
        p_name: data.name,
        p_slug: data.slug,
        p_timezone: data.timezone,
      });
      if (result.error?.code === "23505") {
        return { ok: false, message: "Esse endereço já está em uso. Escolha outro." };
      }
      if (result.error || !result.data) return { ok: false, message: unavailable };
      return { ok: true, id: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });
