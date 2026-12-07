import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { UserRole } from "./jwt.js";

export const DEFAULT_SCHOOL_TENANT_ID = "00000000-0000-4000-8000-000000000001";
export const DEFAULT_TURMA_ID = "turma-9a";

export interface UserRecord {
  id: string;
  name: string;
  username: string;
  email: string;
  password_hash: string;
  role: UserRole;
  school_tenant_id: string;
  turma_id: string;
  created_at: string;
}

export interface TurmaRecord {
  id: string;
  school_tenant_id: string;
  nome: string;
  periodo: string;
  ano_letivo: number;
}

export interface MuralAvisoRecord {
  id: string;
  school_tenant_id: string;
  turma_id: string;
  titulo: string;
  conteudo: string;
  autor_nome: string;
  autor_role: string;
  fixado: boolean;
  criado_em: string;
}

export interface AulaRecord {
  id: string;
  school_tenant_id: string;
  turma_id: string;
  modulo: string;
  titulo: string;
  tipo: "VIDEO" | "TEXTO" | "EXERCICIO";
  conteudo: string;
  ordem: number;
}

export interface NotaRecord {
  id: string;
  school_tenant_id: string;
  turma_id: string;
  aluno_email: string;
  disciplina: string;
  atividade: string;
  valor: number;
  feedback: string;
  criado_em: string;
}

export interface EntregaRecord {
  id: string;
  school_tenant_id: string;
  turma_id: string;
  aula_id: string;
  aluno_email: string;
  resposta: string;
  status: string;
  enviado_em: string;
}

export class HybridDatabase {
  private readonly sqlite: DatabaseSync;
  private readonly supabase: SupabaseClient | null;
  public readonly mode: "supabase+sqlite-fallback" | "sqlite-native";

  constructor(sqlitePath?: string) {
    const targetPath = sqlitePath || process.env.SQLITE_PATH || path.resolve(process.cwd(), "data", "hemera.sqlite");
    if (targetPath !== ":memory:") {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    }
    this.sqlite = new DatabaseSync(targetPath);
    this.initSchema();
    this.seedDefaults();

    const sbUrl = (process.env.SUPABASE_URL || "").trim();
    const sbKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
    if (sbUrl && sbKey) {
      this.supabase = createClient(sbUrl, sbKey, { auth: { persistSession: false } });
      this.mode = "supabase+sqlite-fallback";
    } else {
      this.supabase = null;
      this.mode = "sqlite-native";
    }
  }

