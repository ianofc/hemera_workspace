import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
export const AI_URL = import.meta.env.VITE_AI_URL || API_URL;

export type ApiUserRole = 'professor' | 'aluno';

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  role: ApiUserRole;
  school_tenant_id: string;
  turma_id: string;
}

export interface AuthResponse {
  token: string;
  user: ApiUser;
  source?: 'backend' | 'offline-demo';
}

export interface TurmaItem {
  id: string;
  nome: string;
  periodo: string;
  ano_letivo: number;
}

export interface MuralAvisoItem {
  id: string;
  turma_id: string;
  titulo: string;
  conteudo: string;
  autor_nome: string;
  autor_role: string;
  fixado: boolean;
  criado_em: string;
}

export const DEFAULT_SCHOOL_TENANT_ID = '00000000-0000-4000-8000-000000000001';
export const DEFAULT_TURMA_ID = 'turma-9a';

export const FALLBACK_TURMAS: TurmaItem[] = [
  { id: 'turma-9a', nome: '9º Ano A — Matutino', periodo: 'Matutino', ano_letivo: 2026 },
  { id: 'turma-8b', nome: '8º Ano B — Matutino', periodo: 'Matutino', ano_letivo: 2026 },
  { id: 'turma-1m', nome: '1º Ensino Médio — Vespertino', periodo: 'Vespertino', ano_letivo: 2026 },
];

const DEFAULT_OFFLINE_AVISOS: Record<string, MuralAvisoItem[]> = {
  'turma-9a': [
    {
      id: 'seed-9a-1',
      turma_id: 'turma-9a',
      titulo: 'Roteiro de Matemática — Equações do 2º Grau',
      conteudo: 'Lista de exercícios disponível para entrega até sexta-feira. Dúvidas no horário de atendimento.',
      autor_nome: 'Prof. Silva',
      autor_role: 'professor',
      fixado: true,
      criado_em: '2026-12-05T10:00:00.000Z',
    },
  ],
  'turma-8b': [
    {
      id: 'seed-8b-1',
      turma_id: 'turma-8b',
      titulo: 'Laboratório de Física — Óptica Geométrica',
      conteudo: 'Tragam caderno de anotações e régua para o experimento de reflexão na quarta-feira.',
      autor_nome: 'Prof. Santos',
      autor_role: 'professor',
      fixado: true,
      criado_em: '2026-12-05T11:30:00.000Z',
    },
  ],
  'turma-1m': [
    {
      id: 'seed-1m-1',
      turma_id: 'turma-1m',
      titulo: 'Simulado BNCC — Linguagens e Ciências',
      conteudo: 'O simulado integrado do 1º Ensino Médio acontecerá no auditório principal às 14h.',
      autor_nome: 'Coordenação Hemera',
      autor_role: 'professor',
      fixado: false,
      criado_em: '2026-12-05T14:00:00.000Z',
    },
  ],
};

function authHeaders(token?: string | null) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function muralStorageKey(tenantId: string, turmaId: string) {
  return `@Hemera:mural:${tenantId}:${turmaId}`;
}

function readOfflineAvisos(tenantId: string, turmaId: string): MuralAvisoItem[] {
  try {
    const raw = localStorage.getItem(muralStorageKey(tenantId, turmaId));
    if (raw) {
      return JSON.parse(raw) as MuralAvisoItem[];
    }
  } catch {
    // Fallback para seed padrão da turma
  }
  return DEFAULT_OFFLINE_AVISOS[turmaId] || [];
}

function writeOfflineAvisos(tenantId: string, turmaId: string, avisos: MuralAvisoItem[]) {
  localStorage.setItem(muralStorageKey(tenantId, turmaId), JSON.stringify(avisos));
}

