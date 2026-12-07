import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Award, Brain, Send, ShieldCheck } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import {
  academicService,
  pentaiaService,
  DEFAULT_SCHOOL_TENANT_ID,
  DEFAULT_TURMA_ID,
  type AulaItem,
  type NotaItem,
} from "@/services/api";

interface ChatMessage {
  sender: "user" | "zios";
  text: string;
}

const SalaDeAula = () => {
  const { id } = useParams();
  const { user, role, token } = useAuth();
  const tenantId = user?.schoolTenantId || DEFAULT_SCHOOL_TENANT_ID;
  const turmaId = user?.turmaId || DEFAULT_TURMA_ID;

  const [sidebarTab, setSidebarTab] = useState<"aulas" | "notas" | "zios">("aulas");
  const [aulas, setAulas] = useState<AulaItem[]>([]);
  const [notas, setNotas] = useState<NotaItem[]>([]);
  const [selectedAulaId, setSelectedAulaId] = useState<string>("");
  const [openModules, setOpenModules] = useState<Record<string, boolean>>({});
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [exerciseSubmitted, setExerciseSubmitted] = useState(false);

  // Mentor ZIOS state
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      sender: "zios",
      text: "Olá! Sou o Mentor ZIOS da PentaIA. Pode perguntar qualquer dúvida sobre a aula atual.",
    },
  ]);

  useEffect(() => {
    let active = true;
    Promise.all([
      academicService.listAulas(turmaId, token, tenantId),
      academicService.listNotas(turmaId, token, tenantId),
    ]).then(([aulasData, notasData]) => {
      if (!active) return;
      setAulas(aulasData);
      setNotas(notasData);
      if (aulasData.length > 0) {
        setSelectedAulaId((prev) => prev || aulasData[0].id);
        const expanded: Record<string, boolean> = {};
        aulasData.forEach((a) => {
          expanded[a.modulo] = true;
        });
        setOpenModules(expanded);
      }
    });
    return () => {
      active = false;
    };
  }, [turmaId, token, tenantId, id]);

  const modulos = useMemo(() => {
    const groups = new Map<string, AulaItem[]>();
    for (const aula of aulas) {
      const list = groups.get(aula.modulo) || [];
      list.push(aula);
      groups.set(aula.modulo, list);
    }
    return Array.from(groups.entries()).map(([titulo, conteudos]) => ({
      titulo,
      conteudos: conteudos.sort((a, b) => a.ordem - b.ordem),
    }));
  }, [aulas]);

  const currentAula = useMemo(
    () => aulas.find((a) => a.id === selectedAulaId) || aulas[0],
    [aulas, selectedAulaId],
  );

  const mediaGeral = useMemo(() => {
    if (notas.length === 0) return null;
    const sum = notas.reduce((acc, n) => acc + Number(n.valor), 0);
    return (sum / notas.length).toFixed(1);
  }, [notas]);

  const toggleModule = (titulo: string) => {
    setOpenModules((prev) => ({ ...prev, [titulo]: !prev[titulo] }));
  };

  const getIcon = (tipo: string) => {
    if (tipo === "EXERCICIO") return "fas fa-pencil-alt";
    if (tipo === "TEXTO") return "fas fa-file-alt";
    return "fas fa-play ml-0.5";
  };

  const handleAskZios = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = chatInput.trim();
    if (!question || chatLoading) return;

    setChatMessages((prev) => [...prev, { sender: "user", text: question }]);
    setChatInput("");
    setChatLoading(true);
    try {
      const resp = await pentaiaService.chat({
        message: question,
        role: role || "aluno",
        user_name: user?.name || "Estudante",
        context: { turma_id: turmaId, aula_atual: currentAula?.titulo || "Geral" },
      });
      setChatMessages((prev) => [...prev, { sender: "zios", text: resp.reply }]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <AppLayout role={role === "professor" ? "professor" : "aluno"}>
      <div className="flex flex-col lg:flex-row min-h-[calc(100vh-180px)] max-w-[1800px] mx-auto gap-6 px-6 pb-8">
        {/* Main Content Area */}
        <div className="relative flex flex-col flex-1 min-w-0 overflow-hidden border shadow-2xl glass-card rounded-[2.5rem] bg-white/80 backdrop-blur-xl transition-all duration-300">
          <div className="flex items-center justify-between px-6 py-3 border-b border-slate-200/80 bg-white/70">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {currentAula?.modulo || "Sala de Aula Hemera"}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" /> Turma {turmaId}
            </span>
          </div>

          {!currentAula ? (
            <div className="flex-1 flex items-center justify-center p-12 text-slate-500 text-sm">
              Carregando aulas da turma {turmaId}...
            </div>
          ) : currentAula.tipo === "VIDEO" ? (
            <div className="flex-1 flex flex-col">
              <div className="relative w-full overflow-hidden aspect-video bg-gradient-to-br from-sky-100 via-amber-50 to-indigo-100 border-b border-slate-200">
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-700 p-6 text-center">
                  <div className="w-20 h-20 rounded-full bg-white shadow-lg flex items-center justify-center text-amber-500 mb-4">
                    <i className="text-3xl fas fa-play ml-1" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-800">{currentAula.titulo}</h2>
                  <p className="text-sm text-slate-600 mt-2 max-w-xl">{currentAula.conteudo}</p>
                </div>
              </div>
              <div className="p-8">
                <h3 className="text-lg font-bold text-slate-800 mb-2">Resumo da Videoaula</h3>
                <p className="text-slate-600 leading-relaxed">{currentAula.conteudo}</p>
              </div>
            </div>
          ) : currentAula.tipo === "EXERCICIO" ? (
            <div className="flex flex-col w-full h-full p-8 md:p-10 overflow-y-auto bg-slate-50/50 custom-scrollbar">
              <div className="w-full max-w-3xl mx-auto">
                <span className="px-3 py-1 mb-4 text-xs font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-200 inline-block">
                  <i className="mr-1 fas fa-pencil-alt" /> Atividade Prática
                </span>
                <h2 className="mb-4 text-2xl md:text-3xl font-bold font-display text-slate-800">
                  {currentAula.titulo}
                </h2>

                <div className="p-6 md:p-8 mb-6 bg-white border shadow-sm border-slate-200 rounded-3xl">
                  <p className="mb-6 text-base leading-relaxed text-slate-700 whitespace-pre-line">
                    {currentAula.conteudo}
                  </p>
                  <div className="space-y-3">
                    {["Alternativa A", "Alternativa B", "Alternativa C", "Alternativa D"].map((alt) => (
                      <label
                        key={alt}
                        className={`flex items-center gap-4 p-4 transition border cursor-pointer rounded-2xl ${
                          selectedOption === alt
                            ? "bg-amber-50 border-amber-400"
                            : "bg-slate-50/70 hover:bg-amber-50/40 border-slate-200"
                        }`}
                      >
                        <input
                          type="radio"
                          name="resp"
                          checked={selectedOption === alt}
                          onChange={() => {
                            setSelectedOption(alt);
                            setExerciseSubmitted(false);
                          }}
                          className="w-5 h-5 text-amber-500 border-slate-300"
                        />
                        <span className="font-medium text-slate-800">{alt}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {exerciseSubmitted && (
                  <div className="mb-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-800">
                    Resposta registrada ({selectedOption || "enviada"})! Seu progresso foi salvo para a turma {turmaId}.
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!selectedOption || !currentAula) return;
                      await academicService.submitEntrega(
                        {
                          turma_id: turmaId,
                          aula_id: currentAula.id,
                          resposta: selectedOption,
                          aluno_email: user?.email,
                        },
                        token,
                        tenantId,
                      );
                      setExerciseSubmitted(true);
                    }}
                    disabled={!selectedOption}
                    className="px-8 py-3 font-bold transition shadow-lg bg-amber-500 text-white rounded-xl hover:bg-amber-600 disabled:opacity-50"
                  >
                    Enviar Resposta
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-center w-full h-56 bg-gradient-to-br from-amber-50 via-white to-sky-100 border-b border-slate-200/80">
                <div className="text-center px-6">
                  <div className="flex items-center justify-center w-16 h-16 mx-auto mb-3 bg-white shadow-md rounded-2xl text-amber-600 border border-amber-100">
                    <i className="text-3xl fas fa-file-alt" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-800 font-display">{currentAula.titulo}</h2>
                </div>
              </div>
              <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
                <h1 className="text-2xl md:text-3xl font-bold leading-tight font-display text-slate-800 mb-2">
                  {currentAula.titulo}
                </h1>
                <p className="flex items-center gap-2 mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-6">
                  <i className="far fa-clock" /> {currentAula.modulo}
                </p>
                <div className="leading-relaxed text-slate-700 whitespace-pre-line">
                  {currentAula.conteudo}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sidebar */}
        <div className="w-full lg:w-[410px] flex flex-col glass-card bg-white/80 backdrop-blur-xl border border-white rounded-[2.5rem] shadow-2xl overflow-hidden shrink-0">
          <div className="p-4 border-b bg-slate-50/80 border-slate-200">
            <div className="flex p-1 rounded-xl bg-slate-100/90">
              {(
                [
                  { key: "aulas", icon: "fas fa-list-ul", label: "Aulas" },
                  { key: "notas", icon: "fas fa-award", label: "Notas" },
                  { key: "zios", icon: "fas fa-brain", label: "ZIOS IA" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSidebarTab(tab.key)}
                  className={`flex items-center justify-center flex-1 gap-2 py-2.5 text-sm font-bold transition-all rounded-lg ${
                    sidebarTab === tab.key
                      ? "bg-white text-amber-700 shadow-sm border border-amber-200/80"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <i className={tab.icon} /> {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 px-4 py-4 space-y-4 overflow-y-auto custom-scrollbar">
            {sidebarTab === "aulas" && (
              <div className="space-y-3">
                {modulos.map((modulo) => (
                  <div key={modulo.titulo} className="overflow-hidden bg-white border shadow-sm border-slate-200 rounded-2xl">
                    <button
                      type="button"
                      onClick={() => toggleModule(modulo.titulo)}
                      className="flex items-center justify-between w-full p-4 transition bg-slate-50/80 hover:bg-slate-100/70"
                    >
                      <span className="text-xs font-bold tracking-wider uppercase text-slate-600 text-left">
                        {modulo.titulo}
                      </span>
                      <i
                        className={`text-xs fas fa-chevron-down text-slate-500 transition-transform ${
                          openModules[modulo.titulo] ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {openModules[modulo.titulo] && (
                      <div className="divide-y divide-slate-100">
                        {modulo.conteudos.map((aula) => (
                          <button
                            key={aula.id}
                            type="button"
                            onClick={() => {
                              setSelectedAulaId(aula.id);
                              setSelectedOption("");
                              setExerciseSubmitted(false);
                            }}
                            className={`flex items-center gap-3 p-3 transition border-l-4 hover:bg-amber-50/50 group w-full text-left ${
                              currentAula?.id === aula.id
                                ? "border-amber-500 bg-amber-50/70"
                                : "border-transparent"
                            }`}
                          >
                            <div className="flex items-center justify-center w-8 h-8 bg-white border rounded-full border-slate-200 text-[10px] text-slate-600 shadow-sm shrink-0">
                              <i className={getIcon(aula.tipo)} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold leading-tight text-slate-800 line-clamp-2">
                                {aula.titulo}
                              </p>
                              <p className="text-[10px] text-slate-500 mt-0.5 capitalize">{aula.tipo.toLowerCase()}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {sidebarTab === "notas" && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-sky-50 border border-amber-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-amber-600 shadow-sm">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase text-slate-500">Média na Turma</p>
                      <p className="text-xl font-black text-slate-800">{mediaGeral ?? "—"}</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-slate-600">{notas.length} avaliação(ões)</span>
                </div>

                {notas.length === 0 ? (
                  <p className="text-sm text-center text-slate-500 py-8">
                    Nenhuma nota lançada ainda para {turmaId}.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {notas.map((nota) => (
                      <div key={nota.id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold uppercase text-amber-700">{nota.disciplina}</span>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {Number(nota.valor).toFixed(1)}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-800">{nota.atividade}</p>
                        {nota.feedback && (
                          <p className="text-xs text-slate-600 mt-1">{nota.feedback}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {sidebarTab === "zios" && (
              <div className="flex flex-col h-full min-h-[380px] space-y-3">
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-800">
                  <Brain className="w-4 h-4 text-sky-600" />
                  Mentor ZIOS · Contexto: {currentAula?.titulo || "Geral"}
                </div>

                <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[320px] pr-1">
                  {chatMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl text-xs leading-relaxed ${
                        msg.sender === "user"
                          ? "bg-amber-500 text-white ml-8"
                          : "bg-slate-100 text-slate-800 mr-6 border border-slate-200"
                      }`}
                    >
                      {msg.text}
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAskZios} className="flex gap-2 pt-2 border-t border-slate-200">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Pergunte ao Mentor ZIOS..."
                    className="flex-1 h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={chatLoading || !chatInput.trim()}
                    className="px-3.5 h-10 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default SalaDeAula;