  private initSchema(): void {
    this.sqlite.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        username TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL,
        school_tenant_id TEXT NOT NULL,
        turma_id TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS turmas (
        id TEXT PRIMARY KEY,
        school_tenant_id TEXT NOT NULL,
        nome TEXT NOT NULL,
        periodo TEXT NOT NULL,
        ano_letivo INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS mural_avisos (
        id TEXT PRIMARY KEY,
        school_tenant_id TEXT NOT NULL,
        turma_id TEXT NOT NULL,
        titulo TEXT NOT NULL,
        conteudo TEXT NOT NULL,
        autor_nome TEXT NOT NULL,
        autor_role TEXT NOT NULL,
        fixado INTEGER NOT NULL DEFAULT 0,
        criado_em TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS aulas (
        id TEXT PRIMARY KEY,
        school_tenant_id TEXT NOT NULL,
        turma_id TEXT NOT NULL,
        modulo TEXT NOT NULL,
        titulo TEXT NOT NULL,
        tipo TEXT NOT NULL,
        conteudo TEXT NOT NULL,
        ordem INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS notas (
        id TEXT PRIMARY KEY,
        school_tenant_id TEXT NOT NULL,
        turma_id TEXT NOT NULL,
        aluno_email TEXT NOT NULL,
        disciplina TEXT NOT NULL,
        atividade TEXT NOT NULL,
        valor REAL NOT NULL,
        feedback TEXT NOT NULL DEFAULT '',
        criado_em TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS entregas_exercicios (
        id TEXT PRIMARY KEY,
        school_tenant_id TEXT NOT NULL,
        turma_id TEXT NOT NULL,
        aula_id TEXT NOT NULL,
        aluno_email TEXT NOT NULL,
        resposta TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'ENVIADA',
        enviado_em TEXT NOT NULL
      );
    `);
  }

  private seedDefaults(): void {
    const countRow = this.sqlite.prepare("SELECT COUNT(*) as total FROM turmas").get() as { total: number };
    if (countRow.total > 0) return;

    const insertTurma = this.sqlite.prepare(
      "INSERT INTO turmas (id, school_tenant_id, nome, periodo, ano_letivo) VALUES (?, ?, ?, ?, ?)",
    );
    insertTurma.run("turma-9a", DEFAULT_SCHOOL_TENANT_ID, "9º Ano A — Matutino", "Matutino", 2026);
    insertTurma.run("turma-8b", DEFAULT_SCHOOL_TENANT_ID, "8º Ano B — Matutino", "Matutino", 2026);
    insertTurma.run("turma-1m", DEFAULT_SCHOOL_TENANT_ID, "1º Ensino Médio — Vespertino", "Vespertino", 2026);

    const insertAula = this.sqlite.prepare(
      "INSERT INTO aulas (id, school_tenant_id, turma_id, modulo, titulo, tipo, conteudo, ordem) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    );
    insertAula.run(
      "aula-9a-1",
      DEFAULT_SCHOOL_TENANT_ID,
      "turma-9a",
      "Módulo 1 — Álgebra Aplicada",
      "Equações do 2º Grau e Fórmula de Bhaskara",
      "TEXTO",
      "Estudo completo do discriminante delta, raízes reais e interpretação geométrica da parábola.",
      1,
    );
    insertAula.run(
      "aula-9a-2",
      DEFAULT_SCHOOL_TENANT_ID,
      "turma-9a",
      "Módulo 1 — Álgebra Aplicada",
      "Quiz Prático de Funções Quadráticas",
      "EXERCICIO",
      "Resolva os 5 exercícios contextualizados alinhados à BNCC (EF09MA09).",
      2,
    );
    insertAula.run(
      "aula-8b-1",
      DEFAULT_SCHOOL_TENANT_ID,
      "turma-8b",
      "Módulo 1 — Física Experimental",
      "Óptica Geométrica e Reflexão da Luz",
      "VIDEO",
      "Experimento guiado com espelhos planos e lei da reflexão.",
      1,
    );
  }

  public ping(): boolean {
    const row = this.sqlite.prepare("SELECT 1 as ok").get() as { ok: number } | undefined;
    return row?.ok === 1;
  }

  public getSupabaseClient(): SupabaseClient | null {
    return this.supabase;
  }

  // --- Users ---
  public findUserByEmailOrUsername(identifier: string): UserRecord | null {
    const clean = identifier.trim().toLowerCase();
    const row = this.sqlite
      .prepare("SELECT * FROM users WHERE lower(email) = ? OR lower(username) = ? LIMIT 1")
      .get(clean, clean) as UserRecord | undefined;
    return row || null;
  }

  public createUser(data: Omit<UserRecord, "id" | "created_at">): UserRecord {
    const user: UserRecord = {
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      ...data,
    };
    this.sqlite
      .prepare(
        `INSERT INTO users (id, name, username, email, password_hash, role, school_tenant_id, turma_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        user.id,
        user.name,
        user.username,
        user.email,
        user.password_hash,
        user.role,
        user.school_tenant_id,
        user.turma_id,
        user.created_at,
      );
    return user;
  }

  // --- Turmas ---
  public async listTurmas(schoolTenantId: string): Promise<TurmaRecord[]> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from("turmas")
        .select("id, school_tenant_id, nome, periodo, ano_letivo")
        .eq("school_tenant_id", schoolTenantId);
      if (!error && data && data.length > 0) {
        return data as TurmaRecord[];
      }
    }
    const rows = this.sqlite
      .prepare("SELECT id, school_tenant_id, nome, periodo, ano_letivo FROM turmas WHERE school_tenant_id = ? ORDER BY nome")
      .all(schoolTenantId) as unknown as TurmaRecord[];
    if (rows.length > 0) return rows;
    return [
      { id: DEFAULT_TURMA_ID, school_tenant_id: schoolTenantId, nome: "9º Ano A — Matutino", periodo: "Matutino", ano_letivo: 2026 },
      { id: "turma-8b", school_tenant_id: schoolTenantId, nome: "8º Ano B — Matutino", periodo: "Matutino", ano_letivo: 2026 },
    ];
  }

  // --- Mural Isolado ---
  public async listMuralAvisos(schoolTenantId: string, turmaId: string): Promise<MuralAvisoRecord[]> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from("mural_avisos")
        .select("*")
        .eq("school_tenant_id", schoolTenantId)
        .eq("turma_id", turmaId)
        .order("fixado", { ascending: false })
        .order("criado_em", { ascending: false });
      if (!error && data) {
        return data as MuralAvisoRecord[];
      }
    }

    const rows = this.sqlite
      .prepare(
        `SELECT id, school_tenant_id, turma_id, titulo, conteudo, autor_nome, autor_role, fixado, criado_em
         FROM mural_avisos
         WHERE school_tenant_id = ? AND turma_id = ?
         ORDER BY fixado DESC, criado_em DESC`,
      )
      .all(schoolTenantId, turmaId) as unknown as Array<Omit<MuralAvisoRecord, "fixado"> & { fixado: number }>;

    return rows.map((r) => ({ ...r, fixado: Boolean(r.fixado) }));
  }

