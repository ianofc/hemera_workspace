import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Users,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  cortexService,
  muralService,
  DEFAULT_TURMA_ID,
  type AlunoItem,
  type DiarioItem,
  type FrequenciaResumoItem,
  type HorarioItem,
  type PlanoAulaItem,
  type TurmaItem,
} from "@/services/api";

export const CortexGestaoPanel: React.FC = () => {
  const { user, token } = useAuth();
  const [tab, setTab] = useState<"turmas" | "chamada" | "diario" | "horarios">("turmas");

  const [turmas, setTurmas] = useState<TurmaItem[]>([]);
  const [selectedTurma, setSelectedTurma] = useState<string>(DEFAULT_TURMA_ID);
  const [alunos, setAlunos] = useState<AlunoItem[]>([]);
  const [freqResumo, setFreqResumo] = useState<FrequenciaResumoItem[]>([]);
  const [diario, setDiario] = useState<DiarioItem[]>([]);
  const [planos, setPlanos] = useState<PlanoAulaItem[]>([]);
  const [horarios, setHorarios] = useState<HorarioItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Forms
  const [novaTurmaNome, setNovaTurmaNome] = useState("");
  const [novaTurmaPeriodo, setNovaTurmaPeriodo] = useState("Matutino");
  const [novoAlunoNome, setNovoAlunoNome] = useState("");
  const [novoAlunoEmail, setNovoAlunoEmail] = useState("");

  const [chamadaData, setChamadaData] = useState("2026-12-07");
  const [chamadaDisc, setChamadaDisc] = useState("Matemática");
  const [presencasMap, setPresencasMap] = useState<Record<string, boolean>>({});

  const [diarioDisc, setDiarioDisc] = useState("Matemática");
  const [diarioConteudo, setDiarioConteudo] = useState("");
  const [planoTitulo, setPlanoTitulo] = useState("");
  const [planoConteudo, setPlanoConteudo] = useState("");

  const [horDia, setHorDia] = useState<"Segunda" | "Terça" | "Quarta" | "Quinta" | "Sexta">("Segunda");
  const [horHora, setHorHora] = useState("07:30");
  const [horDisc, setHorDisc] = useState("");

  useEffect(() => {
    let active = true;
    muralService.listTurmas(token, "professor", DEFAULT_TURMA_ID).then((list) => {
      if (!active) return;
      setTurmas(list);
      if (list.length > 0 && !list.some((t) => t.id === selectedTurma)) {
        setSelectedTurma(list[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    let active = true;
    Promise.all([
      cortexService.listAlunos(selectedTurma, token),
      cortexService.listFrequencias(selectedTurma, token),
      cortexService.listDiario(selectedTurma, token),
      cortexService.listPlanos(selectedTurma, token),
      cortexService.listHorarios(selectedTurma, token),
    ]).then(([al, fr, di, pl, ho]) => {
      if (!active) return;
      setAlunos(al);
      setFreqResumo(fr.resumo || []);
      setDiario(di);
      setPlanos(pl);
      setHorarios(ho);
      const defaults: Record<string, boolean> = {};
      al.forEach((a) => {
        defaults[a.email] = true;
      });
      setPresencasMap(defaults);
    });
    return () => {
      active = false;
    };
  }, [selectedTurma, token]);

  const handleCreateTurma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaTurmaNome.trim()) return;
    const created = await cortexService.createTurma(
      { nome: novaTurmaNome.trim(), periodo: novaTurmaPeriodo },
      token,
    );
    setTurmas((prev) => [...prev, created]);
    setSelectedTurma(created.id);
    setNovaTurmaNome("");
    setStatusMsg(`Turma "${created.nome}" criada com sucesso!`);
  };

  const handleCreateAluno = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoAlunoNome.trim() || !novoAlunoEmail.trim()) return;
    const created = await cortexService.createAluno(
      { turma_id: selectedTurma, nome: novoAlunoNome.trim(), email: novoAlunoEmail.trim() },
      token,
    );
    setAlunos((prev) => [...prev, created]);
    setPresencasMap((prev) => ({ ...prev, [created.email]: true }));
    setNovoAlunoNome("");
    setNovoAlunoEmail("");
    setStatusMsg(`Aluno ${created.nome} matriculado (${created.matricula}).`);
  };

  const handleSaveChamada = async () => {
    if (alunos.length === 0) return;
    await cortexService.saveChamada(
      {
        turma_id: selectedTurma,
        disciplina: chamadaDisc,
        data: chamadaData,
        registros: alunos.map((a) => ({
          aluno_email: a.email,
          presente: presencasMap[a.email] !== false,
        })),
      },
      token,
    );
    const fr = await cortexService.listFrequencias(selectedTurma, token);
    setFreqResumo(fr.resumo || []);
    setStatusMsg(`Chamada de ${chamadaData} (${chamadaDisc}) registrada para ${alunos.length} aluno(s)!`);
  };

  const handleSaveDiario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diarioConteudo.trim()) return;
    const created = await cortexService.createDiario(
      { turma_id: selectedTurma, disciplina: diarioDisc, data: chamadaData, conteudo: diarioConteudo.trim() },
      token,
    );
    setDiario((prev) => [created, ...prev]);
    setDiarioConteudo("");
    setStatusMsg("Registro salvo no Diário de Classe!");
  };

  const handleSavePlano = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planoTitulo.trim() || !planoConteudo.trim()) return;
    const created = await cortexService.createPlano(
      {
        turma_id: selectedTurma,
        disciplina: diarioDisc,
        titulo: planoTitulo.trim(),
        objetivos_bncc: "BNCC Aplicada",
        conteudo: planoConteudo.trim(),
        data: chamadaData,
      },
      token,
    );
    setPlanos((prev) => [created, ...prev]);
    setPlanoTitulo("");
    setPlanoConteudo("");
    setStatusMsg(`Plano de aula "${created.titulo}" salvo!`);
  };

  const handleSaveHorario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!horDisc.trim()) return;
    const slot = await cortexService.upsertHorario(
      {
        turma_id: selectedTurma,
        dia_semana: horDia,
        horario: horHora,
        disciplina: horDisc.trim(),
        professor: user?.name || "Professor Hemera",
      },
      token,
    );
    setHorarios((prev) => [
      ...prev.filter((h) => !(h.dia_semana === slot.dia_semana && h.horario === slot.horario)),
      slot,
    ]);
    setHorDisc("");
    setStatusMsg(`Horário ${horDia} ${horHora} (${slot.disciplina}) salvo no banco!`);
  };

  return (
    <section
      aria-label="Núcleo Escolar Cortex — Gestão Completa"
      className="bg-white/75 backdrop-blur-xl border border-white/80 rounded-[2rem] shadow-xl p-6 md:p-8 space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-amber-600" />
            Núcleo Escolar · Gestão de Turmas, Chamada, Diário e Horários
          </h3>
          <p className="text-xs font-medium text-slate-500">
            Lógica completa herdada do Cortex legado em Node/TS + Aurora Glass Light Mode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Turma ativa Gestão"
            value={selectedTurma}
            onChange={(e) => setSelectedTurma(e.target.value)}
            className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700"
          >
            {turmas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>

          <div className="flex p-1 rounded-xl bg-slate-100 border border-slate-200">
            {(
              [
                { id: "turmas", label: "Turmas & Alunos" },
                { id: "chamada", label: "Chamada" },
                { id: "diario", label: "Diário & Planos" },
                { id: "horarios", label: "Grade Horária" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  tab === item.id
                    ? "bg-white text-amber-700 shadow-sm border border-amber-200"
                    : "text-slate-600 hover:text-slate-800"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {statusMsg}
        </div>
      )}

      {/* TAB 1: TURMAS & ALUNOS */}
      {tab === "turmas" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-3">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-600" /> Nova Turma
            </h4>
            <form onSubmit={handleCreateTurma} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={novaTurmaNome}
                onChange={(e) => setNovaTurmaNome(e.target.value)}
                placeholder="Nome da turma (ex.: 2º Ano A)"
                className="flex-1 h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
                required
              />
              <select
                value={novaTurmaPeriodo}
                onChange={(e) => setNovaTurmaPeriodo(e.target.value)}
                className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
              >
                <option value="Matutino">Matutino</option>
                <option value="Vespertino">Vespertino</option>
                <option value="Integral">Integral</option>
              </select>
              <button type="submit" className="px-4 h-9 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold">
                Criar Turma
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {turmas.map((t) => (
                <div key={t.id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex justify-between text-xs">
                  <strong className="text-slate-800">{t.nome}</strong>
                  <span className="text-slate-500">{t.periodo} · {t.ano_letivo}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-3">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-600" /> Matricular Aluno em {selectedTurma}
            </h4>
            <form onSubmit={handleCreateAluno} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={novoAlunoNome}
                onChange={(e) => setNovoAlunoNome(e.target.value)}
                placeholder="Nome do aluno"
                className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
                required
              />
              <input
                type="email"
                value={novoAlunoEmail}
                onChange={(e) => setNovoAlunoEmail(e.target.value)}
                placeholder="E-mail do aluno"
                className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
                required
              />
              <button type="submit" className="h-9 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold">
                Matricular
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {alunos.map((a) => (
                <div key={a.id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex justify-between items-center text-xs">
                  <div>
                    <strong className="text-slate-800">{a.nome}</strong>
                    <p className="text-[11px] text-slate-500">{a.email}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px]">
                    {a.matricula}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CHAMADA / FREQUÊNCIA */}
      {tab === "chamada" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center bg-slate-50/90 p-4 rounded-2xl border border-slate-200">
            <input
              type="date"
              value={chamadaData}
              onChange={(e) => setChamadaData(e.target.value)}
              className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
            />
            <input
              type="text"
              value={chamadaDisc}
              onChange={(e) => setChamadaDisc(e.target.value)}
              placeholder="Disciplina"
              className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
            />
            <button
              type="button"
              onClick={handleSaveChamada}
              className="px-4 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              Salvar Chamada
            </button>
          </div>

          <div className="space-y-2">
            {alunos.map((a) => {
              const resumo = freqResumo.find((r) => r.aluno_email === a.email);
              const present = presencasMap[a.email] !== false;
              return (
                <div
                  key={a.id}
                  className="p-3 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-800">{a.nome}</p>
                    <p className="text-xs text-slate-500">
                      {a.email} · {resumo ? `Frequência: ${resumo.taxa_frequencia}% (${resumo.faltas} falta(s))` : "100% (sem faltas)"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {resumo?.alerta_evasao && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        <AlertTriangle className="w-3.5 h-3.5" /> Risco (&lt;75%)
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setPresencasMap((prev) => ({ ...prev, [a.email]: !present }))}
                      className={`px-4 py-1.5 rounded-xl text-xs font-bold border ${
                        present
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      {present ? "Presente" : "Falta"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: DIÁRIO & PLANOS DE AULA */}
      {tab === "diario" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={handleSaveDiario} className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-3">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-amber-600" /> Diário de Classe
            </h4>
            <input
              type="text"
              value={diarioDisc}
              onChange={(e) => setDiarioDisc(e.target.value)}
              placeholder="Disciplina"
              className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
            />
            <textarea
              rows={2}
              value={diarioConteudo}
              onChange={(e) => setDiarioConteudo(e.target.value)}
              placeholder="Conteúdo ministrado hoje na turma..."
              className="w-full p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
              required
            />
            <button type="submit" className="px-4 h-9 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold">
              Registrar no Diário
            </button>
            <div className="space-y-2 pt-2">
              {diario.map((d) => (
                <div key={d.id} className="p-3 rounded-xl bg-white border border-slate-200 text-xs">
                  <strong className="text-slate-800">{d.data} · {d.disciplina}</strong>
                  <p className="text-slate-600 mt-1">{d.conteudo}</p>
                </div>
              ))}
            </div>
          </form>

          <form onSubmit={handleSavePlano} className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-3">
            <h4 className="text-sm font-bold text-slate-800">Planos de Aula (BNCC)</h4>
            <input
              type="text"
              value={planoTitulo}
              onChange={(e) => setPlanoTitulo(e.target.value)}
              placeholder="Título do Plano de Aula"
              className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
              required
            />
            <textarea
              rows={2}
              value={planoConteudo}
              onChange={(e) => setPlanoConteudo(e.target.value)}
              placeholder="Objetivos, metodologia e avaliação..."
              className="w-full p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
              required
            />
            <button type="submit" className="px-4 h-9 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold">
              Salvar Plano de Aula
            </button>
            <div className="space-y-2 pt-2">
              {planos.map((p) => (
                <div key={p.id} className="p-3 rounded-xl bg-white border border-slate-200 text-xs">
                  <strong className="text-slate-800">{p.titulo}</strong>
                  <p className="text-slate-600 mt-1">{p.conteudo}</p>
                </div>
              ))}
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: GRADE HORÁRIA REAL */}
      {tab === "horarios" && (
        <div className="space-y-4">
          <form onSubmit={handleSaveHorario} className="grid grid-cols-1 md:grid-cols-4 gap-2 bg-slate-50/90 p-4 rounded-2xl border border-slate-200">
            <select
              value={horDia}
              onChange={(e) => setHorDia(e.target.value as typeof horDia)}
              className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
            >
              {["Segunda", "Terça", "Quarta", "Quinta", "Sexta"].map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <input
              type="text"
              value={horHora}
              onChange={(e) => setHorHora(e.target.value)}
              placeholder="07:30"
              className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
            />
            <input
              type="text"
              value={horDisc}
              onChange={(e) => setHorDisc(e.target.value)}
              placeholder="Disciplina (ex.: Química)"
              className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800"
              required
            />
            <button type="submit" className="h-9 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1">
              <CalendarClock className="w-4 h-4" /> Salvar Horário
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {horarios.map((h) => (
              <div key={h.id} className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
                <span className="text-[11px] font-bold uppercase text-amber-700">{h.dia_semana} · {h.horario}</span>
                <p className="text-sm font-bold text-slate-800 mt-1">{h.disciplina}</p>
                <p className="text-xs text-slate-500">{h.professor}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
