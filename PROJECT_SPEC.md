# PROJECT_SPEC — Hemera OS (Ecossistema Unificado)

> Contrato arquitetural gerado pelo fluxo **IRIS Scanner + Auditoria Heimdall** sobre o repositório real em `C:\Users\Ian Santos\Downloads\hemera-react\hemera_workspace-main\hemera_workspace-main`.
>
> **Fronteira Oficial ([ECOSYSTEM_ARCHITECTURE.md](ECOSYSTEM_ARCHITECTURE.md)):** O Hemera OS é o **produto educacional** (AVA + Gestão Escolar). A inteligência compartilhada em runtime pertence ao repositório **`MultiVerso IO/pentaia`** (consumida via `Hemera_OS/server/src/lib/pentaiaClient.ts` com fallback offline), enquanto a automação de código pertence ao **`penta-spec-cli`** e a vitrine de gestão ao **`io_hub`**.

---

## 1. Identidade, Linhagem & Stack Real

### Identidade & Linhagem Arquitetural (Como os Projetos se Unificam no Hemera)
O **Hemera OS** é o Sistema Operativo Educacional unificado da **IO Santos Consultoria**, nascido da fusão e evolução de projetos anteriores presentes neste workspace:

| Projeto Ancestral / Irmão | Onde aparece no workspace | Contribuição real para o Hemera OS | Status no Hemera |
| :--- | :--- | :--- | :--- |
| **Cortex / IO Conscios (IsoCortex)** | `Hemera_OS/backend/backup_cortex_2025-11-27_07-10/`, `Hemera_OS/fastapi_service/main.py` (`IO CONSCIOS API`) | Núcleo cognitivo original ("Soul OS & Pedagogical Brain") e roteadores de chat/educação/proatividade. | Evoluído para o núcleo cognitivo da **PentaIA** (`Hemera_OS/pentaia/fastapi_service/`). |
| **NioCortex** | `Hemera_OS/backend/niocortex/`, `Hemera_OS/backend/core/`, `tripé/niocortexlumenios/` | Motor Django multi-tenant (`School`, `CustomUser`, `tenant_id`, `nivel_ensino`, `fase_vida`), ponte `PentaIAClient` e API headless (`/api/status/`, `/api/status/login/`). | Motor de backend principal (`Hemera_OS/backend/`), em higienização de rotas legadas. |
| **Lumenios** | `Hemera_OS/backend/lumenios1/`, `tripé/niocortexlumenios/lumenios1/` | Domínio pedagógico completo (`Turma`, `Disciplina`, `Horario`, `Aluno`, `Atividade`, `Nota`, `Frequencia`, `PlanoDeAula`, `DiarioClasse`). | Domínio preservado no backend; **proibido ressuscitar o nome/UI legada "Lumenios"**. |
| **PentaIA (ZIOS · TAS · IRIS · Mercúrio · Heimdall)** | `Hemera_OS/pentaia/` (`zios/`, `tas/`, `mercurio/`, `fastapi_service/`) | **ZIOS** (cérebro proativo, porta `8002`), **TAS** (motor de recomendação `Accumbens`/`SARA`/`Thalamus`), **IRIS** (visão/tendências via `IRIS_SCAN_URL`), **Mercúrio** (hub broadcaster/roteamento), **Heimdall** (segurança Zero-Trust, AES-256, `ThreatDetector`). | Camada oficial de inteligência e segurança (`pentaia` na porta `8001` no `docker-compose.yml`). |
| **Lyv / YourLife** | Referenciado em `niocortex/urls.py` (`yourlife.social`) e estética social em `Login.tsx` | Experiência de feed/mural vivo e engajamento escolar em mosaico. | Estética e dinâmica social incorporadas ao AVA (sem vazar dados entre turmas). |
| **Hemera Aurora → Hemera OS** | `tripé/hemera-aurora-main/` → `Hemera_OS/frontend/` | Vitrine unificada em **Tema Claro / Aurora Glass** adaptada por fase escolar (`Creche`, `Fundamental`, `Médio`, `Graduação`, `Aluno`, `Professor`, `SalaDeAula`, `Biblioteca`). | **Frontend oficial ativo** (`Hemera_OS/frontend/`). |

