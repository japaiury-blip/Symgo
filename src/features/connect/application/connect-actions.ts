import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import {
  createAuthClient,
  noStoreAuth,
  recoveryUser,
  requireAuthOrigin,
} from "@/lib/supabase.server";
import { connectInput } from "../domain/connect-input";

export const saveInitialConnect = createServerFn({ method: "POST" })
  .inputValidator(connectInput)
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; message: string }> => {
    noStoreAuth();
    const unavailable = "Não foi possível salvar a página. Tente novamente.";
    try {
      const config = requireAuthOrigin();
      const secret = process.env["SUPABASE_SECRET_KEY"];
      if (!config.onboarding || !secret?.startsWith("sb_secret_")) {
        return { ok: false, message: unavailable };
      }
      const client = createAuthClient();
      const { data: identity, error } = await client.auth.getUser();
      const user = identity.user;
      if (
        error ||
        !user ||
        user.is_anonymous ||
        !user.email_confirmed_at ||
        recoveryUser() === user.id
      ) {
        return { ok: false, message: "Entre novamente para continuar." };
      }
      const server = createClient<Database>(config.url, secret, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const result = await server.rpc("save_initial_connect", {
        p_user_id: user.id,
        p_tenant_id: data.tenantId,
        p_bio: data.bio,
        p_theme: data.theme,
        p_show_services: data.showServices,
        p_show_hours: data.showHours,
        p_whatsapp: data.whatsapp,
        p_address: data.address,
      });
      return result.error || !result.data ? { ok: false, message: unavailable } : { ok: true };
    } catch {
      return { ok: false, message: unavailable };
    }
  });
