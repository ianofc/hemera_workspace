import { Router } from "express";
import { z } from "zod";
import {
  DEFAULT_SCHOOL_TENANT_ID,
  DEFAULT_TURMA_ID,
  type HybridDatabase,
  type UserRecord,
} from "../lib/db.js";
import {
  requireAuth,
  signJwt,
  type AuthenticatedRequest,
  type UserRole,
} from "../lib/jwt.js";
import { hashPassword, verifyPassword } from "../lib/password.js";

const loginSchema = z.object({
  email: z.string().optional(),
  username: z.string().optional(),
  password: z.string().min(1, "Senha obrigatória."),
});

const registerSchema = z.object({
  name: z.string().optional().default(""),
  username: z.string().optional(),
  email: z.string().email("E-mail inválido."),
  password: z.string().min(4, "A senha deve ter pelo menos 4 caracteres."),
  role: z.string().optional(),
  school_tenant_id: z.string().uuid().optional(),
  turma_id: z.string().min(1).max(64).optional(),
});

function normalizeRole(raw?: string): UserRole {
  const val = (raw || "aluno").trim().toLowerCase();
  return ["professor", "docente", "admin", "gestor"].includes(val) ? "professor" : "aluno";
}

function serializeUser(u: UserRecord) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    school_tenant_id: u.school_tenant_id,
    turma_id: u.turma_id,
  };
}

function issueToken(u: UserRecord): string {
  return signJwt({
    sub: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    school_tenant_id: u.school_tenant_id,
    turma_id: u.turma_id,
  });
}

export function createAuthRouter(db: HybridDatabase): Router {
  const router = Router();

  router.get("/api/status", (_req, res) => {
    res.json({
      status: "ok",
      system: "Hemera OS Unified Node/TS Server",
      runtime: `node ${process.version}`,
      database_mode: db.mode,
      features: [
        "jwt_hs256",
        "mural_isolado_por_turma",
        "multi_tenant",
        "aulas_e_notas",
        "pentaia_unified",
      ],
    });
  });

  const handleLogin = (req: AuthenticatedRequest, res: import("express").Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Payload inválido." });
      return;
    }

    const identifier = (parsed.data.email || parsed.data.username || "").trim();
    if (!identifier) {
      res.status(400).json({ error: "Informe e-mail ou nome de usuário." });
      return;
    }

    const user = db.findUserByEmailOrUsername(identifier);
    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      res.status(401).json({ error: "Credenciais inválidas." });
      return;
    }

    res.json({
      token: issueToken(user),
      user: serializeUser(user),
    });
  };

  router.post("/api/auth/login", handleLogin);
  router.post("/api/status/login", handleLogin);

  router.post("/api/auth/register", (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Dados de cadastro inválidos." });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const username = (parsed.data.username || email.split("@")[0]).trim().toLowerCase();

    if (db.findUserByEmailOrUsername(email) || db.findUserByEmailOrUsername(username)) {
      res.status(409).json({ error: "Já existe uma conta com este e-mail ou nome de usuário." });
      return;
    }

    const role = normalizeRole(parsed.data.role);
    const created = db.createUser({
      name: parsed.data.name.trim() || username,
      username,
      email,
      password_hash: hashPassword(parsed.data.password),
      role,
      school_tenant_id: parsed.data.school_tenant_id || DEFAULT_SCHOOL_TENANT_ID,
      turma_id: parsed.data.turma_id || DEFAULT_TURMA_ID,
    });

    res.status(201).json({
      token: issueToken(created),
      user: serializeUser(created),
    });
  });

  router.get("/api/auth/me", requireAuth, (req: AuthenticatedRequest, res) => {
    const u = req.user!;
    res.json({
      user: {
        id: u.sub,
        name: u.name,
        email: u.email,
        role: u.role,
        school_tenant_id: u.school_tenant_id,
        turma_id: u.turma_id,
      },
    });
  });

  return router;
}