### Stack Real & Orquestração (`docker-compose.yml` — 100% Node.js / TypeScript)
- **Servidor Unificado (`server`, `./Hemera_OS/server`, porta `8000`):** Node.js 22 + TypeScript + Express + Zod + JWT HS256 (`node:crypto`) + Camada Híbrida **Supabase (`@supabase/supabase-js`) com fallback automático em `node:sqlite`** + **APIs da PentaIA integradas** (`/api/ai/*`, Gemini REST + fallback determinístico).
- **Frontend (`frontend`, `./Hemera_OS/frontend`, porta `5173`):** React 18.3 + TypeScript 5.8 + Vite 8 + Tailwind CSS 3.4 + shadcn/ui (Radix) + Framer Motion + React Router 6 + TanStack Query + Axios + `@supabase/supabase-js` + Vitest (`VITE_API_URL=http://localhost:8000`, `VITE_AI_URL=http://localhost:8000`).
- **Referência Python arquivada (fora do runtime ativo):** `Hemera_OS/backend/` (Django legado) e `Hemera_OS/pentaia/` (FastAPI legado) mantidos apenas como histórico arquitetural.
- **Schema Supabase (`Hemera_OS/frontend/src/integrations/supabase/database.types.ts`):**
  - Tabelas existentes: `profiles` (`id`, `full_name`, `display_name`, `avatar_url`, `bio`, `education_level`, `school_name`, `school_tenant_id`, `created_at`, `updated_at`) e `user_roles` (`id`, `user_id`, `role`, `created_at`).
  - RPC existente: `has_role(_role, _user_id)`.
  - Enums existentes: `app_role` (`professor | aluno | admin`) e `education_level` (`creche | fundamental_1 | fundamental_2 | medio | superior`).
  - Tabelas acadêmicas no Supabase (`turmas`, `murais`, `avisos`, `aulas`, `modulos`, `notas`, `atividades`): **[PENDENTE / NÃO IMPLEMENTADO]**.

---

## 2. Mapa de Arquitetura & Pastas

### Módulos Ativos (`Hemera_OS/`)
- `Hemera_OS/frontend/` — Aplicação principal React/Vite/TS (**93 arquivos de código**):
  - `index.html`, `vite.config.ts`, `tailwind.config.ts` — Entrada e configuração de build.
  - `src/App.tsx` — Roteador principal (`/login`, `/signup`, `/creche`, `/fundamental`, `/medio`, `/graduacao`, `/aluno`, `/disciplinas`, `/desempenho`, `/biblioteca`, `/sala-de-aula/:id`, `/professor`, `/professor/*`, `/profile`).
  - `src/hooks/useAuth.tsx` — Fonte única de verdade de autenticação no frontend (`AuthProvider` / `useAuth`).
  - `src/contexts/HemeraContext.tsx` — Contexto legado (deve delegar/unificar com `useAuth` para eliminar conflito de providers).
  - `src/components/ProtectedRoute.tsx` — Guarda de rotas protegidas por papel (`aluno` / `professor`).
  - `src/components/layout/` — `AppLayout.tsx`, `AuroraBackground.tsx`, `Navbar.tsx`, `Sidebar.tsx`, `Footer.tsx`.
  - `src/components/ui/` — Biblioteca shadcn/ui higienizada para Light Mode / Aurora Glass.
  - `src/pages/` — `Login.tsx`, `Signup.tsx`, `Index.tsx`, `AlunoDashboard.tsx`, `ProfessorDashboard.tsx`, `CrecheDashboard.tsx`, `FundamentalDashboard.tsx`, `MedioDashboard.tsx`, `GraduacaoDashboard.tsx`, `SalaDeAula.tsx`, `Biblioteca.tsx`, `Profile.tsx`, `NotFound.tsx`.
  - `src/services/api.ts` — Cliente Axios (`VITE_API_URL`, fallback `http://localhost:8000`).
  - `src/integrations/supabase/` — `client.ts` e `database.types.ts`.
- `Hemera_OS/backend/` — Backend Django (**186 arquivos**): `niocortex/`, `core/`, `lumenios1/` (domínio pedagógico legado), `fastapi_service/` (cópia antiga).
- `Hemera_OS/pentaia/` — Ecossistema PentaIA (**79 arquivos**): `fastapi_service/`, `mercurio/`, `tas/`, `zios/`.
- `Hemera_OS/fastapi_service/` — Cópia duplicada fora de `pentaia/` (**10 arquivos**, import `post` quebrado — candidato a arquivamento/remoção).

### Arquivo Morto / Referência Histórica (NÃO alterar em novas features)
- `tripé/hemera-aurora-main/` (**80 arquivos**) e `tripé/niocortexlumenios/` (**238 arquivos**).
- `NOTAS/` e `test_pdf.py` (scripts avulsos de extração de PDF).

---

## 3. Regras Inegociáveis (Hard Constraints)

