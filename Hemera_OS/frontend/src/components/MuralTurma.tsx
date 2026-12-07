import React, { useEffect, useState, useCallback } from "react";
import { Megaphone, Pin, Send, ShieldCheck, Users } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  muralService,
  DEFAULT_SCHOOL_TENANT_ID,
  DEFAULT_TURMA_ID,
  type MuralAvisoItem,
  type TurmaItem,
} from "@/services/api";

interface MuralTurmaProps {
  mode?: "aluno" | "professor";
}

export const MuralTurma: React.FC<MuralTurmaProps> = ({ mode }) => {
  const { user, role, token } = useAuth();
  const effectiveRole = mode || role || "aluno";
  const tenantId = user?.schoolTenantId || DEFAULT_SCHOOL_TENANT_ID;
  const lockedStudentTurma = user?.turmaId || DEFAULT_TURMA_ID;

  const [turmas, setTurmas] = useState<TurmaItem[]>([]);
  const [selectedTurmaId, setSelectedTurmaId] = useState<string>(lockedStudentTurma);
  const [avisos, setAvisos] = useState<MuralAvisoItem[]>([]);
  const [titulo, setTitulo] = useState("");
  const [conteudo, setConteudo] = useState("");
  const [fixado, setFixado] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    muralService.listTurmas(token, effectiveRole, lockedStudentTurma).then((items) => {
      if (!active) return;
      setTurmas(items);
      if (effectiveRole === "aluno") {
        setSelectedTurmaId(lockedStudentTurma);
      } else if (items.length > 0 && !items.some((t) => t.id === selectedTurmaId)) {
        setSelectedTurmaId(items[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, [token, effectiveRole, lockedStudentTurma]);

  const loadAvisos = useCallback(
    async (targetTurmaId: string) => {
      setIsLoading(true);
      setFeedbackError(null);
      try {
        const list = await muralService.listAvisos(targetTurmaId, token, tenantId);
        setAvisos(list);
      } catch (err: unknown) {
        setFeedbackError(err instanceof Error ? err.message : "Erro ao carregar mural da turma.");
      } finally {
        setIsLoading(false);
      }
    },
    [token, tenantId],
  );

  useEffect(() => {
    const activeTurma = effectiveRole === "aluno" ? lockedStudentTurma : selectedTurmaId;
    loadAvisos(activeTurma);
  }, [effectiveRole, lockedStudentTurma, selectedTurmaId, loadAvisos]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !conteudo.trim()) return;

    const targetTurma = effectiveRole === "aluno" ? lockedStudentTurma : selectedTurmaId;
    setIsSubmitting(true);
    setFeedbackError(null);
    try {
      const created = await muralService.createAviso(
        {
          turmaId: targetTurma,
          titulo,
          conteudo,
          fixado: effectiveRole === "professor" && fixado,
          autorNome: user?.name || (effectiveRole === "professor" ? "Professor Hemera" : "Aluno Hemera"),
          autorRole: effectiveRole,
        },
        token,
        tenantId,
      );
      setAvisos((prev) => [created, ...prev].sort((a, b) => Number(b.fixado) - Number(a.fixado)));
      setTitulo("");
      setConteudo("");
      setFixado(false);
    } catch (err: unknown) {
      setFeedbackError(err instanceof Error ? err.message : "Erro ao publicar aviso.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeTurmaId = effectiveRole === "aluno" ? lockedStudentTurma : selectedTurmaId;
  const activeTurmaLabel =
    turmas.find((t) => t.id === activeTurmaId)?.nome || `Turma ${activeTurmaId}`;

  return (
    <section
      aria-label="Mural de Avisos Isolado por Turma"
      className="bg-white/75 backdrop-blur-xl border border-white/80 rounded-[2rem] shadow-xl p-6 md:p-8 space-y-6"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 shadow-sm">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-800">Mural da Turma</h3>
            <p className="text-xs font-medium text-slate-500">
              Canal exclusivo de <span className="font-bold text-slate-700">{activeTurmaLabel}</span>
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 w-fit">
          <ShieldCheck className="w-3.5 h-3.5" />
          Heimdall · Isolado ({activeTurmaId})
        </span>
      </div>

      {/* Seletor de turmas apenas para Professor */}
      {effectiveRole === "professor" && turmas.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Selecionar turma">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 mr-1">
            <Users className="w-3.5 h-3.5" /> Turma:
          </span>
          {turmas.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={selectedTurmaId === t.id}
              onClick={() => setSelectedTurmaId(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                selectedTurmaId === t.id
                  ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                  : "bg-white/80 text-slate-700 border-slate-200 hover:bg-amber-50"
              }`}
            >
              {t.nome}
            </button>
          ))}
        </div>
      )}

      {/* Formulário de publicação */}
      <form onSubmit={handlePublish} className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder={
              effectiveRole === "professor"
                ? "Título do aviso para esta turma..."
                : "Assunto da sua mensagem para a turma..."
            }
            className="md:col-span-2 h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
            required
          />
          {effectiveRole === "professor" ? (
            <label className="flex items-center gap-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={fixado}
                onChange={(e) => setFixado(e.target.checked)}
                className="rounded border-slate-300 text-amber-500"
              />
              <Pin className="w-3.5 h-3.5 text-amber-600" />
              Fixar no topo
            </label>
          ) : (
            <div className="flex items-center justify-center px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-500">
              Visível apenas em {activeTurmaId}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <textarea
            rows={2}
            value={conteudo}
            onChange={(e) => setConteudo(e.target.value)}
            placeholder="Escreva o comunicado, atividade ou dúvida..."
            className="flex-1 p-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
            required
          />
          <button
            type="submit"
            disabled={isSubmitting || !titulo.trim() || !conteudo.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-amber-500 hover:bg-amber-600 shadow-md shadow-amber-500/20 disabled:opacity-50 transition-all self-end"
          >
            <Send className="w-4 h-4" />
            {isSubmitting ? "Publicando..." : "Publicar"}
          </button>
        </div>
      </form>

      {feedbackError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          {feedbackError}
        </div>
      )}

      {/* Lista de avisos isolados */}
      {isLoading ? (
        <p className="text-sm text-slate-500">Carregando avisos da turma...</p>
      ) : avisos.length === 0 ? (
        <div className="p-6 text-center rounded-2xl bg-slate-50/70 border border-dashed border-slate-200 text-sm text-slate-500">
          Nenhum aviso publicado ainda para <strong>{activeTurmaLabel}</strong>.
        </div>
      ) : (
        <div className="space-y-3">
          {avisos.map((aviso) => (
            <article
              key={aviso.id}
              className={`p-4 rounded-2xl border transition-all ${
                aviso.fixado
                  ? "bg-amber-50/70 border-amber-200 shadow-sm"
                  : "bg-white/90 border-slate-200/80 shadow-sm"
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-1.5">
                <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                  {aviso.fixado && <Pin className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                  {aviso.titulo}
                </h4>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 shrink-0">
                  {aviso.autor_role}
                </span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed mb-2">{aviso.conteudo}</p>
              <div className="text-[11px] font-medium text-slate-400">
                Publicado por <span className="text-slate-600 font-semibold">{aviso.autor_nome}</span> · Turma{" "}
                {aviso.turma_id}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