export const authService = {
  login: async (credentials: { email?: string; username?: string; password: string }): Promise<AuthResponse> => {
    const email = (credentials.email || credentials.username || '').trim();
    try {
      const response = await axios.post(
        `${API_URL}/api/auth/login/`,
        { email, password: credentials.password },
        { timeout: 3000 },
      );
      return { ...response.data, source: 'backend' };
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response) {
        if (error.response.status === 401) {
          throw new Error('Credenciais inválidas. Verifique seu e-mail e senha.');
        }
        throw new Error(error.response.data?.error || 'Erro ao autenticar no servidor.');
      }
      // Backend offline: fallback local seguro para demonstração/dev
      const role: ApiUserRole = email.toLowerCase().includes('aluno') ? 'aluno' : 'professor';
      return {
        token: 'hemera-offline-demo-token',
        source: 'offline-demo',
        user: {
          id: 'offline-1',
          name: email.split('@')[0] || (role === 'professor' ? 'Professor Hemera' : 'Aluno Hemera'),
          email: email || `${role}@hemera.os`,
          role,
          school_tenant_id: DEFAULT_SCHOOL_TENANT_ID,
          turma_id: DEFAULT_TURMA_ID,
        },
      };
    }
  },

  register: async (userData: {
    name?: string;
    username?: string;
    email: string;
    password: string;
    role?: ApiUserRole;
    school_tenant_id?: string;
  }): Promise<AuthResponse> => {
    const resolvedRole: ApiUserRole =
      userData.role || (userData.email.toLowerCase().includes('prof') ? 'professor' : 'aluno');
    try {
      const response = await axios.post(
        `${API_URL}/api/auth/register/`,
        {
          name: userData.name || userData.username || '',
          username: userData.username || userData.email.split('@')[0],
          email: userData.email,
          password: userData.password,
          role: resolvedRole,
          school_tenant_id: userData.school_tenant_id || DEFAULT_SCHOOL_TENANT_ID,
        },
        { timeout: 3000 },
      );
      return { ...response.data, source: 'backend' };
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response) {
        throw new Error(error.response.data?.error || 'Erro ao criar conta no servidor.');
      }
      return {
        token: 'hemera-offline-demo-token',
        source: 'offline-demo',
        user: {
          id: String(Date.now()),
          name: userData.name || userData.username || userData.email.split('@')[0],
          email: userData.email,
          role: resolvedRole,
          school_tenant_id: userData.school_tenant_id || DEFAULT_SCHOOL_TENANT_ID,
          turma_id: DEFAULT_TURMA_ID,
        },
      };
    }
  },

  me: async (token: string): Promise<ApiUser> => {
    const response = await axios.get(`${API_URL}/api/auth/me/`, {
      headers: authHeaders(token),
      timeout: 3000,
    });
    return response.data.user;
  },
};

export const muralService = {
  listTurmas: async (token?: string | null, role?: ApiUserRole | null, userTurmaId?: string): Promise<TurmaItem[]> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const response = await axios.get(`${API_URL}/api/turmas/`, {
          headers: authHeaders(token),
          timeout: 3000,
        });
        return response.data.turmas;
      }
    } catch {
      // Fallback local isolado por papel
    }
    if (role === 'aluno') {
      const target = userTurmaId || DEFAULT_TURMA_ID;
      const found = FALLBACK_TURMAS.filter((t) => t.id === target);
      return found.length > 0 ? found : [{ id: target, nome: `Turma ${target}`, periodo: 'Matutino', ano_letivo: 2026 }];
    }
    return FALLBACK_TURMAS;
  },

  listAvisos: async (
    turmaId: string,
    token?: string | null,
    tenantId: string = DEFAULT_SCHOOL_TENANT_ID,
  ): Promise<MuralAvisoItem[]> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const response = await axios.get(`${API_URL}/api/mural/`, {
          params: { turma_id: turmaId },
          headers: authHeaders(token),
          timeout: 3000,
        });
        return response.data.avisos;
      }
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        throw new Error(error.response.data?.error || 'Acesso negado: mural isolado por turma.');
      }
    }
    return readOfflineAvisos(tenantId, turmaId);
  },

  createAviso: async (
    payload: {
      turmaId: string;
      titulo: string;
      conteudo: string;
      fixado?: boolean;
      autorNome?: string;
      autorRole?: ApiUserRole;
    },
    token?: string | null,
    tenantId: string = DEFAULT_SCHOOL_TENANT_ID,
  ): Promise<MuralAvisoItem> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const response = await axios.post(
          `${API_URL}/api/mural/`,
          {
            turma_id: payload.turmaId,
            titulo: payload.titulo,
            conteudo: payload.conteudo,
            fixado: Boolean(payload.fixado),
          },
          {
            headers: authHeaders(token),
            timeout: 3000,
          },
        );
        return response.data.aviso;
      }
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response) {
        throw new Error(error.response.data?.error || 'Não foi possível publicar o aviso.');
      }
    }

    const created: MuralAvisoItem = {
      id: `local-${Date.now()}`,
      turma_id: payload.turmaId,
      titulo: payload.titulo.trim(),
      conteudo: payload.conteudo.trim(),
      autor_nome: payload.autorNome || 'Usuário Hemera',
      autor_role: payload.autorRole || 'professor',
      fixado: Boolean(payload.fixado) && payload.autorRole === 'professor',
      criado_em: new Date().toISOString(),
    };
    const current = readOfflineAvisos(tenantId, payload.turmaId);
    const updated = [created, ...current].sort((a, b) => Number(b.fixado) - Number(a.fixado));
    writeOfflineAvisos(tenantId, payload.turmaId, updated);
    return created;
  },
};

