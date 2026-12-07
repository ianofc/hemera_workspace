import cors from "cors";
import express, { type Express } from "express";
import { HybridDatabase } from "./lib/db.js";
import { createAuthRateLimiter, heimdallSecurityHeaders } from "./lib/heimdall.js";
import { createAcademicRouter } from "./routes/academic.js";
import { createAuthRouter } from "./routes/auth.js";
import { createPentaIaRouter } from "./routes/pentaia.js";

export interface AppBundle {
  app: Express;
  db: HybridDatabase;
}

export function createApp(options?: { sqlitePath?: string; authRateLimitMax?: number }): AppBundle {
  const db = new HybridDatabase(options?.sqlitePath);
  const app = express();

  app.use(heimdallSecurityHeaders);
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: "2mb" }));
  app.use("/api/auth", createAuthRateLimiter({ maxRequests: options?.authRateLimitMax }));

  app.get("/", (_req, res) => {
    res.json({
      service: "Hemera OS Unified Server (Node.js + TypeScript)",
      status: "ok",
      database_mode: db.mode,
      security: { heimdall: "active" },
      docs: {
        health: ["/api/status", "/api/ready"],
        auth: ["/api/auth/login", "/api/auth/register", "/api/auth/me"],
        academic: [
          "/api/turmas",
          "/api/mural",
          "/api/aulas",
          "/api/notas",
          "/api/entregas",
          "/api/relatorios/boletim.csv",
        ],
        pentaia: [
          "/api/ai/health",
          "/api/ai/chat",
          "/api/ai/gerar-questoes",
          "/api/ai/lesson-plan",
          "/api/ai/proactive/observe",
          "/api/ai/tas/recommend",
          "/api/ai/heimdall/check",
          "/api/ai/gorjeio/send",
        ],
      },
    });
  });

  app.get("/api/ready", (_req, res) => {
    const dbReady = db.ping();
    if (!dbReady) {
      res.status(503).json({ ready: false, database: "unavailable" });
      return;
    }
    res.json({
      ready: true,
      database_mode: db.mode,
      heimdall: "active",
      timestamp: new Date().toISOString(),
    });
  });

  app.use(createAuthRouter(db));
  app.use(createAcademicRouter(db));
  app.use(createPentaIaRouter());

  return { app, db };
}
