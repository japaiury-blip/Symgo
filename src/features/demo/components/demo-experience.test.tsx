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
    expect(screen.getByRole("heading", { name: "Marcos Silva" })).toBeInTheDocument();
    expect(screen.getByText("18 veículos")).toBeInTheDocument();
    expect(screen.getByText("6 atendimentos previstos")).toBeInTheDocument();
    expect(screen.getByText("3 veículos")).toBeInTheDocument();
    expect(screen.getByText("2 veículos")).toBeInTheDocument();
    expect(screen.getByText("10:00 · Lavagem completa")).toBeInTheDocument();
    expect(screen.getByText("Aguardando retirada")).toBeInTheDocument();
    expect(screen.queryByText("Faturamento do mês")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mais" }));
    fireEvent.click(screen.getByRole("button", { name: "Financeiro" }));
    expect(screen.getByRole("heading", { name: "Financeiro" })).toBeInTheDocument();
    expect(screen.getByText("Faturamento total")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Início" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Agenda" })[0]!);
    expect(screen.getByRole("heading", { name: "Minha agenda" })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Iniciar acabamento" })[0]!);
    expect(screen.getByRole("button", { name: "Marcar como pronto" })).toBeInTheDocument();
  });
  it("receives a vehicle without creating an appointment", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<DemoExperience />);
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    fireEvent.click(screen.getByRole("button", { name: "Registrar" }));
    fireEvent.click(screen.getByRole("button", { name: "Receber veículo" }));
    fireEvent.click(screen.getByRole("button", { name: "Buscar veículo" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Lavagem completa/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Lavagem premium/ }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar à operação" }));
    expect(screen.getByText("Chevrolet Onix · DEM9A99")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Início" }));
    expect(screen.getByText("19 veículos")).toBeInTheDocument();
  });
  it("shows a shared customer profile with two vehicles", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<DemoExperience />);
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    fireEvent.click(screen.getByRole("button", { name: "Clientes" }));
    fireEvent.click(screen.getByRole("button", { name: /Carlos Lima/ }));
    expect(screen.getByText("2 veículos cadastrados")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Toyota Corolla/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Honda Civic/ })).toBeInTheDocument();
  });
  it("shows the customer tracking view without issuing a real link", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<DemoExperience />);
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Agenda" })[0]!);
    fireEvent.click(screen.getAllByRole("button", { name: "Visualizar acompanhamento" })[0]!);
    expect(screen.getByRole("heading", { name: "Andamento do serviço" })).toBeInTheDocument();
    expect(screen.getByText("Total contratado")).toBeInTheDocument();
    expect(
      screen.getByText("Prévia do cliente, sem link real ou envio de mensagem."),
    ).toBeInTheDocument();
  });
  it("opens the first onboarding screen on simulated signup", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<DemoExperience />);
    fireEvent.click(screen.getByRole("button", { name: "Criar minha conta" }));
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    expect(screen.getByRole("heading", { name: "Seu estabelecimento" })).toBeInTheDocument();
  });
});