  public async createMuralAviso(
    input: Omit<MuralAvisoRecord, "id" | "criado_em">,
  ): Promise<MuralAvisoRecord> {
    const aviso: MuralAvisoRecord = {
      id: crypto.randomUUID(),
      criado_em: new Date().toISOString(),
      ...input,
    };

    if (this.supabase) {
      const { data, error } = await this.supabase
        .from("mural_avisos")
        .insert(aviso)
        .select("*")
        .single();
      if (!error && data) {
        return data as MuralAvisoRecord;
      }
    }

    this.sqlite
      .prepare(
        `INSERT INTO mural_avisos (id, school_tenant_id, turma_id, titulo, conteudo, autor_nome, autor_role, fixado, criado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        aviso.id,
        aviso.school_tenant_id,
        aviso.turma_id,
        aviso.titulo,
        aviso.conteudo,
        aviso.autor_nome,
        aviso.autor_role,
        aviso.fixado ? 1 : 0,
        aviso.criado_em,
      );

    return aviso;
  }

  // --- Aulas (SalaDeAula — Supabase + SQLite fallback) ---
  public async listAulas(schoolTenantId: string, turmaId: string): Promise<AulaRecord[]> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from("aulas")
        .select("id, school_tenant_id, turma_id, modulo, titulo, tipo, conteudo, ordem")
        .eq("school_tenant_id", schoolTenantId)
        .eq("turma_id", turmaId)
        .order("ordem", { ascending: true });
      if (!error && data) {
        return data as AulaRecord[];
      }
    }
    return this.sqlite
      .prepare(
        `SELECT id, school_tenant_id, turma_id, modulo, titulo, tipo, conteudo, ordem
         FROM aulas WHERE school_tenant_id = ? AND turma_id = ? ORDER BY ordem ASC`,
      )
      .all(schoolTenantId, turmaId) as unknown as AulaRecord[];
  }

  public async createAula(input: Omit<AulaRecord, "id">): Promise<AulaRecord> {
    const aula: AulaRecord = { id: crypto.randomUUID(), ...input };
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from("aulas")
        .insert(aula)
        .select("*")
        .single();
      if (!error && data) {
        return data as AulaRecord;
      }
    }
    this.sqlite
      .prepare(
        `INSERT INTO aulas (id, school_tenant_id, turma_id, modulo, titulo, tipo, conteudo, ordem)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        aula.id,
        aula.school_tenant_id,
        aula.turma_id,
        aula.modulo,
        aula.titulo,
        aula.tipo,
        aula.conteudo,
        aula.ordem,
      );
    return aula;
  }

