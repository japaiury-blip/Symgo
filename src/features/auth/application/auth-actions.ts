import { createServerFn } from "@tanstack/react-start";
import {
  authConfig,
  createAuthClient,
  noStoreAuth,
  recoveryUser,
  recoveryIntent,
  requireAuthOrigin,
  setRecoveryUser,
  setRecoveryIntent,
} from "@/lib/supabase.server";
import { attendanceMode } from "@/features/agenda/domain/agenda-input";
import { authInput, callbackInput, type AuthResult, type AuthState } from "../domain/auth-input";

const unavailable = "Não foi possível concluir. Tente novamente.";
const invalidLogin = "Não foi possível entrar. Confira suas credenciais.";

export const readAuthState = createServerFn({ method: "GET" }).handler(
  async (): Promise<AuthState> => {
    noStoreAuth();
    const config = authConfig();
    if (!config) return { kind: "unconfigured" };
    try {
      const client = createAuthClient();
      const { data, error } = await client.auth.getUser();
      if (error && error.name !== "AuthSessionMissingError" && error.status !== 401) {
        return { kind: "error" };
      }
      const user = data.user;
      if (!user || user.is_anonymous || !user.email_confirmed_at) {
        return { kind: "signed-out", google: config.google };
      }
      if (recoveryUser() === user.id) return { kind: "recovery" };
      const [tenants, memberships, progress, modes] = await Promise.all([
        client.from("tenants").select("id,name,slug").order("name"),
        client
          .from("tenant_memberships")
          .select("tenant_id,role,can_receive_payments")
          .eq("user_id", user.id),
        client.from("tenant_onboarding").select("tenant_id,completed_steps"),
        client.from("tenant_operation_settings").select("tenant_id,attendance_mode"),
      ]);
      if (tenants.error || memberships.error || progress.error || modes.error)
        return { kind: "error" };
      const roles = new Map(memberships.data.map((row) => [row.tenant_id, row.role]));
      const paymentAccess = new Map(
        memberships.data.map((row) => [
          row.tenant_id,
          row.role === "owner" || row.can_receive_payments,
        ]),
      );
      const steps = new Map(progress.data.map((row) => [row.tenant_id, row.completed_steps]));
      const modeMap = new Map(
        modes.data.map((row) => [row.tenant_id, attendanceMode.safeParse(row.attendance_mode)]),
      );
      return {
        kind: "signed-in",
        onboarding: config.onboarding,
        tenants: tenants.data.flatMap((row) => {
          const role = roles.get(row.id);
          const mode = modeMap.get(row.id);
          return role
            ? [
                {
                  ...row,
                  role,
                  canReceivePayments: paymentAccess.get(row.id) ?? false,
                  completedSteps: steps.get(row.id) ?? null,
                  ...(mode?.success ? { attendanceMode: mode.data } : {}),
                },
              ]
            : [];
        }),
      };
    } catch {
      return { kind: "error" };
    }
  },
);

export const submitAuth = createServerFn({ method: "POST" })
  .inputValidator(authInput)
  .handler(async ({ data }): Promise<AuthResult> => {
    noStoreAuth();
    try {
      const config = requireAuthOrigin();
      const client = createAuthClient();
      const redirectTo = config.origin + "/";
      if (data.mode === "login") {
        const { error } = await client.auth.signInWithPassword({
          email: data.email,
          password: data.password,
        });
        if (error) return { ok: false, message: invalidLogin };
        setRecoveryUser(null);
        setRecoveryIntent(false);
        return { ok: true, next: "refresh" };
      }
      if (data.mode === "signup") {
        if (!config.signup) return { ok: false, message: "Cadastro ainda não disponível." };
        setRecoveryIntent(false);
        const { data: result, error } = await client.auth.signUp({
          email: data.email,
          password: data.password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error && error.status === 429) return { ok: false, message: unavailable };
        if (result?.session) {
          await client.auth.signOut({ scope: "local" });
        }
        return { ok: true, next: "check-email" };
      }
      if (data.mode === "reset") {
        setRecoveryIntent(true);
        const { error } = await client.auth.resetPasswordForEmail(data.email, { redirectTo });
        if (error && error.status === 429) return { ok: false, message: unavailable };
        return { ok: true, next: "reset-email" };
      }
      const { data: identity, error: identityError } = await client.auth.getUser();
      if (
        identityError ||
        !identity.user ||
        identity.user.is_anonymous ||
        recoveryUser() !== identity.user.id
      ) {
        return { ok: false, message: "Solicite um novo link de recuperação." };
      }
      const { error } = await client.auth.updateUser({ password: data.password });
      if (error) return { ok: false, message: unavailable };
      const logout = await client.auth.signOut({ scope: "local" });
      setRecoveryUser(null);
      if (logout.error)
        return { ok: false, message: "Senha alterada. Encerre a sessão novamente." };
      return { ok: true, next: "password-updated" };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const exchangeAuthCode = createServerFn({ method: "POST" })
  .inputValidator(callbackInput)
  .handler(async ({ data }): Promise<AuthResult> => {
    noStoreAuth();
    try {
      requireAuthOrigin();
      const client = createAuthClient();
      const result = await client.auth.exchangeCodeForSession(data.code);
      if (result.error || !result.data.user) {
        return { ok: false, message: "Link inválido ou expirado. Solicite um novo acesso." };
      }
      setRecoveryUser(recoveryIntent() ? result.data.user.id : null);
      setRecoveryIntent(false);
      return { ok: true, next: "refresh" };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const startGoogle = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ url: string | null }> => {
    noStoreAuth();
    try {
      const config = requireAuthOrigin();
      if (!config.google) return { url: null };
      const client = createAuthClient();
      setRecoveryIntent(false);
      const { data, error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: config.origin + "/", skipBrowserRedirect: true },
      });
      if (error || !data.url || new URL(data.url).origin !== config.url) return { url: null };
      return { url: data.url };
    } catch {
      return { url: null };
    }
  },
);

export const signOutAuth = createServerFn({ method: "POST" }).handler(async () => {
  noStoreAuth();
  try {
    requireAuthOrigin();
    const client = createAuthClient();
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) return { ok: false };
    setRecoveryUser(null);
    setRecoveryIntent(false);
    return { ok: true };
  } catch {
    return { ok: false };
  }
});