export interface AulaItem {
  id: string;
  turma_id: string;
  modulo: string;
  titulo: string;
  tipo: 'VIDEO' | 'TEXTO' | 'EXERCICIO';
  conteudo: string;
  ordem: number;
}

export interface NotaItem {
  id: string;
  turma_id: string;
  aluno_email: string;
  disciplina: string;
  atividade: string;
  valor: number;
  feedback: string;
  criado_em: string;
}

export interface QuestaoBncc {
  enunciado: string;
  opcoes: string[];
  resposta_correta: string;
  explicacao: string;
}

const DEFAULT_OFFLINE_AULAS: Record<string, AulaItem[]> = {
  'turma-9a': [
    {
      id: 'aula-9a-1',
      turma_id: 'turma-9a',
      modulo: 'Módulo 1 — Álgebra Aplicada',
      titulo: 'Equações do 2º Grau e Fórmula de Bhaskara',
      tipo: 'TEXTO',
      conteudo:
        'Estudo completo do discriminante delta (Δ = b² - 4ac), raízes reais e interpretação geométrica da parábola alinhado à BNCC (EF09MA09).',
      ordem: 1,
    },
    {
      id: 'aula-9a-2',
      turma_id: 'turma-9a',
      modulo: 'Módulo 1 — Álgebra Aplicada',
      titulo: 'Quiz Prático de Funções Quadráticas',
      tipo: 'EXERCICIO',
      conteudo:
        'Resolva os exercícios contextualizados sobre vértice da parábola e pontos de máximo/mínimo.',
      ordem: 2,
    },
    {
      id: 'aula-9a-3',
      turma_id: 'turma-9a',
      modulo: 'Módulo 2 — Geometria Plana',
      titulo: 'Teorema de Pitágoras em Problemas Reais',
      tipo: 'VIDEO',
      conteudo: 'Videoaula demonstrando aplicações do Teorema de Pitágoras na engenharia e arquitetura.',
      ordem: 3,
    },
  ],
  'turma-8b': [
    {
      id: 'aula-8b-1',
      turma_id: 'turma-8b',
      modulo: 'Módulo 1 — Física Experimental',
      titulo: 'Óptica Geométrica e Reflexão da Luz',
      tipo: 'VIDEO',
      conteudo: 'Experimento guiado com espelhos planos e leis da reflexão.',
      ordem: 1,
    },
  ],
};

const DEFAULT_OFFLINE_NOTAS: Record<string, NotaItem[]> = {
  'turma-9a': [
    {
      id: 'nota-9a-1',
      turma_id: 'turma-9a',
      aluno_email: 'aluno@hemera.os',
      disciplina: 'Matemática',
      atividade: 'Lista 1 — Bhaskara',
      valor: 8.5,
      feedback: 'Excelente domínio do cálculo do discriminante.',
      criado_em: '2026-12-04T14:00:00.000Z',
    },
    {
      id: 'nota-9a-2',
      turma_id: 'turma-9a',
      aluno_email: 'aluno@hemera.os',
      disciplina: 'Física',
      atividade: 'Laboratório de Cinemática',
      valor: 7.8,
      feedback: 'Bom relatório; revisar unidades no SI.',
      criado_em: '2026-12-05T10:30:00.000Z',
    },
  ],
};

function aulasStorageKey(tenantId: string, turmaId: string) {
  return `@Hemera:aulas:${tenantId}:${turmaId}`;
}

function notasStorageKey(tenantId: string, turmaId: string) {
  return `@Hemera:notas:${tenantId}:${turmaId}`;
}

function readOfflineAulas(tenantId: string, turmaId: string): AulaItem[] {
  try {
    const raw = localStorage.getItem(aulasStorageKey(tenantId, turmaId));
    if (raw) return JSON.parse(raw) as AulaItem[];
  } catch {
    // Fallback para seed
  }
  return DEFAULT_OFFLINE_AULAS[turmaId] || DEFAULT_OFFLINE_AULAS['turma-9a'];
}