  // --- Notas (Boletim — Supabase + SQLite fallback) ---
  public async listNotas(schoolTenantId: string, turmaId: string, alunoEmail?: string): Promise<NotaRecord[]> {
    if (this.supabase) {
      let query = this.supabase
        .from("notas")
        .select("*")
        .eq("school_tenant_id", schoolTenantId)
        .eq("turma_id", turmaId)
        .order("criado_em", { ascending: false });
      if (alunoEmail) {
        query = query.ilike("aluno_email", alunoEmail);
      }
      const { data, error } = await query;
      if (!error && data) {
        return data as NotaRecord[];
      }
    }
    if (alunoEmail) {
      return this.sqlite
        .prepare(
          `SELECT * FROM notas WHERE school_tenant_id = ? AND turma_id = ? AND lower(aluno_email) = ?
           ORDER BY criado_em DESC`,
        )
        .all(schoolTenantId, turmaId, alunoEmail.toLowerCase()) as unknown as NotaRecord[];
    }
    return this.sqlite
      .prepare(
        `SELECT * FROM notas WHERE school_tenant_id = ? AND turma_id = ? ORDER BY criado_em DESC`,
      )
      .all(schoolTenantId, turmaId) as unknown as NotaRecord[];
  }

  public async createNota(input: Omit<NotaRecord, "id" | "criado_em">): Promise<NotaRecord> {
    const nota: NotaRecord = {
      id: crypto.randomUUID(),
      criado_em: new Date().toISOString(),
      ...input,
    };
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from("notas")
        .insert(nota)
        .select("*")
        .single();
      if (!error && data) {
        return data as NotaRecord;
      }
    }
    this.sqlite
      .prepare(
        `INSERT INTO notas (id, school_tenant_id, turma_id, aluno_email, disciplina, atividade, valor, feedback, criado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        nota.id,
        nota.school_tenant_id,
        nota.turma_id,
        nota.aluno_email,
        nota.disciplina,
        nota.atividade,
        nota.valor,
        nota.feedback,
        nota.criado_em,
      );
    return nota;
  }

  // --- Entregas de Exercícios (SalaDeAula) ---
  public async listEntregas(
    schoolTenantId: string,
    turmaId: string,
    alunoEmail?: string,
  ): Promise<EntregaRecord[]> {
    if (this.supabase) {
      let query = this.supabase
        .from("entregas_exercicios")
        .select("*")
        .eq("school_tenant_id", schoolTenantId)
        .eq("turma_id", turmaId)
        .order("enviado_em", { ascending: false });
      if (alunoEmail) {
        query = query.ilike("aluno_email", alunoEmail);
      }
      const { data, error } = await query;
      if (!error && data) {
        return data as EntregaRecord[];
      }
    }

    if (alunoEmail) {
      return this.sqlite
        .prepare(
          `SELECT * FROM entregas_exercicios
           WHERE school_tenant_id = ? AND turma_id = ? AND lower(aluno_email) = ?
           ORDER BY enviado_em DESC`,
        )
        .all(schoolTenantId, turmaId, alunoEmail.toLowerCase()) as unknown as EntregaRecord[];
    }
    return this.sqlite
      .prepare(
        `SELECT * FROM entregas_exercicios
         WHERE school_tenant_id = ? AND turma_id = ?
         ORDER BY enviado_em DESC`,
      )
      .all(schoolTenantId, turmaId) as unknown as EntregaRecord[];
  }

  public async createEntrega(
    input: Omit<EntregaRecord, "id" | "enviado_em" | "status">,
  ): Promise<EntregaRecord> {
    const entrega: EntregaRecord = {
      id: crypto.randomUUID(),
      status: "ENVIADA",
      enviado_em: new Date().toISOString(),
      ...input,
    };
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from("entregas_exercicios")
        .insert(entrega)
        .select("*")
        .single();
      if (!error && data) {
        return data as EntregaRecord;
      }
    }
    this.sqlite
      .prepare(
        `INSERT INTO entregas_exercicios (id, school_tenant_id, turma_id, aula_id, aluno_email, resposta, status, enviado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        entrega.id,
        entrega.school_tenant_id,
        entrega.turma_id,
        entrega.aula_id,
        entrega.aluno_email,
        entrega.resposta,
        entrega.status,
        entrega.enviado_em,
      );
    return entrega;
  }

  public close(): void {
    this.sqlite.close();
  }
}
