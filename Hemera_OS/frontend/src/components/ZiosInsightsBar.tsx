import React, { useEffect, useState } from "react";
import { Award, Brain, Download, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  academicService,
  pentaiaService,
  DEFAULT_SCHOOL_TENANT_ID,
  DEFAULT_TURMA_ID,
} from "@/services/api";

interface RecommendationItem {
  id: string;
  titulo: string;
  prioridade: string;
  engine: string;
}

export const ZiosInsightsBar: React.FC = () => {
  const { user, token } = useAuth();
  const tenantId = user?.schoolTenantId || DEFAULT_SCHOOL_TENANT_ID;
  const turmaId = user?.turmaId || DEFAULT_TURMA_ID;

  const [media, setMedia] = useState<string>("—");
  const [totalNotas, setTotalNotas] = useState(0);
  const [ziosMessage, setZiosMessage] = useState("Carregando diagnóstico proativo ZIOS...");
  const [ziosSource, setZiosSource] = useState("ZIOS");
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    academicService.listNotas(turmaId, token, tenantId).then(async (notas) => {
      if (!active) return;
      setTotalNotas(notas.length);
      const numericMedia =
        notas.length > 0
          ? notas.reduce((acc, item) => acc + Number(item.valor), 0) / notas.length
          : 7.5;
      setMedia(notas.length > 0 ? numericMedia.toFixed(1) : "—");

      const [obs, rec] = await Promise.all([
        pentaiaService.observe({
          user_role: "ALUNO",
          current_page: "boletim",
          user_name: user?.name || "Estudante",
          meta_data: { media_geral: numericMedia },
        }),
        pentaiaService.recommend(token, turmaId),
      ]);
      if (!active) return;
      setZiosMessage(obs.message);
      setZiosSource(obs.source || "ZIOS");
      setRecommendations(rec.recommendations || []);
    });
    return () => {
      active = false;
    };
  }, [turmaId, token, tenantId, user?.name]);

  const handleExportCsv = async () => {
    const csv = await academicService.exportBoletimCsv(turmaId, token, tenantId);
    if (typeof window !== "undefined" && typeof URL.createObjectURL === "function") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `boletim-${turmaId}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    }
    setExportMsg(`Boletim de ${turmaId} exportado em CSV (compatível com Excel).`);
  };

  return (
    <section
      aria-label="Painel Proativo ZIOS e Trilhas TAS"
      className="bg-white/75 backdrop-blur-xl border border-white/80 rounded-[2rem] shadow-xl p-6 md:p-8 space-y-5"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white flex items-center justify-center shadow-md shrink-0">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-lg font-bold text-slate-800">Mentoria Proativa PentaIA</h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-100 text-sky-800 border border-sky-200">
                {ziosSource} · TAS
              </span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">{ziosMessage}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-amber-50 border border-amber-200">
            <Award className="w-5 h-5 text-amber-600" />
            <div>
              <p className="text-[10px] font-bold uppercase text-amber-700">Média ({totalNotas})</p>
              <p className="text-lg font-black text-slate-800 leading-none">{media}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 shadow-sm transition-all"
          >
            <Download className="w-4 h-4 text-amber-600" />
            Exportar Boletim (.csv)
          </button>
        </div>
      </div>

      {exportMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
          {exportMsg}
        </div>
      )}

      {recommendations.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Trilhas TAS:
          </span>
          {recommendations.map((rec) => (
            <span
              key={rec.id}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700"
            >
              {rec.titulo} <em className="text-[10px] text-sky-700 not-italic font-bold">({rec.engine})</em>
            </span>
          ))}
        </div>
      )}
    </section>
  );
};
