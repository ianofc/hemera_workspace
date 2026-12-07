import React from "react";
import { ShieldCheck, Sun } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { DEFAULT_TURMA_ID } from "@/services/api";

function deterministicMatrix(seed: string): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const size = 9;
  const grid: boolean[][] = [];
  for (let r = 0; r < size; r += 1) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c += 1) {
      const corner = (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (corner) {
        row.push(true);
      } else {
        hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
        row.push((hash & 1) === 1);
      }
    }
    grid.push(row);
  }
  return grid;
}

export const CarteirinhaDigital: React.FC = () => {
  const { user } = useAuth();
  const nome = user?.name || "Estudante Hemera";
  const email = user?.email || "aluno@hemera.os";
  const turma = user?.turmaId || DEFAULT_TURMA_ID;
  const matricula = `HEM-2026-${(user?.id || "001").slice(0, 6).toUpperCase()}`;
  const matrix = deterministicMatrix(`${matricula}:${email}:${turma}`);

  return (
    <section
      aria-label="Carteirinha Estudantil Digital Hemera OS"
      className="bg-gradient-to-br from-white via-amber-50/70 to-sky-50/80 backdrop-blur-xl border border-white rounded-[2rem] shadow-xl p-6 flex flex-col sm:flex-row items-center justify-between gap-6"
    >
      <div className="space-y-2 text-center sm:text-left">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
          <Sun className="w-3.5 h-3.5" /> CARTEIRINHA ESTUDANTIL DIGITAL · HEMERA OS
        </div>
        <h3 className="text-xl font-black text-slate-800">{nome}</h3>
        <p className="text-xs font-medium text-slate-600">{email}</p>
        <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
          <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700">
            Matrícula: {matricula}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700">
            Turma: {turma}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
            <ShieldCheck className="w-3.5 h-3.5" /> Válida 2026
          </span>
        </div>
      </div>

      <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-sm shrink-0">
        <svg
          width="88"
          height="88"
          viewBox="0 0 90 90"
          role="img"
          aria-label={`QR Code de validação ${matricula}`}
        >
          <rect width="90" height="90" fill="#ffffff" />
          {matrix.map((row, r) =>
            row.map((filled, c) =>
              filled ? (
                <rect
                  key={`${r}-${c}`}
                  x={c * 10 + 1}
                  y={r * 10 + 1}
                  width="8"
                  height="8"
                  rx="1.5"
                  fill="#0f172a"
                />
              ) : null,
            ),
          )}
        </svg>
      </div>
    </section>
  );
};
