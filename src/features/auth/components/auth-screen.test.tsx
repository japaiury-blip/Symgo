import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthScreen } from "./auth-screen";

afterEach(cleanup);

describe("AuthScreen", () => {
  it("renders the approved login and changes mode", () => {
    const change = vi.fn();
    render(<AuthScreen mode="login" onModeChange={change} onSubmit={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Bem-vindo de volta" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Criar minha conta" }));
    expect(change).toHaveBeenCalledWith("signup");
    fireEvent.click(screen.getByRole("button", { name: "Esqueci minha senha" }));
    expect(change).toHaveBeenCalledWith("reset");
  });

  it("toggles password visibility", () => {
    render(<AuthScreen mode="login" onModeChange={vi.fn()} onSubmit={vi.fn()} />);
    const input = screen.getByLabelText("Senha");
    expect(input).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(input).toHaveAttribute("type", "text");
  });

  it("dispatches reset without a password", () => {
    const submit = vi.fn();
    render(<AuthScreen mode="reset" onModeChange={vi.fn()} onSubmit={submit} />);
    expect(screen.queryByLabelText("Senha")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "fixture@example.invalid" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Recuperar acesso" }));
    expect(submit).toHaveBeenCalledWith({ mode: "reset", email: "fixture@example.invalid" });
  });

  it("shows Google only when the controller supplies an action", () => {
    const google = vi.fn();
    render(
      <AuthScreen mode="login" onModeChange={vi.fn()} onSubmit={vi.fn()} onGoogle={google} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Continuar com Google" }));
    expect(google).toHaveBeenCalledOnce();
  });

  it("prevents normal submission while busy", () => {
    render(<AuthScreen mode="login" onModeChange={vi.fn()} onSubmit={vi.fn()} busy />);
    expect(screen.getByRole("button", { name: "Aguarde…" })).toBeDisabled();
    expect(screen.getByLabelText("E-mail")).toBeDisabled();
  });
});