1. **Tema estritamente claro (Light Mode / High Contrast / Aurora Glass):**
   - **PROIBIDO** dark mode (`dark:*`, `bg-slate-800/900/950`, `bg-gray-800/900/950`, `bg-zinc-950`, `bg-black`, `data-theme="dark"`).
   - Overlays de modais/drawers devem usar vidro fosco claro (`bg-slate-500/25 backdrop-blur-sm` ou equivalente claro) em vez de `bg-black`.
2. **Zero marcas de terceiros não solicitadas:**
   - **PROIBIDO** qualquer meta tag, título, URL, comentário ou dependência de **Lovable** (`lovable.dev`, `@Lovable`, `lovable-tagger`).
3. **Zero placeholders e preservação de funcionalidades:**
   - Proibido `// ... restante`, `# TODO: implement`, `NotImplementedError` ou remoção silenciosa de rotas e telas existentes.
4. **Isolamento multi-tenant / por turma:**
   - Murais, avisos, notas e salas devem sempre respeitar `school_tenant_id` e `turma_id`.
5. **Escopo cirúrgico:**
   - Cada tarefa do `MVP_PLAN.md` altera no máximo 1 a 3 arquivos (ou grupo coeso pequeno) com backup prévio em `.spec_backups/` e auditoria Heimdall obrigatória.

---

## 4. Estado Atual vs. Lacunas Detectadas

### Concluído nas Fases 1 a 7 (Verificado por Heimdall + Server Vitest + Frontend Vitest + Vite Build + Smoke Test HTTP)
- **Stack 100% Node.js / TypeScript (`Hemera_OS/server/` + `Hemera_OS/frontend/`):** servidor unificado Express + Zod + JWT HS256 + **Supabase + RLS Zero-Trust (`supabase/001_hemera_schema_rls.sql`) com fallback automático em `node:sqlite` nativo** + todas as APIs da PentaIA (`/api/ai/*`).
- **Ciclo Pedagógico Completo (Aurora Glass Light Mode):** `AuthProvider` unificado, `MuralTurma.tsx` (isolado por turma), `SalaDeAula.tsx` (Aulas + Notas + entregas reais em `/api/entregas` + Mentor ZIOS), `ZiosInsightsBar.tsx` (trilhas TAS + observador proativo ZIOS + exportação CSV Excel-safe `/api/relatorios/boletim.csv`) e `PentaIaStudio.tsx` (Gerador BNCC + publicação na Sala de Aula + lançamento de notas + CSV).
- **Núcleo Escolar Básico do Cortex Legado (Fase 7):** CRUD real de Turmas e Alunos/Matrícula (`/api/turmas`, `/api/alunos`), Chamada Diária / Frequência com alerta automático `< 75%` (`/api/frequencias`), Diário de Classe e Planos de Aula (`/api/diario`, `/api/planos-aula`), Média Ponderada real (`src/lib/grades.ts`, port de `grade_service.py`) + Boletim Bimestral (`/api/boletim`, `peso`/`bimestre` em `/api/notas`), Grade Horária editável (`/api/horarios`), Materiais da Turma (`/api/materiais`) e Carteirinha Estudantil Digital com QR Code (`CortexGestaoPanel.tsx`, `BoletimCompleto.tsx`, `CarteirinhaDigital.tsx`).
- **Prontidão de Produção (Fase 6):** Middleware **Heimdall** (security headers, rate-limit em `/api/auth`, anti-CSV-injection, `/api/ready`), `Hemera_OS/frontend/Dockerfile.prod` + `nginx.conf`, `docker-compose.prod.yml` e `DEPLOY.md`.

### Próximos Passos Comerciais (Opcional)
- Aplicar `Hemera_OS/server/supabase/001_hemera_schema_rls.sql` no projeto Supabase de produção e publicar com `docker compose -f docker-compose.prod.yml up -d --build`.

---

## 5. Critério de Pronto (DoD) & Prompt de Inicialização

### Critério de Pronto (DoD)
1. `npm run build` em `Hemera_OS/frontend` conclui com código `0`.
2. `npm run test` (`vitest run`) passa 100%.
3. Auditoria Heimdall (`spec_scanner.py audit --static-only`) em `Hemera_OS/frontend` retorna **0 violações CRITICAL**.

### Prompt de Inicialização
> "Leia o `PROJECT_SPEC.md` na raiz do Hemera e siga estritamente as Regras Inegociáveis (Hard Constraints) e a linhagem unificada antes de editar qualquer arquivo. Atue apenas em `Hemera_OS/` sem ressuscitar código legado de `tripé/` ou `lumenios1/`."
