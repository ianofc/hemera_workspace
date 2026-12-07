import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { ZiosInsightsBar } from "@/components/ZiosInsightsBar";

function SeededInsights() {
  const { login, user } = useAuth();
  useEffect(() => {
    if (!user) {
      login("aluno", { email: "aluno@hemera.os", name: "Lucas", turmaId: "turma-9a" });
    }
  }, [login, user]);
  if (!user) return null;
  return <ZiosInsightsBar />;
}

describe("Fases 4, 5 e 6 — ZiosInsightsBar (TAS + ZIOS Proativo + Boletim CSV)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("displays student average, TAS recommendations, ZIOS proactive message, and exports CSV", async () => {
    render(
      <AuthProvider>
        <SeededInsights />
      </AuthProvider>,
    );

    await waitFor(
      () => {
        expect(screen.getByText("8.2")).toBeInTheDocument();
        expect(screen.getByText(/Revisão Interativa/i)).toBeInTheDocument();
      },
      { timeout: 4000 },
    );

    fireEvent.click(screen.getByRole("button", { name: /Exportar Boletim/i }));

    await waitFor(() => {
      expect(screen.getByText(/Boletim de turma-9a exportado em CSV/i)).toBeInTheDocument();
    });
  });
});
