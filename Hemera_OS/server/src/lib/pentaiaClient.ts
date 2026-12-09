/**
 * Cliente BFF oficial do Hemera OS para o ecossistema PentaIA (MultiVerso IO/pentaia).
 *
 * Fronteira oficial (ECOSYSTEM_ARCHITECTURE.md):
 * - Hemera OS e o produto educacional (turmas, chamada, notas, boletim, sala de aula).
 * - PentaIA (ZIOS :8002, TAS :8001, IRIS :8003, Mercurio :8004, Heimdall) e o cerebro
 *   de runtime compartilhado para experiencia do usuario.
 * - Quando o mesh PentaIA esta ativo, este cliente encaminha as chamadas reais para ele;
 *   quando offline (ou em testes unitarios), retorna null para fallback local seguro.
 */

export interface PentaIaEndpoints {
  zios: string;
  tas: string;
  iris: string;
  mercurio: string;
  remoteEnabled: boolean;
}

export function getPentaIaEndpoints(): PentaIaEndpoints {
  const isTest = process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);
  const explicitlyDisabled = process.env.PENTAIA_REMOTE_ENABLED === "false";
  return {
    zios: (process.env.PENTAIA_ZIOS_URL || "http://127.0.0.1:8002").replace(/\/$/, ""),
    tas: (process.env.PENTAIA_TAS_URL || "http://127.0.0.1:8001").replace(/\/$/, ""),
    iris: (process.env.PENTAIA_IRIS_URL || "http://127.0.0.1:8003").replace(/\/$/, ""),
    mercurio: (process.env.PENTAIA_MERCURIO_URL || "http://127.0.0.1:8004").replace(/\/$/, ""),
    remoteEnabled: !isTest && !explicitlyDisabled,
  };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 2000,
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { ...init, signal: controller.signal });
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function askPentaIaZios(params: {
  message: string;
  userId: string;
  mode?: string;
}): Promise<{ reply: string; provider: string } | null> {
  const cfg = getPentaIaEndpoints();
  if (!cfg.remoteEnabled) return null;

  const data = await fetchJsonWithTimeout<{ response?: string; reply?: string }>(
    `${cfg.zios}/v1/chat/ask`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: params.userId,
        message: params.message,
        mode: params.mode || "pedagogico",
      }),
    },
    3000,
  );

  const text = data?.reply || data?.response;
  if (!text) return null;
  return { reply: text, provider: "pentaia-zios-mesh" };
}

export async function fetchPentaIaHeimdallCheck(ip: string): Promise<Record<string, unknown> | null> {
  const cfg = getPentaIaEndpoints();
  if (!cfg.remoteEnabled) return null;

  return fetchJsonWithTimeout<Record<string, unknown>>(
    `${cfg.zios}/v1/proactive/heimdall/check?ip=${encodeURIComponent(ip)}`,
    { method: "GET" },
    1500,
  );
}

export async function fetchPentaIaTasTrends(): Promise<unknown[] | null> {
  const cfg = getPentaIaEndpoints();
  if (!cfg.remoteEnabled) return null;

  const data = await fetchJsonWithTimeout<{ trends?: unknown[]; recommendations?: unknown[] }>(
    `${cfg.tas}/api/v1/recommend/trends`,
    { method: "GET" },
    1500,
  );
  if (!data) return null;
  return data.recommendations || data.trends || null;
}
