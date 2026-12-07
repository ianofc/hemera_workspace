import React, { useEffect, useState } from "react";
import { Award, FileText } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  cortexService,
  DEFAULT_SCHOOL_TENANT_ID,
  DEFAULT_TURMA_ID,
  type BoletimConsolidado,
  type MaterialItem,
} from "@/services/api";

export const BoletimCompleto: React.FC = () => {
  const { user, token } = useAuth();
  const tenantId = user?.schoolTenantId || DEFAULT_SCHOOL_TENANT_ID;
  const turmaId = user?.turmaId || DEFAULT_TURMA_ID;

  const [boletim, setBoletim] = useState<BoletimConsolidado | null>(null);
  const [materiais, setMateriais] = useState<MaterialItem[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      cortexService.getBoletim(turmaId, token, tenantId),
      cortexService.listMateriais(turmaId, token),
    ]).then(([b, m]) => {
      if (!active) return;
      setBoletim(b);
      setMateriais(m);
    });
    return () => {
      active = false;
    };
  }, [turmaId, token, tenantId]);

  return (
    <section
      aria-label="Boletim Escolar Ponderado e Materiais"
      className="bg-white/75 backdrop-blur-xl border border-white/80 rounded-[2rem] shadow-xl p-6 md:p-8 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-800">Boletim Escolar (Média Ponderada)</h3>
            <p className="text-xs text-slate-500">
              Cálculo oficial Cortex · Turma <strong>{turmaId}</strong>
            </p>
          </div>
        </div>

        {boletim && (
          <span
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
              boletim.situacao_geral === "Aprovado"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            {boletim.situacao_geral} · Média {boletim.media_geral_ponderada.toFixed(2)} · Freq.{" "}
            {boletim.taxa_frequencia_geral}%
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <th className="py-2.5 px-3">Disciplina</th>
              <th className="py-2.5 px-3">1º Bim</th>
              <th className="py-2.5 px-3">2º Bim</th>
              <th className="py-2.5 px-3">Média Pond.</th>
              <th className="py-2.5 px-3">Freq.</th>
              <th className="py-2.5 px-3">Situação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(boletim?.disciplinas || []).map((d) => (
              <tr key={d.disciplina} className="hover:bg-slate-50/70">
                <td className="py-3 px-3 font-bold text-slate-800">{d.disciplina}</td>
                <td className="py-3 px-3 text-slate-600">{d.bimestres[1] ?? "—"}</td>
                <td className="py-3 px-3 text-slate-600">{d.bimestres[2] ?? "—"}</td>
                <td className="py-3 px-3 font-black text-amber-700">{d.media_ponderada.toFixed(2)}</td>
                <td className="py-3 px-3 text-slate-600">{d.taxa_frequencia}%</td>
                <td className="py-3 px-3">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      d.situacao === "Aprovado"
                        ? "bg-emerald-50 text-emerald-700"
                        : d.situacao === "Reprovado por Falta"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {d.situacao}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {materiais.length > 0 && (
        <div className="pt-3 border-t border-slate-200/70 space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-sky-600" /> Materiais da Turma
          </h4>
          <div className="flex flex-wrap gap-2">
            {materiais.map((m) => (
              <a
                key={m.id}
                href={m.url}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 text-xs font-bold text-slate-700"
              >
                [{m.tipo}] {m.disciplina} — {m.titulo}
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
