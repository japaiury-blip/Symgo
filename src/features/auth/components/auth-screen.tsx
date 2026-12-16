import { useState, type FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";

import type { AuthInput } from "../domain/auth-input";

export type AuthMode = AuthInput["mode"];
export type AuthSubmission = AuthInput;

type AuthScreenProps = {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onSubmit: (submission: AuthSubmission) => void;
  onGoogle?: (() => void) | undefined;
  busy?: boolean;
  error?: string;
  notice?: string;
  demonstration?: boolean;
};

const titles: Record<AuthMode, string> = {
  login: "Bem-vindo de volta",
  signup: "Crie sua conta",
  reset: "Recuperar senha",
  "new-password": "Nova senha",
};

const actions: Record<AuthMode, string> = {
  login: "Entrar",
  signup: "Criar conta",
  reset: "Recuperar acesso",
  "new-password": "Salvar senha",
};

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.2H24v8h11a9.4 9.4 0 0 1-4.1 6.2v5.2h6.7c3.9-3.6 6-8.8 6-15.2Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.7-5.2a12.3 12.3 0 0 1-18.4-6.5H5.5v5.4A20 20 0 0 0 24 44Z"
      />
      <path fill="#FBBC05" d="M12.4 27.5a12 12 0 0 1 0-7V15H5.5a20 20 0 0 0 0 18l6.9-5.5Z" />
      <path
        fill="#EA4335"
        d="M24 12a10.8 10.8 0 0 1 7.7 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.5 15l6.9 5.5A12 12 0 0 1 24 12Z"
      />
    </svg>
  );
}

// Presentation only: the controller owns the session, OAuth and sanitized feedback.
export function AuthScreen({
  mode,
  onModeChange,
  onSubmit,
  onGoogle,
  busy = false,
  error,
  notice,
  demonstration = false,
}: AuthScreenProps) {
  const [showPassword, setShowPassword] = useState(false);

  function changeMode(next: AuthMode) {
    setShowPassword(false);
    onModeChange(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    if (mode === "reset") {
      onSubmit({ mode, email });
    } else if (mode === "new-password") {
      onSubmit({ mode, password: String(data.get("password") ?? "") });
    } else {
      onSubmit({ mode, email, password: String(data.get("password") ?? "") });
    }
  }

  return (
    <main className="dark symgo-auth-screen">
      <div className="symgo-auth-decoration" aria-hidden="true" />
      <section className="symgo-auth-content" aria-labelledby="auth-title">
        <header className="flex flex-col items-center gap-10 text-center">
          <BrandMark className="text-5xl text-white" />
          <h1 id="auth-title" className="text-2xl font-normal tracking-tight">
            {titles[mode]}
          </h1>
        </header>
        <form key={mode} onSubmit={submit} className="mt-8 flex flex-col gap-4">
          {mode !== "new-password" && (
            <label className="symgo-auth-field">
              <Mail size={20} strokeWidth={1.6} aria-hidden="true" />
              <span className="sr-only">E-mail</span>
              <input
                name="email"
                type="email"
                autoComplete={demonstration ? "off" : "email"}
                defaultValue={demonstration ? "demo@example.invalid" : undefined}
                readOnly={demonstration}
                placeholder="E-mail"
                required
                disabled={busy}
              />
            </label>
          )}
          {mode !== "reset" && (
            <div className="symgo-auth-field">
              <LockKeyhole size={20} strokeWidth={1.6} aria-hidden="true" />
              <label htmlFor="auth-password" className="sr-only">
                Senha
              </label>
              <input
                id="auth-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={
                  demonstration ? "off" : mode === "login" ? "current-password" : "new-password"
                }
                defaultValue={demonstration ? "demo-only-1234" : undefined}
                readOnly={demonstration}
                minLength={mode === "login" ? 1 : 12}
                maxLength={128}
                placeholder="Senha"
                required
                disabled={busy}
              />
              <button
                type="button"
                className="grid size-11 shrink-0 place-items-center rounded-full"
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          )}
          {mode === "login" && (
            <button
              type="button"
              className="min-h-11 self-end text-sm text-muted-foreground"
              disabled={busy}
              onClick={() => changeMode("reset")}
            >
              Esqueci minha senha
            </button>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm text-muted-foreground">
              {notice}
            </p>
          )}
          <Button type="submit" className="symgo-auth-primary h-13 w-full" disabled={busy}>
            {busy ? "Aguarde…" : actions[mode]}
          </Button>
          {(mode === "login" || mode === "signup") && onGoogle && (
            <Button
              type="button"
              variant="outline"
              className="h-13 w-full border-input bg-card text-foreground shadow-none"
              onClick={onGoogle}
              disabled={busy}
            >
              <GoogleMark />
              Continuar com Google
            </Button>
          )}
        </form>
        <button
          type="button"
          className="mt-auto min-h-11 pt-3 text-sm font-medium text-brand-mint"
          disabled={busy}
          onClick={() => changeMode(mode === "login" ? "signup" : "login")}
        >
          {mode === "login" ? "Criar minha conta" : "Voltar para entrar"}
        </button>
      </section>
    </main>
  );
}