function readOfflineNotas(tenantId: string, turmaId: string): NotaItem[] {
  try {
    const raw = localStorage.getItem(notasStorageKey(tenantId, turmaId));
    if (raw) return JSON.parse(raw) as NotaItem[];
  } catch {
    // Fallback para seed
  }
  return DEFAULT_OFFLINE_NOTAS[turmaId] || [];
}

export const academicService = {
  listAulas: async (
    turmaId: string,
    token?: string | null,
    tenantId: string = DEFAULT_SCHOOL_TENANT_ID,
  ): Promise<AulaItem[]> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const response = await axios.get(`${API_URL}/api/aulas`, {
          params: { turma_id: turmaId },
          headers: authHeaders(token),
          timeout: 3000,
        });
        return response.data.aulas;
      }
    } catch {
      // Fallback local isolado por turma
    }
    return readOfflineAulas(tenantId, turmaId);
  },

  createAula: async (
    payload: Omit<AulaItem, 'id'>,
    token?: string | null,
    tenantId: string = DEFAULT_SCHOOL_TENANT_ID,
  ): Promise<AulaItem> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const response = await axios.post(`${API_URL}/api/aulas`, payload, {
          headers: authHeaders(token),
          timeout: 3000,
        });
        return response.data.aula;
      }
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response) {
        throw new Error(error.response.data?.error || 'Erro ao publicar aula.');
      }
    }
    const created: AulaItem = { id: `aula-local-${Date.now()}`, ...payload };
    const updated = [...readOfflineAulas(tenantId, payload.turma_id), created];
    localStorage.setItem(aulasStorageKey(tenantId, payload.turma_id), JSON.stringify(updated));
    return created;
  },

  listNotas: async (
    turmaId: string,
    token?: string | null,
    tenantId: string = DEFAULT_SCHOOL_TENANT_ID,
  ): Promise<NotaItem[]> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const response = await axios.get(`${API_URL}/api/notas`, {
          params: { turma_id: turmaId },
          headers: authHeaders(token),
          timeout: 3000,
        });
        return response.data.notas;
      }
    } catch {
      // Fallback local isolado por turma
    }
    return readOfflineNotas(tenantId, turmaId);
  },

  createNota: async (
    payload: Omit<NotaItem, 'id' | 'criado_em'>,
    token?: string | null,
    tenantId: string = DEFAULT_SCHOOL_TENANT_ID,
  ): Promise<NotaItem> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const response = await axios.post(`${API_URL}/api/notas`, payload, {
          headers: authHeaders(token),
          timeout: 3000,
        });
        return response.data.nota;
      }
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response) {
        throw new Error(error.response.data?.error || 'Erro ao lançar nota.');
      }
    }
    const created: NotaItem = {
      id: `nota-local-${Date.now()}`,
      criado_em: new Date().toISOString(),
      ...payload,
    };
    const updated = [created, ...readOfflineNotas(tenantId, payload.turma_id)];
    localStorage.setItem(notasStorageKey(tenantId, payload.turma_id), JSON.stringify(updated));
    return created;
  },

  submitEntrega: async (
    payload: { turma_id: string; aula_id: string; resposta: string; aluno_email?: string },
    token?: string | null,
    tenantId: string = DEFAULT_SCHOOL_TENANT_ID,
  ): Promise<{ id: string; status: string; enviado_em: string }> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const response = await axios.post(
          `${API_URL}/api/entregas`,
          { turma_id: payload.turma_id, aula_id: payload.aula_id, resposta: payload.resposta },
          { headers: authHeaders(token), timeout: 3000 },
        );
        return response.data.entrega;
      }
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response) {
        throw new Error(error.response.data?.error || 'Erro ao enviar atividade.');
      }
    }
    const key = `@Hemera:entregas:${tenantId}:${payload.turma_id}`;
    const entry = {
      id: `entrega-local-${Date.now()}`,
      turma_id: payload.turma_id,
      aula_id: payload.aula_id,
      aluno_email: payload.aluno_email || 'aluno@hemera.os',
      resposta: payload.resposta,
      status: 'ENVIADA',
      enviado_em: new Date().toISOString(),
    };
    try {
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      localStorage.setItem(key, JSON.stringify([entry, ...existing]));
    } catch {
      localStorage.setItem(key, JSON.stringify([entry]));
    }
    return entry;
  },

  exportBoletimCsv: async (
    turmaId: string,
    token?: string | null,
    tenantId: string = DEFAULT_SCHOOL_TENANT_ID,
  ): Promise<string> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const response = await axios.get(`${API_URL}/api/relatorios/boletim.csv`, {
          params: { turma_id: turmaId },
          headers: authHeaders(token),
          responseType: 'text',
          timeout: 5000,
        });
        return String(response.data);
      }
    } catch {
      // Fallback CSV local compatível com Excel
    }
    const notas = readOfflineNotas(tenantId, turmaId);
    const header = 'Turma;Aluno;Disciplina;Atividade;Nota;Feedback;Data';
    const rows = notas.map(
      (n) =>
        `${n.turma_id};${n.aluno_email};${n.disciplina};${n.atividade};${Number(n.valor).toFixed(1)};${n.feedback};${n.criado_em}`,
    );
    return `\uFEFF${[header, ...rows].join('\r\n')}\r\n`;
  },
};

