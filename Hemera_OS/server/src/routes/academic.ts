import { Router } from "express";
import { z } from "zod";
import { DEFAULT_TURMA_ID, type HybridDatabase } from "../lib/db.js";
import {
  avaliarSituacaoEscolar,
  calcularMediaPonderada,
  calcularTaxaFrequencia,
} from "../lib/grades.js";
import { sanitizeCsvCell } from "../lib/heimdall.js";
import { requireAuth, type AuthenticatedRequest } from "../lib/jwt.js";

const createTurmaSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  nome: z.string().min(2, "Informe o nome da turma.").max(120),
  periodo: z.string().optional().default("Matutino"),
  ano_letivo: z.number().int().min(2020).max(2040).optional().default(2026),
});

const createAlunoSchema = z.object({
  turma_id: z.string().min(1).max(64),
  nome: z.string().min(2, "Informe o nome do aluno.").max(150),
  email: z.string().email("E-mail do aluno inválido."),
  matricula: z.string().max(64).optional(),
});

const frequenciaBatchSchema = z.object({
  turma_id: z.string().min(1).max(64),
  disciplina: z.string().min(1).max(120).default("Geral"),
  data: z.string().min(8).max(20),
  registros: z
    .array(
      z.object({
        aluno_email: z.string().email(),
        presente: z.boolean(),
        justificativa: z.string().optional().default(""),
      }),
    )
    .min(1),
});

const createDiarioSchema = z.object({
  turma_id: z.string().min(1).max(64),
  disciplina: z.string().min(1).max(120),
  data: z.string().min(8).max(20),
  conteudo: z.string().min(2).max(4000),
  observacoes: z.string().optional().default(""),
});

const createPlanoSchema = z.object({
  turma_id: z.string().min(1).max(64),
  disciplina: z.string().min(1).max(120),
  titulo: z.string().min(2).max(200),
  objetivos_bncc: z.string().optional().default(""),
  conteudo: z.string().min(2).max(6000),
  data: z.string().min(8).max(20),
});

