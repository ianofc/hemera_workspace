import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { useEffect } from "react";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import SalaDeAula from "@/pages/SalaDeAula";
import { PentaIaStudio } from "@/components/PentaIaStudio";
import { pentaiaService } from "@/services/api";

function SeededAuth({
  role,
  children,
}: {
  role: "aluno" | "professor";
  children: React.ReactNode;
}) {
  const { login, user } = useAuth();
  useEffect(() => {
    if (!user) {
      login(role, { email: `${role}@hemera.os`, turmaId: "turma-9a" });
    }
  }, [login, user, role]);

  if (!user) return null;
  return <>{children}</>;
}

describe("Fase 3 — SalaDeAula (Aulas/Notas/ZIOS) & PentaIaStudio (BNCC)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(pentaiaService, "chat").mockResolvedValue({
      status: "success",
      agent_type: "aluno",
      provider: "test-deterministic-zios",
      reply: "Como mentor ZIOS, sugiro revisar os conceitos-chave sobre discriminante delta.",
    });
  });

  it("loads aulas, displays student grades with average, and answers Mentor ZIOS in SalaDeAula", async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/sala-de-aula/1"]}>
          <SeededAuth role="aluno">
            <Routes>
              <Route path="/sala-de-aula/:id" element={<SalaDeAula />} />
            </Routes>
          </SeededAuth>
        </MemoryRouter>
      </AuthProvider>,
    );

    // 1. Aulas reais carregadas
    await waitFor(() => {
      expect(screen.getAllByText(/Equações do 2º Grau/i).length).toBeGreaterThan(0);
    });

    // 2. Aba Notas mostra boletim e média (8.5 + 7.8) / 2 = 8.2
    fireEvent.click(screen.getByRole("button", { name: /^Notas$/i }));
    await waitFor(() => {
      expect(screen.getByText("8.2")).toBeInTheDocument();
      expect(screen.getByText(/Lista 1 — Bhaskara/i)).toBeInTheDocument();
    });

    // 3. Aba ZIOS IA responde ao aluno
    fireEvent.click(screen.getByRole("button", { name: /ZIOS IA/i }));
    const input = screen.getByPlaceholderText(/Pergunte ao Mentor ZIOS/i);
    fireEvent.change(input, { target: { value: "O que é delta?" } });
    fireEvent.submit(input.closest("form")!);

    await waitFor(
      () => {
        expect(screen.getByText("O que é delta?")).toBeInTheDocument();
        expect(screen.getByText(/revisar os conceitos-chave/i)).toBeInTheDocument();
      },
      { timeout: 4000 },
    );
  });

  it("generates BNCC questions, reveals answer key, publishes to Sala de Aula, and saves grades in PentaIaStudio", async () => {
    render(
      <AuthProvider>
        <SeededAuth role="professor">
          <PentaIaStudio />
        </SeededAuth>
      </AuthProvider>,
    );

    // 1. Gerar questões BNCC
    const temaInput = screen.getByPlaceholderText(/Tema BNCC/i);
    fireEvent.change(temaInput, { target: { value: "Leis de Newton" } });
    fireEvent.click(screen.getByRole("button", { name: /Gerar BNCC/i }));

    await waitFor(() => {
      expect(screen.getByText(/Questão 1/i)).toBeInTheDocument();
    });

    // 2. Exibir gabarito e publicar na Sala de Aula
    fireEvent.click(screen.getByRole("button", { name: /Ver Gabarito/i }));
    expect(screen.getAllByText(/Gabarito: A/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Publicar na Sala de Aula/i }));
    await waitFor(() => {
      expect(screen.getByText(/Atividade publicada na Sala de Aula/i)).toBeInTheDocument();
    });

    // 3. Lançar Nota na aba Notas
    fireEvent.click(screen.getByRole("button", { name: /Lançar Notas/i }));
    fireEvent.change(screen.getByPlaceholderText(/Nome da avaliação/i), {
      target: { value: "Prova BNCC Newton" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Salvar Nota/i }));

    await waitFor(() => {
      expect(screen.getByText(/Nota 9\.0 lançada/i)).toBeInTheDocument();
      expect(screen.getByText("Prova BNCC Newton")).toBeInTheDocument();
    });
  });
});
