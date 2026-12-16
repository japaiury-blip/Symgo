import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoExperience } from "./demo-experience";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("isolated visual demonstration", () => {
  it("uses fictional read-only login and navigates to real presentation components", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<DemoExperience />);
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Senha")).toHaveAttribute("readonly");
    fireEvent.click(screen.getByRole("button", { name: "Entrar", exact: true }));
    expect(screen.getByRole("heading", { name: "Olá, empreendedor." })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Agenda", exact: true })[0]!);
    expect(screen.getByRole("heading", { name: "Agenda", exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Iniciar acabamento" }));
    expect(screen.getByRole("button", { name: "Marcar como pronto" })).toBeInTheDocument();
  });
  it("opens the first onboarding screen on simulated signup", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<DemoExperience />);
    fireEvent.click(screen.getByRole("button", { name: "Criar minha conta" }));
    fireEvent.click(screen.getByRole("button", { name: "Criar conta", exact: true }));
    expect(screen.getByRole("heading", { name: "Seu estabelecimento" })).toBeInTheDocument();
  });
});
