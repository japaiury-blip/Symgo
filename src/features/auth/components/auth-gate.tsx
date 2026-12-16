import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import {
  exchangeAuthCode,
  readAuthState,
  signOutAuth,
  startGoogle,
  submitAuth,
} from "../application/auth-actions";
import { type AuthState, authInput } from "../domain/auth-input";
import { AuthScreen, type AuthMode, type AuthSubmission } from "./auth-screen";
import { bootstrapMerchant } from "@/features/onboarding/application/bootstrap-actions";
import { BusinessSetup } from "@/features/onboarding/components/business-setup";
import type { BusinessInput } from "@/features/onboarding/domain/business-input";
import { saveOperationSetup } from "@/features/onboarding/application/operation-actions";
import { OperationSetup } from "@/features/onboarding/components/operation-setup";
import {
  nextOperationStep,
  type OperationInput,
} from "@/features/onboarding/domain/operation-input";

import { saveInitialConnect } from "@/features/connect/application/connect-actions";
import { ConnectSetup } from "@/features/connect/components/connect-setup";
import type { ConnectInput } from "@/features/connect/domain/connect-input";

type Tenant = Extract<AuthState, { kind: "signed-in" }>["tenants"][number];

export function AuthGate({
  children,
  onDemo,
}: {
  children: (tenant: Tenant, signOut: () => void, busy: boolean, error: string) => ReactNode;
  onDemo?: () => void;
}) {
  const queryClient = useQueryClient();
  const started = useRef(false);
  const pending = useRef(false);
  const [state, setState] = useState<AuthState | null>(null);
  const [mode, setMode] = useState<AuthMode>("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tenantId, setTenantId] = useState<string | null>(null);

  async function clearPrivateData() {
    await queryClient.cancelQueries();
    queryClient.clear();
    setTenantId(null);
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const callbackError = url.searchParams.has("error");
        if (code || callbackError) {
          window.history.replaceState(window.history.state, "", url.pathname);
          if (code) {
            const result = await exchangeAuthCode({ data: { code } });
            if (!result.ok) setError(result.message);
          } else {
            setError("Não foi possível concluir o acesso. Tente novamente.");
          }
        }
        setState(await readAuthState());
      } catch {
        setState({ kind: "error" });
      }
    })();
  }, []);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch {
      setError("Não foi possível concluir. Tente novamente.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function submit(submission: AuthSubmission) {
    void run(async () => {
      const input = authInput.safeParse(submission);
      if (!input.success) {
        setError("Confira os campos. Novas senhas precisam de pelo menos 12 caracteres.");
        return;
      }
      const result = await submitAuth({ data: input.data });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (result.next === "check-email" || result.next === "reset-email") {
        setNotice("Se o endereço puder receber esta mensagem, confira sua caixa de entrada.");
        setMode("login");
        return;
      }
      await clearPrivateData();
      setMode("login");
      setState(await readAuthState());
      if (result.next === "password-updated") setNotice("Senha alterada. Entre novamente.");
    });
  }

  function signOut() {
    void run(async () => {
      const result = await signOutAuth();
      if (!result.ok) {
        setError("Não foi possível encerrar a sessão. Tente novamente.");
        return;
      }
      await clearPrivateData();
      setMode("login");
      setState(await readAuthState());
    });
  }

  function createBusiness(data: BusinessInput) {
    void run(async () => {
      const result = await bootstrapMerchant({ data });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await clearPrivateData();
      setState(await readAuthState());
    });
  }

  function saveOperation(data: OperationInput) {
    void run(async () => {
      const result = await saveOperationSetup({ data });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await queryClient.cancelQueries();
      queryClient.clear();
      setState(await readAuthState());
    });
  }

  function saveConnect(data: ConnectInput) {
    void run(async () => {
      const result = await saveInitialConnect({ data });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await queryClient.cancelQueries();
      queryClient.clear();
      setState(await readAuthState());
    });
  }

  function google() {
    void run(async () => {
      const result = await startGoogle();
      if (result.url) window.location.assign(result.url);
      else setError("Não foi possível iniciar o acesso com Google.");
    });
  }

  if (!state || state.kind === "unconfigured" || state.kind === "error") {
    return (
      <main className="grid min-h-dvh place-items-center bg-brand-midnight p-6 text-white">
        <section className="max-w-sm space-y-5 text-center">
          <BrandMark className="text-5xl" />
          <p role="status">
            {!state
              ? "Carregando…"
              : state.kind === "unconfigured"
                ? "Autenticação em configuração."
                : "Não foi possível consultar sua sessão."}
          </p>
          {state?.kind === "unconfigured" && onDemo && (
            <Button type="button" className="symgo-auth-primary w-full" onClick={onDemo}>
              Abrir demonstração
            </Button>
          )}
          {state?.kind === "error" && (
            <Button type="button" onClick={() => window.location.reload()}>
              Tentar novamente
            </Button>
          )}
        </section>
      </main>
    );
  }

  if (state.kind === "signed-out" || state.kind === "recovery") {
    return (
      <AuthScreen
        mode={state.kind === "recovery" ? "new-password" : mode}
        onModeChange={(next) => {
          if (state.kind === "recovery") signOut();
          else {
            setError("");
            setNotice("");
            setMode(next);
          }
        }}
        onSubmit={submit}
        onGoogle={state.kind === "signed-out" && state.google ? google : undefined}
        busy={busy}
        error={error}
        notice={notice}
      />
    );
  }

  if (state.tenants.length === 0 && state.onboarding) {
    return (
      <BusinessSetup busy={busy} error={error} onSubmit={createBusiness} onSignOut={signOut} />
    );
  }

  const selected =
    state.tenants.find((tenant) => tenant.id === tenantId) ??
    (state.tenants.length === 1 ? state.tenants[0] : undefined);
  if (selected) {
    const step = selected.completedSteps ? nextOperationStep(selected.completedSteps) : null;
    if (state.onboarding && step && (selected.role === "owner" || selected.role === "manager")) {
      return (
        <OperationSetup
          key={selected.id + step}
          tenantId={selected.id}
          step={step}
          {...(selected.attendanceMode ? { attendanceMode: selected.attendanceMode } : {})}
          busy={busy}
          error={error}
          onSubmit={saveOperation}
          onSignOut={signOut}
        />
      );
    }
    if (
      state.onboarding &&
      selected.completedSteps &&
      !selected.completedSteps.includes("connect") &&
      (selected.role === "owner" || selected.role === "manager")
    ) {
      return (
        <ConnectSetup
          key={selected.id}
          tenantId={selected.id}
          name={selected.name}
          slug={selected.slug}
          busy={busy}
          error={error}
          onSubmit={saveConnect}
          onSignOut={signOut}
        />
      );
    }
    return children(selected, signOut, busy, error);
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6">
      <section className="w-full max-w-md space-y-4">
        <BrandMark />
        <h1 className="text-2xl font-normal">
          {state.tenants.length ? "Escolha seu estabelecimento" : "Configure seu negócio"}
        </h1>
        {state.tenants.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Sua conta foi identificada. A criação do estabelecimento ainda não está habilitada.
          </p>
        )}
        {state.tenants.map((tenant) => (
          <Button
            key={tenant.id}
            variant="outline"
            className="w-full justify-start"
            disabled={busy}
            onClick={() => setTenantId(tenant.id)}
          >
            {tenant.name}
          </Button>
        ))}
        {error && <p role="alert">{error}</p>}
        <Button type="button" variant="ghost" disabled={busy} onClick={signOut}>
          Sair
        </Button>
      </section>
    </main>
  );
}
