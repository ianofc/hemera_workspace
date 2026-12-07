import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { MuralTurma } from "@/components/MuralTurma";
import { useEffect } from "react";

function SeededMural({ role, turmaId }: { role: "aluno" | "professor"; turmaId: string }) {
  const { login, user } = useAuth();
  useEffect(() => {
    if (!user) {
      login(role, { email: `${role}@hemera.os`, turmaId });
    }
  }, [login, user, role, turmaId]);

  if (!user) return null;
  return <MuralTurma mode={role} />;
}

describe("MuralTurma (Isolamento por Turma — Heimdall)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("locks student to their own turma without exposing cross-turma tabs", async () => {
    render(
      <AuthProvider>
        <SeededMural role="aluno" turmaId="turma-9a" />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Roteiro de Matemática/i)).toBeInTheDocument();
    });

    expect(screen.queryByRole("tab", { name: /8º Ano B/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Laboratório de Física/i)).not.toBeInTheDocument();
  });

  it("isolates notices published by professor per selected turma", async () => {
    render(
      <AuthProvider>
        <SeededMural role="professor" turmaId="turma-9a" />
      </AuthProvider>,
    );

    const tab8b = await screen.findByRole("tab", { name: /8º Ano B/i });
    fireEvent.click(tab8b);

    await waitFor(() => {
      expect(screen.getByText(/Laboratório de Física/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Roteiro de Matemática/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Título do aviso/i), {
      target: { value: "Aviso Exclusivo 8B" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Escreva o comunicado/i), {
      target: { value: "Trazer calculadora científica amanhã." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Publicar/i }));

    await waitFor(() => {
      expect(screen.getByText("Aviso Exclusivo 8B")).toBeInTheDocument();
    });

    // Alterna para 9A e confirma que o aviso da 8B NÃO vazou
    fireEvent.click(screen.getByRole("tab", { name: /9º Ano A/i }));
    await waitFor(() => {
      expect(screen.getByText(/Roteiro de Matemática/i)).toBeInTheDocument();
    });
    expect(screen.queryByText("Aviso Exclusivo 8B")).not.toBeInTheDocument();
  });
});