const upsertHorarioSchema = z.object({
  turma_id: z.string().min(1).max(64),
  dia_semana: z.enum(["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]),
  horario: z.string().min(4).max(20),
  disciplina: z.string().min(1).max(120),
  professor: z.string().optional(),
});

const createMaterialSchema = z.object({
  turma_id: z.string().min(1).max(64),
  disciplina: z.string().min(1).max(120),
  titulo: z.string().min(2).max(200),
  url: z.string().min(4).max(500),
  tipo: z.string().optional().default("PDF"),
});

const createMuralSchema = z.object({
  turma_id: z.string().min(1).max(64).optional(),
  titulo: z.string().min(1, "Informe o título do aviso.").max(200),
  conteudo: z.string().min(1, "Informe o conteúdo do aviso.").max(4000),
  fixado: z.boolean().optional().default(false),
});

const createAulaSchema = z.object({
  turma_id: z.string().min(1).max(64),
  modulo: z.string().min(1).max(160),
  titulo: z.string().min(1).max(200),
  tipo: z.enum(["VIDEO", "TEXTO", "EXERCICIO"]).default("TEXTO"),
  conteudo: z.string().min(1),
  ordem: z.number().int().positive().optional().default(1),
});

const createNotaSchema = z.object({
  turma_id: z.string().min(1).max(64),
  aluno_email: z.string().email(),
  disciplina: z.string().min(1).max(120),
  atividade: z.string().min(1).max(160),
  valor: z.number().min(0).max(10),
  peso: z.number().positive().max(10).optional().default(1),
  bimestre: z.number().int().min(1).max(4).optional().default(1),
  feedback: z.string().optional().default(""),
});

const createEntregaSchema = z.object({
  turma_id: z.string().min(1).max(64).optional(),
  aula_id: z.string().min(1).max(120),
  resposta: z.string().min(1, "Informe a resposta da atividade.").max(4000),
});

export function createAcademicRouter(db: HybridDatabase): Router {
  const router = Router();

  // --- CRUD Turmas (escopo por school_tenant_id; aluno vê apenas a própria turma) ---
  router.get("/api/turmas", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const allTurmas = await db.listTurmas(claims.school_tenant_id);

    if (claims.role === "aluno") {
      const ownTurma = claims.turma_id || DEFAULT_TURMA_ID;
      const filtered = allTurmas.filter((t) => t.id === ownTurma);
      res.json({
        school_tenant_id: claims.school_tenant_id,
        turmas:
          filtered.length > 0
            ? filtered
            : [{ id: ownTurma, nome: `Turma ${ownTurma}`, periodo: "Matutino", ano_letivo: 2026 }],
      });
      return;
    }

    res.json({
      school_tenant_id: claims.school_tenant_id,
      turmas: allTurmas,
    });
  });

  router.post("/api/turmas", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores/gestores podem criar turmas." });
      return;
    }
    const parsed = createTurmaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados de turma inválidos." });
      return;
    }
    const turma = db.createTurma({
      school_tenant_id: claims.school_tenant_id,
      ...parsed.data,
    });
    res.status(201).json({ turma });
  });

  router.delete("/api/turmas/:id", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores/gestores podem remover turmas." });
      return;
    }
    const deleted = db.deleteTurma(claims.school_tenant_id, String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: "Turma não encontrada." });
      return;
    }
    res.json({ deleted: true, id: req.params.id });
  });

  // --- CRUD Alunos / Matrícula (Cortex AlunoForm) ---
  router.get("/api/alunos", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const requestedTurma = typeof req.query.turma_id === "string" ? req.query.turma_id.trim() : undefined;
    if (claims.role === "aluno") {
      const own = db
        .listAlunos(claims.school_tenant_id, claims.turma_id || DEFAULT_TURMA_ID)
        .filter((a) => a.email.toLowerCase() === claims.email.toLowerCase());
      res.json({ alunos: own });
      return;
    }
    res.json({ alunos: db.listAlunos(claims.school_tenant_id, requestedTurma) });
  });

  router.post("/api/alunos", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores/gestores podem matricular alunos." });
      return;
    }
    const parsed = createAlunoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados de aluno inválidos." });
      return;
    }
    const aluno = db.createAluno({
      school_tenant_id: claims.school_tenant_id,
      ...parsed.data,
    });
    res.status(201).json({ aluno });
  });

  router.patch("/api/alunos/:id", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores/gestores podem transferir alunos." });
      return;
    }
    const novaTurma = String(req.body?.turma_id || "").trim();
    if (!novaTurma) {
      res.status(400).json({ error: "Informe turma_id de destino." });
      return;
    }
    const updated = db.updateAlunoTurma(claims.school_tenant_id, String(req.params.id), novaTurma);
    if (!updated) {
      res.status(404).json({ error: "Aluno não encontrado." });
      return;
    }
    res.json({ updated: true, id: req.params.id, turma_id: novaTurma });
  });

  router.delete("/api/alunos/:id", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores/gestores podem remover matrícula." });
      return;
    }
    const deleted = db.deleteAluno(claims.school_tenant_id, String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: "Aluno não encontrado." });
      return;
    }
    res.json({ deleted: true, id: req.params.id });
  });

  // --- Frequências / Chamada Diária (Cortex PresencaForm) ---
  router.get("/api/frequencias", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma = String(req.query.turma_id || userTurma).trim();
    if (claims.role === "aluno" && requestedTurma !== userTurma) {
      res.status(403).json({ error: "Acesso negado: frequência isolada por turma (Heimdall)." });
      return;
    }

    const alunoFilter = claims.role === "aluno" ? claims.email : undefined;
    const registros = db.listFrequencias(claims.school_tenant_id, requestedTurma, alunoFilter);

    const byAluno = new Map<string, { total: number; presencas: number }>();
    for (const r of registros) {
      const cur = byAluno.get(r.aluno_email) || { total: 0, presencas: 0 };
      cur.total += 1;
      if (r.presente) cur.presencas += 1;
      byAluno.set(r.aluno_email, cur);
    }

    const resumo = Array.from(byAluno.entries()).map(([aluno_email, stats]) => {
      const taxa = calcularTaxaFrequencia(stats.total, stats.presencas);
      return {
        aluno_email,
        total_aulas: stats.total,
        presencas: stats.presencas,
        faltas: stats.total - stats.presencas,
        taxa_frequencia: taxa,
        alerta_evasao: taxa < 75.0,
      };
    });

    res.json({ turma_id: requestedTurma, registros, resumo });
  });

  router.post("/api/frequencias", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores podem lançar chamada." });
      return;
    }
    const parsed = frequenciaBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados de chamada inválidos." });
      return;
    }
    const saved = db.saveFrequenciasBatch(
      parsed.data.registros.map((r) => ({
        school_tenant_id: claims.school_tenant_id,
        turma_id: parsed.data.turma_id,
        disciplina: parsed.data.disciplina,
        data: parsed.data.data,
        aluno_email: r.aluno_email,
        presente: r.presente,
        justificativa: r.justificativa,
      })),
    );
    res.status(201).json({ salvos: saved.length, registros: saved });
  });

  // --- Diário de Classe & Planos de Aula (Cortex DiarioForm & PlanoDeAulaForm) ---
  router.get("/api/diario", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma = String(req.query.turma_id || userTurma).trim();
    if (claims.role === "aluno" && requestedTurma !== userTurma) {
      res.status(403).json({ error: "Acesso negado: diário isolado por turma (Heimdall)." });
      return;
    }
    res.json({ turma_id: requestedTurma, registros: db.listDiario(claims.school_tenant_id, requestedTurma) });
  });

  router.post("/api/diario", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores podem registrar no diário de classe." });
      return;
    }
    const parsed = createDiarioSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados de diário inválidos." });
      return;
    }
    const registro = db.createDiario({
      school_tenant_id: claims.school_tenant_id,
      autor_nome: claims.name || claims.email,
      ...parsed.data,
    });
    res.status(201).json({ registro });
  });

  router.get("/api/planos-aula", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma = String(req.query.turma_id || userTurma).trim();
    if (claims.role === "aluno" && requestedTurma !== userTurma) {
      res.status(403).json({ error: "Acesso negado: planos de aula isolados por turma." });
      return;
    }
    res.json({ turma_id: requestedTurma, planos: db.listPlanosAula(claims.school_tenant_id, requestedTurma) });
  });

  router.post("/api/planos-aula", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores podem criar planos de aula." });
      return;
    }
    const parsed = createPlanoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados de plano inválidos." });
      return;
    }
    const plano = db.createPlanoAula({
      school_tenant_id: claims.school_tenant_id,
      ...parsed.data,
    });
    res.status(201).json({ plano });
  });

  // --- Grade Horária Real (Cortex salvar_horario / grade_horaria) ---
  router.get("/api/horarios", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma =
      claims.role === "aluno"
        ? userTurma
        : typeof req.query.turma_id === "string"
          ? req.query.turma_id.trim()
          : undefined;
    res.json({ horarios: db.listHorarios(claims.school_tenant_id, requestedTurma) });
  });

  router.put("/api/horarios", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores/gestores podem editar a grade horária." });
      return;
    }
    const parsed = upsertHorarioSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados de horário inválidos." });
      return;
    }
    const slot = db.upsertHorario({
      school_tenant_id: claims.school_tenant_id,
      turma_id: parsed.data.turma_id,
      dia_semana: parsed.data.dia_semana,
      horario: parsed.data.horario,
      disciplina: parsed.data.disciplina,
      professor: parsed.data.professor || claims.name || claims.email,
    });
    res.json({ horario: slot });
  });

  // --- Materiais da Turma (Cortex MaterialForm) ---
  router.get("/api/materiais", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma = String(req.query.turma_id || userTurma).trim();
    if (claims.role === "aluno" && requestedTurma !== userTurma) {
      res.status(403).json({ error: "Acesso negado: materiais isolados por turma." });
      return;
    }
    res.json({ turma_id: requestedTurma, materiais: db.listMateriais(claims.school_tenant_id, requestedTurma) });
  });

  router.post("/api/materiais", requireAuth, (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores podem publicar materiais." });
      return;
    }
    const parsed = createMaterialSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados de material inválidos." });
      return;
    }
    const material = db.createMaterial({
      school_tenant_id: claims.school_tenant_id,
      ...parsed.data,
    });
    res.status(201).json({ material });
  });

  // --- Boletim Consolidado com Média Ponderada + Frequência (Cortex grade_service) ---
  router.get("/api/boletim", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma = String(req.query.turma_id || userTurma).trim();
    if (claims.role === "aluno" && requestedTurma !== userTurma) {
      res.status(403).json({ error: "Acesso negado: boletim isolado por turma (Heimdall)." });
      return;
    }

    const alunoEmail =
      claims.role === "aluno"
        ? claims.email
        : typeof req.query.aluno_email === "string" && req.query.aluno_email.trim()
          ? req.query.aluno_email.trim()
          : undefined;

    const notas = await db.listNotas(claims.school_tenant_id, requestedTurma, alunoEmail);
    const freq = db.listFrequencias(claims.school_tenant_id, requestedTurma, alunoEmail);

    const byDisciplina = new Map<string, typeof notas>();
    for (const n of notas) {
      const list = byDisciplina.get(n.disciplina) || [];
      list.push(n);
      byDisciplina.set(n.disciplina, list);
    }

    const totalFreqGeral = freq.length;
    const presencasGeral = freq.filter((f) => f.presente).length;
    const taxaGeral = calcularTaxaFrequencia(totalFreqGeral, presencasGeral);

    const disciplinas = Array.from(byDisciplina.entries()).map(([disciplina, list]) => {
      const mediaPonderada = calcularMediaPonderada(
        list.map((n) => ({ valor: n.valor, peso: n.peso })),
      );
      const discFreq = freq.filter((f) => f.disciplina.toLowerCase() === disciplina.toLowerCase());
      const taxa =
        discFreq.length > 0
          ? calcularTaxaFrequencia(discFreq.length, discFreq.filter((f) => f.presente).length)
          : taxaGeral;

      const bimestres: Record<number, number | null> = { 1: null, 2: null, 3: null, 4: null };
      for (const b of [1, 2, 3, 4]) {
        const bNotas = list.filter((n) => (n.bimestre || 1) === b);
        if (bNotas.length > 0) {
          bimestres[b] = calcularMediaPonderada(bNotas.map((n) => ({ valor: n.valor, peso: n.peso })));
        }
      }

      return {
        disciplina,
        bimestres,
        media_ponderada: mediaPonderada,
        taxa_frequencia: taxa,
        situacao: avaliarSituacaoEscolar(mediaPonderada, taxa),
        avaliacoes: list.length,
      };
    });

    const mediaGeral = calcularMediaPonderada(notas.map((n) => ({ valor: n.valor, peso: n.peso })));

    res.json({
      turma_id: requestedTurma,
      aluno_email: alunoEmail || "turma-completa",
      media_geral_ponderada: mediaGeral,
      taxa_frequencia_geral: taxaGeral,
      situacao_geral: avaliarSituacaoEscolar(mediaGeral, taxaGeral),
      disciplinas,
    });
  });

  // --- Mural de Avisos (Isolamento Zero-Trust por school_tenant_id + turma_id) ---
  router.get("/api/mural", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma = String(req.query.turma_id || userTurma).trim();

    if (claims.role === "aluno" && requestedTurma !== userTurma) {
      res.status(403).json({
        error: "Acesso negado: mural isolado por turma (Heimdall).",
      });
      return;
    }

    const avisos = await db.listMuralAvisos(claims.school_tenant_id, requestedTurma);
    res.json({
      turma_id: requestedTurma,
      school_tenant_id: claims.school_tenant_id,
      avisos,
    });
  });

  router.post("/api/mural", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const parsed = createMuralSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados inválidos." });
      return;
    }

    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const targetTurma = (parsed.data.turma_id || userTurma).trim();

    if (claims.role === "aluno" && targetTurma !== userTurma) {
      res.status(403).json({
        error: "Acesso negado: não é permitido publicar no mural de outra turma (Heimdall).",
      });
      return;
    }

    const aviso = await db.createMuralAviso({
      school_tenant_id: claims.school_tenant_id,
      turma_id: targetTurma,
      titulo: parsed.data.titulo.trim(),
      conteudo: parsed.data.conteudo.trim(),
      autor_nome: claims.name || claims.email,
      autor_role: claims.role,
      fixado: claims.role === "professor" && Boolean(parsed.data.fixado),
    });

    res.status(201).json({ aviso });
  });

  // --- Aulas / Módulos (SalaDeAula isolada por turma) ---
  router.get("/api/aulas", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma = String(req.query.turma_id || userTurma).trim();

    if (claims.role === "aluno" && requestedTurma !== userTurma) {
      res.status(403).json({ error: "Acesso negado: aulas isoladas por turma (Heimdall)." });
      return;
    }

    const aulas = await db.listAulas(claims.school_tenant_id, requestedTurma);
    res.json({ turma_id: requestedTurma, aulas });
  });

  router.post("/api/aulas", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores podem criar aulas." });
      return;
    }
    const parsed = createAulaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados de aula inválidos." });
      return;
    }
    const aula = await db.createAula({
      school_tenant_id: claims.school_tenant_id,
      ...parsed.data,
    });
    res.status(201).json({ aula });
  });

  // --- Notas (Boletim isolado por escola/turma/aluno com peso e bimestre) ---
  router.get("/api/notas", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma = String(req.query.turma_id || userTurma).trim();

    if (claims.role === "aluno" && requestedTurma !== userTurma) {
      res.status(403).json({ error: "Acesso negado: notas isoladas por turma (Heimdall)." });
      return;
    }

    const alunoFilter =
      claims.role === "aluno"
        ? claims.email
        : typeof req.query.aluno_email === "string"
          ? req.query.aluno_email
          : undefined;

    const notas = await db.listNotas(claims.school_tenant_id, requestedTurma, alunoFilter);
    res.json({ turma_id: requestedTurma, notas });
  });

  router.post("/api/notas", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    if (claims.role !== "professor") {
      res.status(403).json({ error: "Apenas professores podem lançar notas." });
      return;
    }
    const parsed = createNotaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados de nota inválidos." });
      return;
    }
    const nota = await db.createNota({
      school_tenant_id: claims.school_tenant_id,
      ...parsed.data,
    });
    res.status(201).json({ nota });
  });

  // --- Entregas de Exercícios (SalaDeAula) ---
  router.get("/api/entregas", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma = String(req.query.turma_id || userTurma).trim();

    if (claims.role === "aluno" && requestedTurma !== userTurma) {
      res.status(403).json({ error: "Acesso negado: entregas isoladas por turma (Heimdall)." });
      return;
    }

    const alunoFilter = claims.role === "aluno" ? claims.email : undefined;
    const entregas = await db.listEntregas(claims.school_tenant_id, requestedTurma, alunoFilter);
    res.json({ turma_id: requestedTurma, entregas });
  });

  router.post("/api/entregas", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const parsed = createEntregaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados da entrega inválidos." });
      return;
    }

    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const targetTurma = (parsed.data.turma_id || userTurma).trim();
    if (claims.role === "aluno" && targetTurma !== userTurma) {
      res.status(403).json({ error: "Acesso negado: não é permitido enviar atividade para outra turma." });
      return;
    }

    const entrega = await db.createEntrega({
      school_tenant_id: claims.school_tenant_id,
      turma_id: targetTurma,
      aula_id: parsed.data.aula_id,
      aluno_email: claims.email,
      resposta: parsed.data.resposta.trim(),
    });
    res.status(201).json({ entrega });
  });

  // --- Exportação de Boletim CSV (UTF-8 com BOM para Excel + Anti-Formula Injection) ---
  router.get("/api/relatorios/boletim.csv", requireAuth, async (req: AuthenticatedRequest, res) => {
    const claims = req.user!;
    const userTurma = claims.turma_id || DEFAULT_TURMA_ID;
    const requestedTurma = String(req.query.turma_id || userTurma).trim();

    if (claims.role === "aluno" && requestedTurma !== userTurma) {
      res.status(403).json({ error: "Acesso negado: boletim isolado por turma (Heimdall)." });
      return;
    }

    const alunoFilter = claims.role === "aluno" ? claims.email : undefined;
    const notas = await db.listNotas(claims.school_tenant_id, requestedTurma, alunoFilter);

    const header = ["Turma", "Aluno", "Disciplina", "Atividade", "Bimestre", "Peso", "Nota", "Feedback", "Data"].join(";");
    const lines = notas.map((n) =>
      [
        sanitizeCsvCell(n.turma_id),
        sanitizeCsvCell(n.aluno_email),
        sanitizeCsvCell(n.disciplina),
        sanitizeCsvCell(n.atividade),
        sanitizeCsvCell(n.bimestre || 1),
        sanitizeCsvCell(n.peso || 1),
        sanitizeCsvCell(Number(n.valor).toFixed(1)),
        sanitizeCsvCell(n.feedback),
        sanitizeCsvCell(n.criado_em),
      ].join(";"),
    );

    const csvContent = `\uFEFF${[header, ...lines].join("\r\n")}\r\n`;
    const safeTurmaSlug = requestedTurma.replace(/[^a-zA-Z0-9_-]/g, "_");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="boletim-${safeTurmaSlug}.csv"`);
    res.send(csvContent);
  });

  return router;
}