export const pentaiaService = {
  health: async () => {
    const response = await axios.get(`${AI_URL}/api/ai/health`, { timeout: 3000 });
    return response.data;
  },

  chat: async (payload: {
    message: string;
    role: string;
    user_name: string;
    context?: Record<string, unknown>;
  }): Promise<{ status: string; reply: string; agent_type: string; provider?: string }> => {
    try {
      const response = await axios.post(`${AI_URL}/api/ai/chat`, payload, { timeout: 15000 });
      return response.data;
    } catch {
      return {
        status: 'success',
        agent_type: payload.role,
        provider: 'offline-zios-fallback',
        reply: `Olá ${payload.user_name}! Sobre "${payload.message}", sugiro revisar os conceitos-chave do módulo atual e praticar com os exercícios guiados da sua turma.`,
      };
    }
  },

  gerarQuestoes: async (payload: {
    tema: string;
    quantidade?: number;
    dificuldade?: string;
  }): Promise<{ questoes: QuestaoBncc[]; provider?: string }> => {
    const quantidade = payload.quantidade || 3;
    const dificuldade = payload.dificuldade || 'Média';
    try {
      const response = await axios.post(`${AI_URL}/api/ai/gerar-questoes`, payload, { timeout: 20000 });
      return response.data;
    } catch {
      return {
        provider: 'offline-bncc-fallback',
        questoes: Array.from({ length: quantidade }, (_, idx) => ({
          enunciado: `Questão ${idx + 1} (${dificuldade} · BNCC) sobre ${payload.tema}: qual alternativa aplica corretamente o conceito estudado?`,
          opcoes: [
            `A) Aplicação direta de ${payload.tema} em problema contextualizado`,
            `B) Abordagem parcial sem justificativa teórica`,
            `C) Generalização incompatível com os dados apresentados`,
            `D) Hipótese fora do escopo curricular`,
            `E) Nenhuma das alternativas anteriores`,
          ],
          resposta_correta: 'A',
          explicacao: `A alternativa A aplica corretamente os fundamentos de ${payload.tema}.`,
        })),
      };
    }
  },

  observe: async (payload: {
    user_role: string;
    current_page: string;
    user_name: string;
    meta_data?: Record<string, unknown>;
  }): Promise<{ should_speak: boolean; message: string; emotion: string; source: string }> => {
    try {
      const response = await axios.post(`${AI_URL}/api/ai/proactive/observe`, payload, { timeout: 3000 });
      return response.data;
    } catch {
      const media = Number(payload.meta_data?.media_geral ?? 7.5);
      return media < 6.0
        ? {
            should_speak: true,
            emotion: 'concerned',
            source: 'ZIOS',
            message: `Sua média atual (${media.toFixed(1)}) pede reforço. O TAS separou uma trilha guiada para você.`,
          }
        : {
            should_speak: true,
            emotion: 'calm',
            source: 'ZIOS',
            message: `Excelente constância, ${payload.user_name}! Sua média (${media.toFixed(1)}) está no ritmo ideal da turma.`,
          };
    }
  },

  recommend: async (
    token?: string | null,
    turmaId: string = DEFAULT_TURMA_ID,
  ): Promise<{ source: string; turma_id: string; recommendations: Array<{ id: string; titulo: string; prioridade: string; engine: string }> }> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const response = await axios.get(`${AI_URL}/api/ai/tas/recommend`, {
          headers: authHeaders(token),
          timeout: 3000,
        });
        return response.data;
      }
    } catch {
      // Fallback TAS
    }
    return {
      source: 'TAS',
      turma_id: turmaId,
      recommendations: [
        { id: 'rec-1', titulo: 'Revisão Interativa — Equações do 2º Grau', prioridade: 'alta', engine: 'Accumbens' },
        { id: 'rec-2', titulo: 'Mapa Mental — Óptica Geométrica', prioridade: 'media', engine: 'SARA' },
      ],
    };
  },

  heimdallCheck: async (ip = '127.0.0.1') => {
    const response = await axios.get(`${AI_URL}/api/ai/heimdall/check`, {
      params: { ip },
      timeout: 3000,
    });
    return response.data;
  },
};


