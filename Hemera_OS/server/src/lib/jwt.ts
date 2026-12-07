import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";

export type UserRole = "professor" | "aluno";

export interface JwtClaims {
  sub: string;
  name: string;
  email: string;
  role: UserRole;
  school_tenant_id: string;
  turma_id: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  user?: JwtClaims;
}

function b64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64url");
}

function b64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || "hemera-dev-secret-change-in-production";
}

export function signJwt(
  payload: Omit<JwtClaims, "iat" | "exp">,
  options?: { secret?: string; expiresInSeconds?: number },
): string {
  const secret = options?.secret || getJwtSecret();
  const now = Math.floor(Date.now() / 1000);
  const ttl = options?.expiresInSeconds ?? Number(process.env.JWT_EXPIRES_IN_SECONDS || 86400);

  const header = b64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64UrlEncode(JSON.stringify({ ...payload, iat: now, exp: now + ttl }));
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${header}.${body}`)
    .digest("base64url");

  return `${header}.${body}.${signature}`;
}

export function verifyJwt(token: string, secret?: string): JwtClaims {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Token JWT malformado.");
  }

  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac("sha256", secret || getJwtSecret())
    .update(`${header}.${body}`)
    .digest();
  const actual = Buffer.from(sig, "base64url");

  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    throw new Error("Assinatura JWT inválida.");
  }

  const claims = JSON.parse(b64UrlDecode(body)) as JwtClaims;
  if (!claims.exp || claims.exp < Math.floor(Date.now() / 1000)) {
    throw new Error("Token JWT expirado.");
  }
  return claims;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Token Bearer obrigatório." });
    return;
  }

  const rawToken = header.slice(7).trim();
  try {
    req.user = verifyJwt(rawToken);
    next();
  } catch (err: unknown) {
    res.status(401).json({ error: err instanceof Error ? err.message : "Token inválido." });
  }
}
