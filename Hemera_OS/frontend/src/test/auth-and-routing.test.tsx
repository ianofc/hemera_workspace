import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { useHemera } from "@/contexts/HemeraContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Login from "@/pages/Login";
import Signup from "@/pages/Signup";

function AuthProbe() {
  const { user, role, isAuthenticated, login, logout } = useAuth();
  const hemera = useHemera();

  return (
    <div>
      <span data-testid="auth-status">{isAuthenticated ? "authenticated" : "guest"}</span>
      <span data-testid="auth-role">{role ?? "none"}</span>
      <span data-testid="auth-email">{user?.email ?? "none"}</span>
      <span data-testid="hemera-sync">{hemera.isAuthenticated ? "synced" : "unsynced"}</span>
      <button onClick={() => login("professor", { email: "prof@hemera.os" })}>Login Prof</button>
      <button onClick={() => logout()}>Logout</button>
    </div>
  );
}

describe("Hemera AuthProvider & ProtectedRoute", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("authenticates, syncs with useHemera bridge, and logs out cleanly", () => {
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(screen.getByTestId("auth-status")).toHaveTextContent("guest");
    expect(screen.getByTestId("hemera-sync")).toHaveTextContent("unsynced");

    fireEvent.click(screen.getByText("Login Prof"));

    expect(screen.getByTestId("auth-status")).toHaveTextContent("authenticated");
    expect(screen.getByTestId("auth-role")).toHaveTextContent("professor");
    expect(screen.getByTestId("auth-email")).toHaveTextContent("prof@hemera.os");
    expect(screen.getByTestId("hemera-sync")).toHaveTextContent("synced");

    fireEvent.click(screen.getByText("Logout"));
    expect(screen.getByTestId("auth-status")).toHaveTextContent("guest");
  });

  it("redirects unauthenticated users from ProtectedRoute to /login", () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/professor"]}>
          <Routes>
            <Route path="/login" element={<div>Tela de Login</div>} />
            <Route
              path="/professor"
              element={
                <ProtectedRoute requireRole="professor">
                  <div>Painel Professor</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByText("Tela de Login")).toBeInTheDocument();
  });

  it("renders Login and Signup pages cleanly inside unified AuthProvider", () => {
    const { unmount } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <Login />
        </MemoryRouter>
      </AuthProvider>,
    );
    expect(screen.getByText("Bem-vindo ao Hemera")).toBeInTheDocument();
    unmount();

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/signup"]}>
          <Signup />
        </MemoryRouter>
      </AuthProvider>,
    );
    expect(screen.getByText("Criar Conta")).toBeInTheDocument();
    expect(screen.getByText("Aluno")).toBeInTheDocument();
    expect(screen.getByText("Professor")).toBeInTheDocument();
  });
});