// ============================================================================
// Fase 7 — Cliente do Núcleo Escolar Básico do Cortex Legado
// ============================================================================

export interface AlunoItem {
  id: string;
  turma_id: string;
  nome: string;
  email: string;
  matricula: string;
}

export interface FrequenciaResumoItem {
  aluno_email: string;
  total_aulas: number;
  presencas: number;
  faltas: number;
  taxa_frequencia: number;
  alerta_evasao: boolean;
}

export interface DiarioItem {
  id: string;
  turma_id: string;
  disciplina: string;
  data: string;
  conteudo: string;
  observacoes: string;
  autor_nome: string;
}

export interface PlanoAulaItem {
  id: string;
  turma_id: string;
  disciplina: string;
  titulo: string;
  objetivos_bncc: string;
  conteudo: string;
  data: string;
}

export interface HorarioItem {
  id: string;
  turma_id: string;
  dia_semana: string;
  horario: string;
  disciplina: string;
  professor: string;
}

export interface BoletimDisciplinaItem {
  disciplina: string;
  bimestres: Record<number, number | null>;
  media_ponderada: number;
  taxa_frequencia: number;
  situacao: 'Aprovado' | 'Recuperação' | 'Reprovado por Falta';
  avaliacoes: number;
}

export interface BoletimConsolidado {
  turma_id: string;
  aluno_email: string;
  media_geral_ponderada: number;
  taxa_frequencia_geral: number;
  situacao_geral: 'Aprovado' | 'Recuperação' | 'Reprovado por Falta';
  disciplinas: BoletimDisciplinaItem[];
}

export interface MaterialItem {
  id: string;
  turma_id: string;
  disciplina: string;
  titulo: string;
  url: string;
  tipo: string;
}

const DEFAULT_OFFLINE_ALUNOS: AlunoItem[] = [
  { id: 'aluno-1', turma_id: 'turma-9a', nome: 'Lucas Ferreira', email: 'aluno@hemera.os', matricula: '2026-9A-001' },
  { id: 'aluno-2', turma_id: 'turma-9a', nome: 'Ana Beatriz Lima', email: 'ana.lima@hemera.os', matricula: '2026-9A-002' },
  { id: 'aluno-3', turma_id: 'turma-8b', nome: 'Pedro Henrique Silva', email: 'pedro.silva@hemera.os', matricula: '2026-8B-001' },
];

