import { Router } from "express";
import { z } from "zod";
import { DEFAULT_TURMA_ID, type HybridDatabase } from "../lib/db.js";
import { sanitizeCsvCell } from "../lib/heimdall.js";
import { requireAuth, type AuthenticatedRequest } from "../lib/jwt.js";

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
  feedback: z.string().optional().default(""),
});

const createEntregaSchema = z.object({
  turma_id: z.string().min(1).max(64).optional(),
  aula_id: z.string().min(1).max(120),
  resposta: z.string().min(1, "Informe a resposta da atividade.").max(4000),
});

export function createAcademicRouter(db: HybridDatabase): Router {
  const router = Router();

  // --- Turmas (escopo por school_tenant_id; aluno vê apenas a própria turma) ---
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

  // --- Notas (Boletim isolado por escola/turma/aluno) ---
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

    const header = ["Turma", "Aluno", "Disciplina", "Atividade", "Nota", "Feedback", "Data"].join(";");
    const lines = notas.map((n) =>
      [
        sanitizeCsvCell(n.turma_id),
        sanitizeCsvCell(n.aluno_email),
        sanitizeCsvCell(n.disciplina),
        sanitizeCsvCell(n.atividade),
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
