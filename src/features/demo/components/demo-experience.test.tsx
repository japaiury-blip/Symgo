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
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(screen.getByRole("heading", { name: "João Santos" })).toBeInTheDocument();
    expect(screen.getByText("R$ 28.400,00")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ocultar valores" }));
    expect(screen.queryByText("R$ 28.400,00")).not.toBeInTheDocument();
    expect(screen.queryByText("R$ 1.280,00")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar valores" }));
    expect(screen.getByText("R$ 28.400,00")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Agenda" })[0]!);
    expect(screen.getByRole("heading", { name: "Minha agenda" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Iniciar acabamento" }));
    expect(screen.getByRole("button", { name: "Marcar como pronto" })).toBeInTheDocument();
  });
  it("opens the first onboarding screen on simulated signup", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<DemoExperience />);
    fireEvent.click(screen.getByRole("button", { name: "Criar minha conta" }));
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    expect(screen.getByRole("heading", { name: "Seu estabelecimento" })).toBeInTheDocument();
  });
});
