import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import {
  createAuthClient,
  noStoreAuth,
  recoveryUser,
  requireAuthOrigin,
} from "@/lib/supabase.server";
import { operationInput } from "../domain/operation-input";

export const saveOperationSetup = createServerFn({ method: "POST" })
  .inputValidator(operationInput)
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; message: string }> => {
    noStoreAuth();
    const unavailable = "Não foi possível salvar. Confira os dados e tente novamente.";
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
      const result = await server.rpc("save_initial_operation", {
        p_user_id: user.id,
        p_tenant_id: data.tenantId,
        p_step: data.step,
        p_payload: data.payload,
      });
      return result.error || !result.data ? { ok: false, message: unavailable } : { ok: true };
    } catch {
      return { ok: false, message: unavailable };
    }
  });
