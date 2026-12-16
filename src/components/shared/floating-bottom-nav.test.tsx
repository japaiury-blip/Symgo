import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FloatingBottomNav } from "./floating-bottom-nav";

afterEach(cleanup);

describe("FloatingBottomNav", () => {
  it("marks the active section and exposes five labeled buttons", () => {
    render(<FloatingBottomNav active="home" onNavigate={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Início" })).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("button")).toHaveLength(5);
    expect(screen.getByRole("button", { name: "Operação" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Evolução" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Registrar" })).toHaveTextContent(/^$/);
    expect(screen.getByRole("button", { name: "Registrar" })).toHaveClass("symgo-nav-plus");
  });

  it("dispatches navigation without coupling to the router", () => {
    const onNavigate = vi.fn();
    render(<FloatingBottomNav active="agenda" onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole("button", { name: "Registrar" }));
    expect(onNavigate).toHaveBeenCalledWith("register");
  });
});
