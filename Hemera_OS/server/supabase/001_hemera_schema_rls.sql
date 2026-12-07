-- ============================================================================
-- Hemera OS — Schema de Produção Supabase + Políticas RLS Zero-Trust (Heimdall)
-- Isolamento estrito por school_tenant_id e turma_id.
-- Idempotente: pode ser executado com segurança no SQL Editor do Supabase.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Escolas (Tenants)
create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique default gen_random_uuid(),
  nome text not null,
  created_at timestamptz not null default now()
);

-- 2. Turmas
create table if not exists public.turmas (
  id text primary key,
  school_tenant_id uuid not null,
  nome text not null,
  periodo text not null default 'Matutino',
  ano_letivo integer not null default 2026,
  created_at timestamptz not null default now()
);
create index if not exists idx_turmas_tenant on public.turmas (school_tenant_id);

-- 3. Mural de Avisos Isolado por Turma
create table if not exists public.mural_avisos (
  id uuid primary key default gen_random_uuid(),
  school_tenant_id uuid not null,
  turma_id text not null,
  titulo text not null,
  conteudo text not null,
  autor_nome text not null,
  autor_role text not null default 'professor',
  fixado boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists idx_mural_tenant_turma on public.mural_avisos (school_tenant_id, turma_id);

-- 4. Aulas e Exercícios da Sala de Aula
create table if not exists public.aulas (
  id text primary key,
  school_tenant_id uuid not null,
  turma_id text not null,
  modulo text not null,
  titulo text not null,
  tipo text not null check (tipo in ('VIDEO', 'TEXTO', 'EXERCICIO')),
  conteudo text not null,
  ordem integer not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists idx_aulas_tenant_turma on public.aulas (school_tenant_id, turma_id);

-- 5. Notas / Boletim Escolar
create table if not exists public.notas (
  id uuid primary key default gen_random_uuid(),
  school_tenant_id uuid not null,
  turma_id text not null,
  aluno_email text not null,
  disciplina text not null,
  atividade text not null,
  valor numeric(4,2) not null check (valor >= 0 and valor <= 10),
  feedback text not null default '',
  criado_em timestamptz not null default now()
);
create index if not exists idx_notas_tenant_turma_aluno on public.notas (school_tenant_id, turma_id, aluno_email);

-- 6. Entregas de Exercícios (SalaDeAula)
create table if not exists public.entregas_exercicios (
  id uuid primary key default gen_random_uuid(),
  school_tenant_id uuid not null,
  turma_id text not null,
  aula_id text not null,
  aluno_email text not null,
  resposta text not null,
  status text not null default 'ENVIADA',
  enviado_em timestamptz not null default now()
);
create index if not exists idx_entregas_tenant_turma on public.entregas_exercicios (school_tenant_id, turma_id, aluno_email);

-- ============================================================================
-- HEIMDALL ZERO-TRUST: Row Level Security (RLS)
-- Claims esperadas no JWT: school_tenant_id, turma_id, role, email
-- ============================================================================

alter table public.schools enable row level security;
alter table public.turmas enable row level security;
alter table public.mural_avisos enable row level security;
alter table public.aulas enable row level security;
alter table public.notas enable row level security;
alter table public.entregas_exercicios enable row level security;

create or replace function public.hemera_claim(claim_key text)
returns text
language sql
stable
as $$
  select coalesce(
    current_setting('request.jwt.claims', true)::jsonb ->> claim_key,
    ''
  );
$$;

-- Turmas: isolamento por escola (aluno só enxerga a própria turma)
drop policy if exists "turmas_tenant_isolation" on public.turmas;
create policy "turmas_tenant_isolation"
  on public.turmas
  for select
  using (
    school_tenant_id::text = public.hemera_claim('school_tenant_id')
    and (
      public.hemera_claim('role') in ('professor', 'admin')
      or id = public.hemera_claim('turma_id')
    )
  );

-- Mural: leitura e escrita estritamente isoladas por escola + turma
drop policy if exists "mural_select_isolation" on public.mural_avisos;
create policy "mural_select_isolation"
  on public.mural_avisos
  for select
  using (
    school_tenant_id::text = public.hemera_claim('school_tenant_id')
    and (
      public.hemera_claim('role') in ('professor', 'admin')
      or turma_id = public.hemera_claim('turma_id')
    )
  );

drop policy if exists "mural_insert_isolation" on public.mural_avisos;
create policy "mural_insert_isolation"
  on public.mural_avisos
  for insert
  with check (
    school_tenant_id::text = public.hemera_claim('school_tenant_id')
    and (
      public.hemera_claim('role') in ('professor', 'admin')
      or turma_id = public.hemera_claim('turma_id')
    )
  );

-- Aulas: professores escrevem na própria escola; alunos leem apenas sua turma
drop policy if exists "aulas_select_isolation" on public.aulas;
create policy "aulas_select_isolation"
  on public.aulas
  for select
  using (
    school_tenant_id::text = public.hemera_claim('school_tenant_id')
    and (
      public.hemera_claim('role') in ('professor', 'admin')
      or turma_id = public.hemera_claim('turma_id')
    )
  );

drop policy if exists "aulas_professor_write" on public.aulas;
create policy "aulas_professor_write"
  on public.aulas
  for insert
  with check (
    school_tenant_id::text = public.hemera_claim('school_tenant_id')
    and public.hemera_claim('role') in ('professor', 'admin')
  );

-- Notas: professor lê/escreve notas da escola; aluno lê apenas as próprias notas
drop policy if exists "notas_select_isolation" on public.notas;
create policy "notas_select_isolation"
  on public.notas
  for select
  using (
    school_tenant_id::text = public.hemera_claim('school_tenant_id')
    and (
      public.hemera_claim('role') in ('professor', 'admin')
      or (turma_id = public.hemera_claim('turma_id') and lower(aluno_email) = lower(public.hemera_claim('email')))
    )
  );

drop policy if exists "notas_professor_write" on public.notas;
create policy "notas_professor_write"
  on public.notas
  for insert
  with check (
    school_tenant_id::text = public.hemera_claim('school_tenant_id')
    and public.hemera_claim('role') in ('professor', 'admin')
  );

-- Entregas de Exercícios: aluno envia/vê as próprias; professor vê todas da escola
drop policy if exists "entregas_select_isolation" on public.entregas_exercicios;
create policy "entregas_select_isolation"
  on public.entregas_exercicios
  for select
  using (
    school_tenant_id::text = public.hemera_claim('school_tenant_id')
    and (
      public.hemera_claim('role') in ('professor', 'admin')
      or (turma_id = public.hemera_claim('turma_id') and lower(aluno_email) = lower(public.hemera_claim('email')))
    )
  );

drop policy if exists "entregas_insert_isolation" on public.entregas_exercicios;
create policy "entregas_insert_isolation"
  on public.entregas_exercicios
  for insert
  with check (
    school_tenant_id::text = public.hemera_claim('school_tenant_id')
    and turma_id = public.hemera_claim('turma_id')
  );


-- ============================================================================
-- Fase 7 — Núcleo Escolar Básico do Cortex Legado (Alunos, Frequência, Diário, Planos, Horários, Materiais)
-- ============================================================================

alter table public.notas add column if not exists peso numeric(4,2) not null default 1;
alter table public.notas add column if not exists bimestre integer not null default 1 check (bimestre between 1 and 4);

create table if not exists public.alunos (
  id uuid primary key default gen_random_uuid(),
  school_tenant_id uuid not null,
  turma_id text not null,
  nome text not null,
  email text not null,
  matricula text not null,
  criado_em timestamptz not null default now()
);
create index if not exists idx_alunos_tenant_turma on public.alunos (school_tenant_id, turma_id);

create table if not exists public.frequencias (
  id uuid primary key default gen_random_uuid(),
  school_tenant_id uuid not null,
  turma_id text not null,
  aluno_email text not null,
  disciplina text not null default 'Geral',
  data date not null,
  presente boolean not null default true,
  justificativa text not null default ''
);
create index if not exists idx_freq_tenant_turma on public.frequencias (school_tenant_id, turma_id, aluno_email);

create table if not exists public.diario_classe (
  id uuid primary key default gen_random_uuid(),
  school_tenant_id uuid not null,
  turma_id text not null,
  disciplina text not null,
  data date not null,
  conteudo text not null,
  observacoes text not null default '',
  autor_nome text not null,
  criado_em timestamptz not null default now()
);

create table if not exists public.planos_aula (
  id uuid primary key default gen_random_uuid(),
  school_tenant_id uuid not null,
  turma_id text not null,
  disciplina text not null,
  titulo text not null,
  objetivos_bncc text not null default '',
  conteudo text not null,
  data date not null,
  criado_em timestamptz not null default now()
);

create table if not exists public.horarios (
  id uuid primary key default gen_random_uuid(),
  school_tenant_id uuid not null,
  turma_id text not null,
  dia_semana text not null,
  horario text not null,
  disciplina text not null,
  professor text not null
);

create table if not exists public.materiais (
  id uuid primary key default gen_random_uuid(),
  school_tenant_id uuid not null,
  turma_id text not null,
  disciplina text not null,
  titulo text not null,
  url text not null,
  tipo text not null default 'PDF',
  criado_em timestamptz not null default now()
);

alter table public.alunos enable row level security;
alter table public.frequencias enable row level security;
alter table public.diario_classe enable row level security;
alter table public.planos_aula enable row level security;
alter table public.horarios enable row level security;
alter table public.materiais enable row level security;
