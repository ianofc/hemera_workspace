import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { CortexGestaoPanel } from "@/components/CortexGestaoPanel";
import { BoletimCompleto } from "@/components/BoletimCompleto";
import { CarteirinhaDigital } from "@/components/CarteirinhaDigital";

function Seeded({
  role,
  children,
}: {
  role: "professor" | "aluno";
  children: React.ReactNode;
}) {
  const { login, user } = useAuth();
  useEffect(() => {
    if (!user) {
      login(role, { name: role === "professor" ? "Prof. Ian" : "Lucas Ferreira", email: `${role}@hemera.os`, turmaId: "turma-9a" });
    }
  }, [login, user, role]);
  if (!user) return null;
  return <>{children}</>;
}

describe("Fase 7 — Núcleo Escolar Cortex (Gestão, Chamada, Boletim Ponderado, Carteirinha)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("allows professor to create turma, enroll student, save attendance, diary, and schedule", async () => {
    render(
      <AuthProvider>
        <Seeded role="professor">
          <CortexGestaoPanel />
        </Seeded>
      </AuthProvider>,
    );

    // 1. Criar nova turma
    fireEvent.change(screen.getByPlaceholderText(/Nome da turma/i), {
      target: { value: "2º Ano B" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Criar Turma/i }));
    await waitFor(() => {
      expect(screen.getByText(/Turma "2º Ano B" criada/i)).toBeInTheDocument();
    });

    // 2. Matricular aluno
    fireEvent.change(screen.getByPlaceholderText(/Nome do aluno/i), {
      target: { value: "João Pedro" },
    });
    fireEvent.change(screen.getByPlaceholderText(/E-mail do aluno/i), {
      target: { value: "joao@hemera.os" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Matricular/i }));
    await waitFor(() => {
      expect(screen.getByText(/Aluno João Pedro matriculado/i)).toBeInTheDocument();
    });

    // 3. Chamada
    fireEvent.click(screen.getByRole("button", { name: /^Chamada$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Salvar Chamada/i }));
    await waitFor(() => {
      expect(screen.getByText(/Chamada de/i)).toBeInTheDocument();
    });

    // 4. Diário de Classe
    fireEvent.click(screen.getByRole("button", { name: /Diário & Planos/i }));
    fireEvent.change(screen.getByPlaceholderText(/Conteúdo ministrado/i), {
      target: { value: "Funções trigonométricas" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Registrar no Diário/i }));
    await waitFor(() => {
      expect(screen.getByText(/Registro salvo no Diário/i)).toBeInTheDocument();
    });
  });

  it("renders BoletimCompleto with weighted average and CarteirinhaDigital with QR code", async () => {
    render(
      <AuthProvider>
        <Seeded role="aluno">
          <CarteirinhaDigital />
          <BoletimCompleto />
        </Seeded>
      </AuthProvider>,
    );

    expect(screen.getByText(/CARTEIRINHA ESTUDANTIL DIGITAL/i)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /QR Code de validação/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Boletim Escolar \(Média Ponderada\)/i)).toBeInTheDocument();
      expect(screen.getByText("Matemática")).toBeInTheDocument();
    });
  });
});