const DEFAULT_OFFLINE_HORARIOS: HorarioItem[] = [
  { id: 'h1', turma_id: 'turma-9a', dia_semana: 'Segunda', horario: '07:30', disciplina: 'Matemática', professor: 'Prof. Ian Santos' },
  { id: 'h2', turma_id: 'turma-9a', dia_semana: 'Terça', horario: '08:20', disciplina: 'Física', professor: 'Prof. Ian Santos' },
  { id: 'h3', turma_id: 'turma-9a', dia_semana: 'Quarta', horario: '09:10', disciplina: 'História', professor: 'Profa. Marina' },
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const cortexService = {
  createTurma: async (
    payload: { nome: string; periodo: string; ano_letivo?: number },
    token?: string | null,
  ): Promise<TurmaItem> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.post(`${API_URL}/api/turmas`, payload, {
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data.turma;
      }
    } catch {
      // Fallback local
    }
    const created: TurmaItem = {
      id: `turma-${Date.now().toString().slice(-4)}`,
      nome: payload.nome,
      periodo: payload.periodo,
      ano_letivo: payload.ano_letivo || 2026,
    };
    const cur = readJson<TurmaItem[]>('@Hemera:turmas', FALLBACK_TURMAS);
    localStorage.setItem('@Hemera:turmas', JSON.stringify([...cur, created]));
    return created;
  },

  listAlunos: async (turmaId?: string, token?: string | null): Promise<AlunoItem[]> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.get(`${API_URL}/api/alunos`, {
          params: turmaId ? { turma_id: turmaId } : undefined,
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data.alunos;
      }
    } catch {
      // Fallback local
    }
    const all = readJson<AlunoItem[]>('@Hemera:alunos', DEFAULT_OFFLINE_ALUNOS);
    return turmaId ? all.filter((a) => a.turma_id === turmaId) : all;
  },

  createAluno: async (
    payload: { turma_id: string; nome: string; email: string; matricula?: string },
    token?: string | null,
  ): Promise<AlunoItem> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.post(`${API_URL}/api/alunos`, payload, {
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data.aluno;
      }
    } catch {
      // Fallback local
    }
    const created: AlunoItem = {
      id: `aluno-${Date.now()}`,
      turma_id: payload.turma_id,
      nome: payload.nome,
      email: payload.email,
      matricula: payload.matricula || `2026-${Date.now().toString().slice(-4)}`,
    };
    const all = readJson<AlunoItem[]>('@Hemera:alunos', DEFAULT_OFFLINE_ALUNOS);
    localStorage.setItem('@Hemera:alunos', JSON.stringify([...all, created]));
    return created;
  },

  listFrequencias: async (
    turmaId: string,
    token?: string | null,
  ): Promise<{ resumo: FrequenciaResumoItem[] }> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.get(`${API_URL}/api/frequencias`, {
          params: { turma_id: turmaId },
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data;
      }
    } catch {
      // Fallback local
    }
    const saved = readJson<Array<{ aluno_email: string; presente: boolean }>>(`@Hemera:freq:${turmaId}`, []);
    const byAluno = new Map<string, { total: number; pres: number }>();
    for (const r of saved) {
      const cur = byAluno.get(r.aluno_email) || { total: 0, pres: 0 };
      cur.total += 1;
      if (r.presente) cur.pres += 1;
      byAluno.set(r.aluno_email, cur);
    }
    return {
      resumo: Array.from(byAluno.entries()).map(([aluno_email, st]) => {
        const taxa = st.total > 0 ? Math.round((st.pres / st.total) * 1000) / 10 : 100;
        return {
          aluno_email,
          total_aulas: st.total,
          presencas: st.pres,
          faltas: st.total - st.pres,
          taxa_frequencia: taxa,
          alerta_evasao: taxa < 75,
        };
      }),
    };
  },

  saveChamada: async (
    payload: {
      turma_id: string;
      disciplina: string;
      data: string;
      registros: Array<{ aluno_email: string; presente: boolean; justificativa?: string }>;
    },
    token?: string | null,
  ) => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.post(`${API_URL}/api/frequencias`, payload, {
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data;
      }
    } catch {
      // Fallback local
    }
    const key = `@Hemera:freq:${payload.turma_id}`;
    const existing = readJson<Array<{ aluno_email: string; presente: boolean }>>(key, []);
    localStorage.setItem(key, JSON.stringify([...existing, ...payload.registros]));
    return { salvos: payload.registros.length };
  },

  listDiario: async (turmaId: string, token?: string | null): Promise<DiarioItem[]> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.get(`${API_URL}/api/diario`, {
          params: { turma_id: turmaId },
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data.registros;
      }
    } catch {
      // Fallback local
    }
    return readJson<DiarioItem[]>(`@Hemera:diario:${turmaId}`, []);
  },

  createDiario: async (
    payload: { turma_id: string; disciplina: string; data: string; conteudo: string; observacoes?: string },
    token?: string | null,
  ): Promise<DiarioItem> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.post(`${API_URL}/api/diario`, payload, {
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data.registro;
      }
    } catch {
      // Fallback local
    }
    const created: DiarioItem = {
      id: `diario-${Date.now()}`,
      autor_nome: 'Professor Hemera',
      observacoes: payload.observacoes || '',
      ...payload,
    };
    const key = `@Hemera:diario:${payload.turma_id}`;
    localStorage.setItem(key, JSON.stringify([created, ...readJson<DiarioItem[]>(key, [])]));
    return created;
  },

  listPlanos: async (turmaId: string, token?: string | null): Promise<PlanoAulaItem[]> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.get(`${API_URL}/api/planos-aula`, {
          params: { turma_id: turmaId },
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data.planos;
      }
    } catch {
      // Fallback local
    }
    return readJson<PlanoAulaItem[]>(`@Hemera:planos:${turmaId}`, []);
  },

  createPlano: async (
    payload: Omit<PlanoAulaItem, 'id'>,
    token?: string | null,
  ): Promise<PlanoAulaItem> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.post(`${API_URL}/api/planos-aula`, payload, {
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data.plano;
      }
    } catch {
      // Fallback local
    }
    const created: PlanoAulaItem = { id: `plano-${Date.now()}`, ...payload };
    const key = `@Hemera:planos:${payload.turma_id}`;
    localStorage.setItem(key, JSON.stringify([created, ...readJson<PlanoAulaItem[]>(key, [])]));
    return created;
  },

  listHorarios: async (turmaId?: string, token?: string | null): Promise<HorarioItem[]> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.get(`${API_URL}/api/horarios`, {
          params: turmaId ? { turma_id: turmaId } : undefined,
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data.horarios;
      }
    } catch {
      // Fallback local
    }
    const all = readJson<HorarioItem[]>('@Hemera:horarios', DEFAULT_OFFLINE_HORARIOS);
    return turmaId ? all.filter((h) => h.turma_id === turmaId) : all;
  },

  upsertHorario: async (payload: Omit<HorarioItem, 'id'>, token?: string | null): Promise<HorarioItem> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.put(`${API_URL}/api/horarios`, payload, {
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data.horario;
      }
    } catch {
      // Fallback local
    }
    const created: HorarioItem = { id: `hor-${Date.now()}`, ...payload };
    const all = readJson<HorarioItem[]>('@Hemera:horarios', DEFAULT_OFFLINE_HORARIOS).filter(
      (h) => !(h.turma_id === payload.turma_id && h.dia_semana === payload.dia_semana && h.horario === payload.horario),
    );
    localStorage.setItem('@Hemera:horarios', JSON.stringify([...all, created]));
    return created;
  },

  getBoletim: async (turmaId: string, token?: string | null, tenantId = DEFAULT_SCHOOL_TENANT_ID): Promise<BoletimConsolidado> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.get(`${API_URL}/api/boletim`, {
          params: { turma_id: turmaId },
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data;
      }
    } catch {
      // Fallback local calculando média ponderada
    }
    const notas = await academicService.listNotas(turmaId, token, tenantId);
    const byDisc = new Map<string, NotaItem[]>();
    for (const n of notas) {
      const l = byDisc.get(n.disciplina) || [];
      l.push(n);
      byDisc.set(n.disciplina, l);
    }
    const disciplinas: BoletimDisciplinaItem[] = Array.from(byDisc.entries()).map(([disciplina, list]) => {
      const avg = Math.round((list.reduce((a, b) => a + Number(b.valor), 0) / list.length) * 100) / 100;
      return {
        disciplina,
        bimestres: { 1: avg, 2: null, 3: null, 4: null },
        media_ponderada: avg,
        taxa_frequencia: 100,
        situacao: avg >= 6 ? 'Aprovado' : 'Recuperação',
        avaliacoes: list.length,
      };
    });
    const mediaGeral =
      notas.length > 0
        ? Math.round((notas.reduce((a, b) => a + Number(b.valor), 0) / notas.length) * 100) / 100
        : 0;
    return {
      turma_id: turmaId,
      aluno_email: 'aluno@hemera.os',
      media_geral_ponderada: mediaGeral,
      taxa_frequencia_geral: 100,
      situacao_geral: mediaGeral >= 6 ? 'Aprovado' : 'Recuperação',
      disciplinas,
    };
  },

  listMateriais: async (turmaId: string, token?: string | null): Promise<MaterialItem[]> => {
    try {
      if (token && !token.startsWith('hemera-offline')) {
        const resp = await axios.get(`${API_URL}/api/materiais`, {
          params: { turma_id: turmaId },
          headers: authHeaders(token),
          timeout: 3000,
        });
        return resp.data.materiais;
      }
    } catch {
      // Fallback local
    }
    return [
      {
        id: 'mat-1',
        turma_id: turmaId,
        disciplina: 'Matemática',
        titulo: 'Apostila BNCC — Funções Quadráticas',
        url: 'https://hemera.os/docs/funcoes-quadraticas.pdf',
        tipo: 'PDF',
      },
    ];
  },
};
