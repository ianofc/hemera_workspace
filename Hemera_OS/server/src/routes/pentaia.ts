import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { generateGeminiText } from "../lib/gemini.js";
import { requireAuth, type AuthenticatedRequest } from "../lib/jwt.js";
import {
  askPentaIaZios,
  fetchPentaIaHeimdallCheck,
  fetchPentaIaTasTrends,
  getPentaIaEndpoints,
} from "../lib/pentaiaClient.js";

const chatSchema = z.object({
  message: z.string().min(1),
  role: z.string().default("aluno"),
  user_name: z.string().default("Usuário Hemera"),
  context: z.record(z.unknown()).optional().default({}),
});

const questionSchema = z.object({
  tema: z.string().min(1),
  quantidade: z.number().int().min(1).max(20).optional().default(5),
  dificuldade: z.string().optional().default("Média"),
});

const lessonPlanSchema = z.object({
  tema: z.string().min(1),
  disciplina: z.string().min(1),
  nivel: z.string().min(1),
  duracao: z.string().optional().default("50 min"),
  metodologia: z.string().optional().default("Aprendizagem Ativa"),
});

const observeSchema = z.object({
  user_role: z.string(),
  current_page: z.string(),
  user_name: z.string(),
  meta_data: z.record(z.unknown()).optional().default({}),
});

const performanceEventSchema = z.object({
  aluno_id: z.union([z.string(), z.number()]),
  turma_id: z.union([z.string(), z.number()]),
  evento: z.record(z.unknown()),
});

const gorjeioSchema = z.object({
  recipient_id: z.string().min(1),
  content_type: z.string().optional().default("text/plain"),
  payload: z.string().min(1),
  ephemeral_timer: z.number().int().min(0).max(604800).optional().default(0),
});

function isStrictBase64(value: string): boolean {
  if (!value || value.length % 4 !== 0) return false;
  return /^[A-Za-z0-9+/]+={0,2}$/.test(value);
}

