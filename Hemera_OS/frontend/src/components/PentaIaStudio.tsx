import React, { useEffect, useState } from "react";
import { Award, BookOpenCheck, Brain, CheckCircle2, Download, Eye, EyeOff, Send, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  academicService,
  muralService,
  pentaiaService,
  DEFAULT_SCHOOL_TENANT_ID,
  DEFAULT_TURMA_ID,
  type NotaItem,
  type QuestaoBncc,
  type TurmaItem,
} from "@/services/api";

export const PentaIaStudio: React.FC = () => {
  const { user, token } = useAuth();
  const tenantId = user?.schoolTenantId || DEFAULT_SCHOOL_TENANT_ID;

  const [activeTab, setActiveTab] = useState<"bncc" | "notas" | "zios">("bncc");
  const [turmas, setTurmas] = useState<TurmaItem[]>([]);
  const [selectedTurmaId, setSelectedTurmaId] = useState<string>(DEFAULT_TURMA_ID);

  // BNCC Generator state
  const [tema, setTema] = useState("");
  const [quantidade, setQuantidade] = useState(3);
  const [dificuldade, setDificuldade] = useState("Média");
  const [questoes, setQuestoes] = useState<QuestaoBncc[]>([]);
  const [showGabarito, setShowGabarito] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [publishStatus, setPublishStatus] = useState<string | null>(null);

  // Notas state
  const [notas, setNotas] = useState<NotaItem[]>([]);
  const [alunoEmail, setAlunoEmail] = useState("aluno@hemera.os");
  const [disciplina, setDisciplina] = useState("Matemática");
  const [atividade, setAtividade] = useState("");
  const [valorNota, setValorNota] = useState("9.0");
  const [feedbackNota, setFeedbackNota] = useState("");
  const [notaSavedMsg, setNotaSavedMsg] = useState<string | null>(null);

  // ZIOS chat state
  const [ziosPrompt, setZiosPrompt] = useState("");
  const [ziosReply, setZiosReply] = useState<string | null>(null);
  const [ziosLoading, setZiosLoading] = useState(false);

  useEffect(() => {
    let active = true;
    muralService.listTurmas(token, "professor", DEFAULT_TURMA_ID).then((list) => {
      if (!active) return;
      setTurmas(list);
      if (list.length > 0) setSelectedTurmaId(list[0].id);
    });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    let active = true;
    academicService.listNotas(selectedTurmaId, token, tenantId).then((list) => {
      if (active) setNotas(list);
    });
    return () => {
      active = false;
    };
  }, [selectedTurmaId, token, tenantId]);

  const handleGenerateQuestions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tema.trim()) return;
    setIsGenerating(true);
    setPublishStatus(null);
    try {
      const resp = await pentaiaService.gerarQuestoes({
        tema: tema.trim(),
        quantidade,
        dificuldade,
      });
      setQuestoes(resp.questoes || []);
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePublishToSala = async () => {
    if (questoes.length === 0) return;
    const formatted = questoes
      .map((q, i) => `${i + 1}. ${q.enunciado}\n${q.opcoes.join("\n")}`)
      .join("\n\n");

    await academicService.createAula(
      {
        turma_id: selectedTurmaId,
        modulo: "Avaliações BNCC (PentaIA)",
        titulo: `Banco BNCC — ${tema.trim() || "Exercícios"}`,
        tipo: "EXERCICIO",
        conteudo: formatted,
        ordem: 10,
      },
      token,
      tenantId,
    );
    setPublishStatus(`Atividade publicada na Sala de Aula da turma ${selectedTurmaId}!`);
  };

  const handleSaveNota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alunoEmail.trim() || !atividade.trim()) return;
    setNotaSavedMsg(null);
    const created = await academicService.createNota(
      {
        turma_id: selectedTurmaId,
        aluno_email: alunoEmail.trim(),
        disciplina: disciplina.trim() || "Geral",
        atividade: atividade.trim(),
        valor: Math.max(0, Math.min(10, Number(valorNota) || 0)),
        feedback: feedbackNota.trim(),
      },
      token,
      tenantId,
    );
    setNotas((prev) => [created, ...prev]);
    setAtividade("");
    setFeedbackNota("");
    setNotaSavedMsg(`Nota ${created.valor.toFixed(1)} lançada para ${created.aluno_email} (${selectedTurmaId}).`);
  };

  const handleAskZios = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ziosPrompt.trim()) return;
    setZiosLoading(true);
    try {
      const resp = await pentaiaService.chat({
        message: ziosPrompt.trim(),
        role: "professor",
        user_name: user?.name || "Professor",
        context: { turma_id: selectedTurmaId },
      });
      setZiosReply(resp.reply);
    } finally {
      setZiosLoading(false);
    }
  };

  return (
    <section
      aria-label="Estúdio PentaIA e Gestão Pedagógica"
      className="bg-white/75 backdrop-blur-xl border border-white/80 rounded-[2rem] shadow-xl p-6 md:p-8 space-y-6"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-md">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              Estúdio PentaIA · ZIOS
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
                BNCC Ready
              </span>
            </h3>
            <p className="text-xs font-medium text-slate-500">
              Gere questões alinhadas à BNCC, publique na Sala de Aula e lance notas por turma.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Turma destino PentaIA"
            value={selectedTurmaId}
            onChange={(e) => setSelectedTurmaId(e.target.value)}
            className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700"
          >
            {(turmas.length > 0
              ? turmas
              : [{ id: DEFAULT_TURMA_ID, nome: "9º Ano A — Matutino", periodo: "Matutino", ano_letivo: 2026 }]
            ).map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>

          <div className="flex p-1 rounded-xl bg-slate-100 border border-slate-200/80">
            {(
              [
                { id: "bncc", label: "Questões BNCC" },
                { id: "notas", label: "Lançar Notas" },
                { id: "zios", label: "Copiloto ZIOS" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === tab.id
                    ? "bg-white text-amber-700 shadow-sm border border-amber-200"
                    : "text-slate-600 hover:text-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TAB 1: GERADOR BNCC */}
      {activeTab === "bncc" && (
        <div className="space-y-5">
          <form onSubmit={handleGenerateQuestions} className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50/90 p-4 rounded-2xl border border-slate-200/80">
            <input
              type="text"
              value={tema}
              onChange={(e) => setTema(e.target.value)}
              placeholder="Tema BNCC (ex.: Equações do 2º Grau — EF09MA09)"
              className="md:col-span-6 h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-800"
              required
            />
            <input
              type="number"
              min={1}
              max={10}
              aria-label="Quantidade de questões"
              value={quantidade}
              onChange={(e) => setQuantidade(Number(e.target.value))}
              className="md:col-span-2 h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-800"
            />
            <select
              aria-label="Dificuldade"
              value={dificuldade}
              onChange={(e) => setDificuldade(e.target.value)}
              className="md:col-span-2 h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-700"
            >
              <option value="Fácil">Fácil</option>
              <option value="Média">Média</option>
              <option value="Difícil">Difícil</option>
            </select>
            <button
              type="submit"
              disabled={isGenerating || !tema.trim()}
              className="md:col-span-2 h-10 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {isGenerating ? "Gerando..." : "Gerar BNCC"}
            </button>
          </form>

          {questoes.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  {questoes.length} questão(ões) pronta(s) para revisão
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowGabarito((v) => !v)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 hover:bg-slate-50"
                  >
                    {showGabarito ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showGabarito ? "Ocultar Gabarito" : "Ver Gabarito"}
                  </button>
                  <button
                    type="button"
                    onClick={handlePublishToSala}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <BookOpenCheck className="w-3.5 h-3.5" />
                    Publicar na Sala de Aula
                  </button>
                </div>
              </div>

              {publishStatus && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> {publishStatus}
                </div>
              )}

              <div className="space-y-3">
                {questoes.map((q, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2">
                    <p className="text-sm font-bold text-slate-800">
                      {idx + 1}. {q.enunciado}
                    </p>
                    <ul className="space-y-1 text-xs text-slate-600 pl-2">
                      {q.opcoes.map((opt, optIdx) => (
                        <li key={optIdx}>{opt}</li>
                      ))}
                    </ul>
                    {showGabarito && (
                      <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                        <strong>Gabarito: {q.resposta_correta}</strong> — {q.explicacao}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LANÇAR NOTAS */}
      {activeTab === "notas" && (
        <div className="space-y-4">
          <form onSubmit={handleSaveNota} className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50/90 p-4 rounded-2xl border border-slate-200/80">
            <input
              type="email"
              value={alunoEmail}
              onChange={(e) => setAlunoEmail(e.target.value)}
              placeholder="E-mail do aluno"
              className="md:col-span-3 h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
              required
            />
            <input
              type="text"
              value={disciplina}
              onChange={(e) => setDisciplina(e.target.value)}
              placeholder="Disciplina"
              className="md:col-span-2 h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
              required
            />
            <input
              type="text"
              value={atividade}
              onChange={(e) => setAtividade(e.target.value)}
              placeholder="Nome da avaliação"
              className="md:col-span-3 h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
              required
            />
            <input
              type="number"
              step="0.1"
              min={0}
              max={10}
              aria-label="Valor da nota"
              value={valorNota}
              onChange={(e) => setValorNota(e.target.value)}
              className="md:col-span-2 h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
              required
            />
            <button
              type="submit"
              className="md:col-span-2 h-10 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs inline-flex items-center justify-center gap-1"
            >
              <Award className="w-4 h-4" /> Salvar Nota
            </button>
            <input
              type="text"
              value={feedbackNota}
              onChange={(e) => setFeedbackNota(e.target.value)}
              placeholder="Feedback pedagógico opcional para o aluno..."
              className="md:col-span-12 h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-700"
            />
          </form>

          {notaSavedMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
              {notaSavedMsg}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={async () => {
                const csv = await academicService.exportBoletimCsv(selectedTurmaId, token, tenantId);
                if (typeof window !== "undefined" && typeof URL.createObjectURL === "function") {
                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `boletim-${selectedTurmaId}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }
                setNotaSavedMsg(`Boletim CSV da turma ${selectedTurmaId} exportado com sucesso.`);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-sm"
            >
              <Download className="w-3.5 h-3.5 text-amber-600" />
              Exportar Boletim (.csv)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {notas.map((n) => (
              <div key={n.id} className="p-3.5 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-amber-700 uppercase">{n.disciplina}</p>
                  <p className="text-sm font-bold text-slate-800">{n.atividade}</p>
                  <p className="text-[11px] text-slate-500">{n.aluno_email}</p>
                </div>
                <span className="px-3 py-1 rounded-full text-sm font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {Number(n.valor).toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: COPILOTO ZIOS */}
      {activeTab === "zios" && (
        <div className="space-y-4">
          <form onSubmit={handleAskZios} className="flex gap-2">
            <input
              type="text"
              value={ziosPrompt}
              onChange={(e) => setZiosPrompt(e.target.value)}
              placeholder="Peça uma estratégia didática, rubrica ou adaptação BNCC ao ZIOS..."
              className="flex-1 h-11 px-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-800"
              required
            />
            <button
              type="submit"
              disabled={ziosLoading || !ziosPrompt.trim()}
              className="px-5 h-11 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {ziosLoading ? "Consultando..." : "Perguntar"}
            </button>
          </form>

          {ziosReply && (
            <div className="p-4 rounded-2xl bg-sky-50/80 border border-sky-200 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
              {ziosReply}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