export function createPentaIaRouter(): Router {
  const router = Router();

  // --- Health Check PentaIA BFF Adapter (Fonte de verdade: MultiVerso IO/pentaia) ---
  const healthHandler = (_req: import("express").Request, res: import("express").Response) => {
    const upstream = getPentaIaEndpoints();
    res.json({
      status: "active",
      system: "PentaIA Unified Node Engine",
      adapter_mode: "bff-adapter",
      source_of_truth: "MultiVerso IO/pentaia",
      upstream: {
        zios: upstream.zios,
        tas: upstream.tas,
        iris: upstream.iris,
        mercurio: upstream.mercurio,
        remote_enabled: upstream.remoteEnabled,
      },
      modules: ["ZIOS", "TAS", "IRIS", "Mercurio", "Heimdall", "Education", "Chat", "Gorjeio"],
      gemini_configured: Boolean((process.env.GEMINI_API_KEY || "").trim()),
      security: { heimdall: "active" },
    });
  };
  router.get("/api/ai/health", healthHandler);
  router.get("/api/pentaia/health", healthHandler);

  // --- Universal Pedagogical Chat (ZIOS via PentaIA Mesh + fallback local) ---
  const chatHandler = async (req: import("express").Request, res: import("express").Response) => {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Payload inválido." });
      return;
    }

    const { message, role, user_name, context } = parsed.data;
    try {
      const upstreamReply = await askPentaIaZios({
        message,
        userId: user_name,
        mode: "pedagogico",
      });
      if (upstreamReply) {
        res.json({
          status: "success",
          reply: upstreamReply.reply,
          agent_type: role,
          provider: upstreamReply.provider,
          source: "pentaia-mesh",
        });
        return;
      }

      const prompt = `Usuário: ${user_name} (papel: ${role}). Contexto: ${JSON.stringify(context)}.\nMensagem: ${message}`;
      const result = await generateGeminiText(
        prompt,
        "Você é ZIOS, mentor pedagógico da PentaIA no Hemera OS. Responda em português de forma clara, acolhedora e objetiva.",
      );
      const reply =
        result.text ||
        `Olá ${user_name}! Como mentor ZIOS (${role}), recebi sua solicitação sobre "${message}". Recomendo organizar o estudo em blocos curtos e revisar os exercícios da sua turma.`;

      res.json({
        status: "success",
        reply,
        agent_type: role,
        provider: result.provider,
        source: "hemera-local-fallback",
      });
    } catch (err: unknown) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Erro ao consultar motor ZIOS.",
      });
    }
  };
  router.post("/api/ai/chat", chatHandler);
  router.post("/v1/chat/interact", chatHandler);

  // --- Gerador de Questões BNCC (Education) ---
  const gerarQuestoesHandler = async (req: import("express").Request, res: import("express").Response) => {
    const parsed = questionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Payload inválido." });
      return;
    }

    const { tema, quantidade, dificuldade } = parsed.data;
    try {
      const prompt = `Crie ${quantidade} questões de múltipla escolha alinhadas à BNCC sobre "${tema}" (dificuldade: ${dificuldade}). Retorne ESTRITAMENTE um array JSON com campos: enunciado, opcoes (5 strings), resposta_correta, explicacao.`;
      const result = await generateGeminiText(prompt);

      if (result.text) {
        const cleaned = result.text.replace(/```json/gi, "").replace(/```/g, "").trim();
        const questoes = JSON.parse(cleaned);
        res.json({ questoes, provider: result.provider });
        return;
      }

      const fallbackQuestoes = Array.from({ length: quantidade }, (_, idx) => ({
        enunciado: `Questão ${idx + 1} (${dificuldade}) sobre ${tema}: qual alternativa representa corretamente o conceito central?`,
        opcoes: [
          `A) Aplicação direta de ${tema} em contexto escolar`,
          `B) Interpretação parcial sem validação conceitual`,
          `C) Hipótese alternativa fora do escopo da BNCC`,
          `D) Generalização sem base experimental`,
          `E) Nenhuma das alternativas anteriores`,
        ],
        resposta_correta: "A",
        explicacao: `A alternativa A sintetiza corretamente a aplicação pedagógica de ${tema}.`,
      }));

      res.json({ questoes: fallbackQuestoes, provider: result.provider });
    } catch (err: unknown) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Erro ao gerar questões BNCC.",
      });
    }
  };
  router.post("/api/ai/gerar-questoes", gerarQuestoesHandler);
  router.post("/gerar-questoes", gerarQuestoesHandler);

  // --- Plano de Aula BNCC ---
  const lessonPlanHandler = async (req: import("express").Request, res: import("express").Response) => {
    const parsed = lessonPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Payload inválido." });
      return;
    }
    const { tema, disciplina, nivel, duracao, metodologia } = parsed.data;
    const result = await generateGeminiText(
      `Elabore um plano de aula objetivo (${duracao}) de ${disciplina} sobre "${tema}" para ${nivel} usando ${metodologia}, alinhado à BNCC.`,
    );
    const plano =
      result.text ||
      `# Plano de Aula: ${tema}\n- Disciplina: ${disciplina} (${nivel})\n- Duração: ${duracao}\n- Metodologia: ${metodologia}\n\n1. Abertura contextualizada (10 min)\n2. Desenvolvimento prático guiado (25 min)\n3. Avaliação formativa e fechamento (15 min)`;

    res.json({ plano, provider: result.provider });
  };
  router.post("/api/ai/lesson-plan", lessonPlanHandler);
  router.post("/lesson-plan", lessonPlanHandler);

  // --- ZIOS Proactive Observer ---
  const observeHandler = (req: import("express").Request, res: import("express").Response) => {
    const parsed = observeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Payload inválido." });
      return;
    }

    const { user_role, current_page, user_name, meta_data } = parsed.data;
    const roleUpper = user_role.toUpperCase();

    if (meta_data.risk_detected === true) {
      res.json({
        should_speak: true,
        emotion: "protective",
        source: "HEIMDALL",
        message: `Segurança em primeiro lugar, ${user_name}. Detectamos um comportamento anômalo e o Heimdall elevou o nível do escudo.`,
      });
      return;
    }

    if (current_page.includes("diario") && roleUpper === "PROFESSOR" && meta_data.turma_nova) {
      res.json({
        should_speak: true,
        emotion: "excited",
        source: "ZIOS",
        message: `Ei ${user_name}! Essa turma é nova por aqui. O TAS sugere um Plano de Aula focado em integração para hoje.`,
      });
      return;
    }

    if (current_page.includes("boletim") && roleUpper === "ALUNO") {
      const media = Number(meta_data.media_geral ?? 7.0);
      if (media < 6.0) {
        res.json({
          should_speak: true,
          emotion: "concerned",
          source: "ZIOS",
          message: `Notei que sua média (${media.toFixed(1)}) oscilou, ${user_name}. O TAS preparou uma trilha de reforço guiada para você.`,
        });
        return;
      }
    }

    res.json({
      should_speak: false,
      emotion: "calm",
      source: "ZIOS",
      message: "Tudo em equilíbrio no ambiente escolar.",
    });
  };
  router.post("/api/ai/proactive/observe", observeHandler);
  router.post("/v1/proactive/observe", observeHandler);

  // --- TAS Performance Webhook ---
  const perfHandler = (req: import("express").Request, res: import("express").Response) => {
    const parsed = performanceEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Payload inválido." });
      return;
    }
    const valor = Number(parsed.data.evento.valor ?? 10);
    const needsReinforcement = valor < 6.0;
    res.json({
      status: "analyzed",
      source: "TAS",
      aluno_id: parsed.data.aluno_id,
      turma_id: parsed.data.turma_id,
      needs_reinforcement: needsReinforcement,
      recommendation: needsReinforcement
        ? "Ativar trilha de reforço gamificada com exercícios graduais."
        : "Manter ritmo atual e sugerir desafio de aprofundamento.",
    });
  };
  router.post("/api/ai/proactive/analyze-performance", perfHandler);
  router.post("/proactive/analyze-performance", perfHandler);

  // --- TAS Study Trail Recommendations (Mesh PentaIA + fallback local) ---
  router.get("/api/ai/tas/recommend", requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const upstreamTrends = await fetchPentaIaTasTrends();
    if (upstreamTrends && upstreamTrends.length > 0) {
      res.json({
        source: "TAS (PentaIA Mesh)",
        turma_id: user.turma_id,
        recommendations: upstreamTrends,
      });
      return;
    }
    res.json({
      source: "TAS",
      turma_id: user.turma_id,
      recommendations: [
        { id: "rec-1", titulo: "Revisão Interativa — Equações do 2º Grau", prioridade: "alta", engine: "Accumbens" },
        { id: "rec-2", titulo: "Mapa Mental — Óptica Geométrica", prioridade: "media", engine: "SARA" },
      ],
    });
  });

  // --- Heimdall Security Check (Mesh PentaIA + fallback local) ---
  const heimdallHandler = async (req: import("express").Request, res: import("express").Response) => {
    const ip = String(req.query.ip || req.ip || "127.0.0.1");
    const upstream = await fetchPentaIaHeimdallCheck(ip);
    if (upstream) {
      res.json({ ...upstream, source: "pentaia-mesh" });
      return;
    }
    const isInternal = ip.startsWith("127.0.0.1") || ip.startsWith("::1") || ip.startsWith("192.168.") || ip.startsWith("172.18.");
    res.json({
      status: isInternal ? "INTERNAL" : "PROTECTED",
      shield_level: isInternal ? "MAXIMUM" : "OPTIMAL",
      client_ip: ip,
      threat_detected: false,
      source: "hemera-local-fallback",
    });
  };
  router.get("/api/ai/heimdall/check", heimdallHandler);
  router.get("/v1/proactive/heimdall/check", heimdallHandler);

  // --- Gorjeio Supra-Messenger (protegido por JWT HS256 real) ---
  const gorjeioHandler = (req: AuthenticatedRequest, res: import("express").Response) => {
    const parsed = gorjeioSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Payload inválido." });
      return;
    }

    const mode = req.headers["x-gorjeio-mode"] === "Secret" ? "Secret" : "Cloud";
    const ziosIntelligent = req.headers["x-zios-intelligent"] === "True";

    if (mode === "Secret") {
      if (!isStrictBase64(parsed.data.payload) || !parsed.data.content_type.includes("encrypted")) {
        res.status(422).json({
          error: "No modo Secret, o payload deve ser Base64 válido e o content_type deve indicar criptografia.",
        });
        return;
      }
    }

    const acceptedAt = new Date();
    const expiresAt =
      parsed.data.ephemeral_timer > 0
        ? new Date(acceptedAt.getTime() + parsed.data.ephemeral_timer * 1000).toISOString()
        : null;

    res.json({
      message_id: crypto.randomUUID(),
      sender_id: req.user!.sub,
      mode,
      zios_intelligent: ziosIntelligent,
      accepted_at: acceptedAt.toISOString(),
      expires_at: expiresAt,
      delivery_channel: "in_memory",
    });
  };
  router.post("/api/ai/gorjeio/send", requireAuth, gorjeioHandler);
  router.post("/gorjeio/send", requireAuth, gorjeioHandler);

  return router;
}
