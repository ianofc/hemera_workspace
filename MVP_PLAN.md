# Plano de Execução MVP: Higienização e Estabilização do Hemera_OS/frontend

## 1. Resumo Arquitetural da Mudança
Este plano corrige os erros estruturais e violações às *Hard Constraints* no frontend oficial (`Hemera_OS/frontend/`) sem alterar o backend Django nem ressuscitar código legado de `tripé/` ou `lumenios1/`. Cada tarefa toca no máximo 2 a 3 arquivos para manter escopo cirúrgico, unificar a autenticação em `AuthProvider` (`useAuth.tsx`), zerar 100% de resíduos de Lovable/dark mode e validar com build (`vite build`), testes (`vitest run`) e Auditoria Heimdall.

## 2. Mapa de Arquivos Impactados
- `[EDITAR]` `Hemera_OS/frontend/src/App.tsx` — corrigir JSX inválido em `<BrowserRouter future={{ ... }}>`.
- `[EDITAR]` `Hemera_OS/frontend/index.html` — remover 100% de metadados/links Lovable e aplicar identidade Hemera OS em `pt-BR`.
- `[EDITAR]` `Hemera_OS/frontend/vite.config.ts` — remover comentários residuais de `lovable-tagger`.
- `[EDITAR]` `Hemera_OS/frontend/src/hooks/useAuth.tsx` — consolidar sessão unificada (`user`, `role`, `token`, `isAuthenticated`, `login`, `register`, `logout`).
- `[EDITAR]` `Hemera_OS/frontend/src/contexts/HemeraContext.tsx` — transformar em ponte compatível sobre `useAuth` eliminando conflito de providers.
- `[EDITAR]` `Hemera_OS/frontend/src/pages/Login.tsx` — conectar ao `useAuth` unificado e remover `bg-slate-900` do mockup.
- `[EDITAR]` `Hemera_OS/frontend/src/pages/Signup.tsx` — migrar de `useHemera` para `useAuth` unificado e substituir botão `bg-slate-900`/`bg-slate-800` por padrão Aurora Glass.
- `[EDITAR]` `Hemera_OS/frontend/src/components/ui/alert.tsx` — remover classe `dark:border-destructive`.
- `[EDITAR]` `Hemera_OS/frontend/src/components/ui/alert-dialog.tsx` — substituir overlay `bg-black/80` por vidro claro (`bg-slate-500/25 backdrop-blur-sm`).
- `[EDITAR]` `Hemera_OS/frontend/src/components/ui/dialog.tsx` — substituir overlay `bg-black/80` por vidro claro (`bg-slate-500/25 backdrop-blur-sm`).
- `[EDITAR]` `Hemera_OS/frontend/src/components/ui/drawer.tsx` — substituir overlay `bg-black/80` por vidro claro (`bg-slate-500/25 backdrop-blur-sm`).
- `[EDITAR]` `Hemera_OS/frontend/src/components/ui/sheet.tsx` — substituir overlay `bg-black/80` por vidro claro (`bg-slate-500/25 backdrop-blur-sm`).
- `[CRIAR]` `Hemera_OS/frontend/src/test/auth-and-routing.test.tsx` — testes Vitest cobrindo `AuthProvider`, `ProtectedRoute` e renderização de `Login`/`Signup`.

## 3. Tarefas Atômicas (Ordem de Execução)

### Tarefa 1: Corrigir JSX do App.tsx e remover resíduos Lovable
- **Alvo:** `Hemera_OS/frontend/src/App.tsx`, `Hemera_OS/frontend/index.html`, `Hemera_OS/frontend/vite.config.ts`
- **O que fazer:**
  - Corrigir `<BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>` em `src/App.tsx`.
  - Substituir todas as referências a Lovable em `index.html` por título, descrição e `lang="pt-BR"` oficiais do **Hemera OS**.
  - Limpar comentários residuais de `lovable-tagger` em `vite.config.ts`.
- **Restrições aplicadas:** Zero Lovable / preservar todas as rotas existentes / sem placeholders.
- **Prompt de Execução:**
  > "Com base no `PROJECT_SPEC.md`, execute apenas a Tarefa 1 corrigindo `<BrowserRouter>` em `App.tsx` e removendo qualquer referência a Lovable em `index.html` e `vite.config.ts`."

### Tarefa 2: Unificar AuthProvider e eliminar conflito com HemeraContext
- **Alvo:** `Hemera_OS/frontend/src/hooks/useAuth.tsx`, `Hemera_OS/frontend/src/contexts/HemeraContext.tsx`
- **O que fazer:**
  - Evoluir `useAuth.tsx` para expor `user` (`id`, `name`, `email`, `role`), `role`, `token`, `isAuthenticated`, `login`, `register` e `logout`, preservando compatibilidade com `login('aluno' | 'professor')` e persistência em `localStorage`.
  - Atualizar `HemeraContext.tsx` para delegar ao `useAuth` (evitando crash quando algum componente chamar `useHemera()`).
- **Restrições aplicadas:** Tipagem TypeScript estrita / sem quebrar `ProtectedRoute` / sem placeholders.
- **Prompt de Execução:**
  > "Com base no `PROJECT_SPEC.md`, execute apenas a Tarefa 2 unificando a autenticação em `useAuth.tsx` e mantendo `HemeraContext.tsx` como camada de compatibilidade."

### Tarefa 3: Estabilizar Login e Signup em Tema Claro Aurora Glass
- **Alvo:** `Hemera_OS/frontend/src/pages/Login.tsx`, `Hemera_OS/frontend/src/pages/Signup.tsx`
- **O que fazer:**
  - Em `Login.tsx`, trocar `bg-slate-900` do mockup por `bg-slate-300/90` e passar o `email` digitado para `useAuth().login`.
  - Em `Signup.tsx`, migrar para `useAuth().register`, adicionar seleção de perfil (`aluno` / `professor`), redirecionar diretamente para `/${role}` e trocar `bg-slate-900 hover:bg-slate-800` pelo estilo primário claro Aurora (`bg-amber-500 hover:bg-amber-600`).
- **Restrições aplicadas:** Tema estritamente claro / zero `bg-slate-800`/`bg-slate-900` / preservar layout e animações existentes.
- **Prompt de Execução:**
  > "Com base no `PROJECT_SPEC.md`, execute apenas a Tarefa 3 higienizando `Login.tsx` e `Signup.tsx` para Tema Claro Aurora Glass e autenticando via `useAuth` unificado."

### Tarefa 4: Higienizar componentes UI contra Dark Mode e overlays escuros
- **Alvo:** `Hemera_OS/frontend/src/components/ui/alert.tsx`, `Hemera_OS/frontend/src/components/ui/alert-dialog.tsx`, `Hemera_OS/frontend/src/components/ui/dialog.tsx`
- **O que fazer:**
  - Remover `dark:border-destructive` em `alert.tsx`.
  - Substituir `bg-black/80` por `bg-slate-500/25 backdrop-blur-sm` em `alert-dialog.tsx` e `dialog.tsx`.
- **Restrições aplicadas:** Zero `dark:*` e zero `bg-black` / manter animações e props Radix intactas.
- **Prompt de Execução:**
  > "Com base no `PROJECT_SPEC.md`, execute apenas a Tarefa 4 removendo classes dark mode de `alert.tsx`, `alert-dialog.tsx` e `dialog.tsx`."

### Tarefa 5: Higienizar Drawer/Sheet e adicionar testes automatizados de Auth e Rotas
- **Alvo:** `Hemera_OS/frontend/src/components/ui/drawer.tsx`, `Hemera_OS/frontend/src/components/ui/sheet.tsx`, `Hemera_OS/frontend/src/test/auth-and-routing.test.tsx`
- **O que fazer:**
  - Substituir `bg-black/80` por `bg-slate-500/25 backdrop-blur-sm` em `drawer.tsx` e `sheet.tsx`.
  - Criar `src/test/auth-and-routing.test.tsx` validando `AuthProvider` (`login`, `register`, `logout`), `ProtectedRoute` (redirecionamento sem sessão e por papel) e renderização limpa de `Login` e `Signup`.
- **Restrições aplicadas:** Zero `bg-black` / testes Vitest determinísticos / DoD completo.
- **Prompt de Execução:**
  > "Com base no `PROJECT_SPEC.md`, execute apenas a Tarefa 5 higienizando `drawer.tsx` e `sheet.tsx` e criando os testes em `auth-and-routing.test.tsx`."

## 4. Checklist de Validação (Auditoria Heimdall)
- [x] `Hemera_OS/frontend/src/App.tsx` compila sem erro JSX (`npm run build` — 2781 módulos, 4,55s).
- [x] Zero ocorrências de `Lovable`/`lovable`, `dark:*`, `bg-slate-800`, `bg-slate-900` e `bg-black` em todos os 94 arquivos de `Hemera_OS/frontend/`.
- [x] `Login` e `Signup` autenticam pelo mesmo `AuthProvider` sem erro em runtime (com ponte compatível em `HemeraContext.tsx`).
- [x] `npm run test` (`vitest run`) passa 100% (2 arquivos, 4 testes aprovados, incluindo correção de `vitest.config.ts`).


---

# Fase 2 — Backend Django JWT + Mural Isolado por Turma + Consolidação PentaIA

## 5. Tarefas Atômicas da Fase 2

### Tarefa 6: Corrigir boot do Django (settings.py, urls.py, apps.py) e remover segredo hardcoded
- **Alvo:** `Hemera_OS/backend/niocortex/settings.py`, `Hemera_OS/backend/niocortex/urls.py`, `Hemera_OS/backend/lumenios1/pedagogico/apps.py`
- **O que fazer:**
  - Alinhar `INSTALLED_APPS` e `urlpatterns` apenas aos módulos reais presentes em `Hemera_OS/backend/` (`core`, `lumenios1.pedagogico`, `lumenios1.plataforma`), com carregamento defensivo de pacotes opcionais (`corsheaders`, `django_htmx`, `daphne`, `channels`).
  - Remover a URL PostgreSQL com senha hardcoded de `settings.py`, usando `DATABASE_URL` quando definida e fallback seguro para SQLite (`BASE_DIR / "data" / "db.sqlite3"`), além de fallback `LocMemCache` quando `REDIS_URL` não estiver definida.
  - Corrigir `name = 'lumenios1.pedagogico'` em `lumenios1/pedagogico/apps.py` (mantendo `label = 'pedagogico'`) e `name = 'lumenios1.plataforma'` em `lumenios1/plataforma/apps.py`.
- **Restrições aplicadas:** Zero segredos hardcoded / zero includes quebrados / compatibilidade total com `core.CustomUser` e `pedagogico.Turma`.

### Tarefa 7: Implementar JWT assinado (HS256), Registro e API de Mural Isolado por Turma
- **Alvo:** `Hemera_OS/backend/core/models.py`, `Hemera_OS/backend/niocortex/api.py`, `Hemera_OS/backend/niocortex/urls.py`
- **O que fazer:**
  - Adicionar modelo `MuralAviso` em `core/models.py` isolado por `school_tenant_id` (`UUIDField`) e `turma_id` (`CharField` / FK opcional `pedagogico.Turma`), com `titulo`, `conteudo`, `autor`, `autor_nome`, `autor_role`, `fixado`, `criado_em`.
  - Substituir `uuid4()` em `niocortex/api.py` por **JWT assinado HS256** (`PyJWT` / HMAC-SHA256) com expiração, claims `sub`, `email`, `role`, `school_tenant_id`, `turma_id`, mais endpoints:
    - `POST /api/auth/login/` (mantendo alias `/api/status/login/`)
    - `POST /api/auth/register/`
    - `GET /api/auth/me/`
    - `GET /api/turmas/` (filtrada pelo `school_tenant_id` do usuário)
    - `GET /api/mural/?turma_id=...` e `POST /api/mural/` (estritamente isolado por `school_tenant_id` + `turma_id`, bloqueando cross-tenant/cross-turma com `403`).
- **Restrições aplicadas:** Isolamento Zero-Trust por `school_tenant_id` e `turma_id` / zero vazamento entre turmas.

### Tarefa 8: Consolidar PentaIA FastAPI como instância única e corrigir duplicatas
- **Alvo:** `Hemera_OS/pentaia/fastapi_service/main.py`, `Hemera_OS/fastapi_service/main.py`, `Hemera_OS/backend/fastapi_service/DEPRECATED_DUPLICATE.md`
- **O que fazer:**
  - Garantir que `Hemera_OS/pentaia/fastapi_service/main.py` é a instância oficial canônica (expondo health check com módulos reais e CORS).
  - Corrigir o import quebrado (`post` → delegação limpa para `Hemera_OS/pentaia/fastapi_service.main` com aviso de depreciação) em `Hemera_OS/fastapi_service/main.py` e documentar `Hemera_OS/backend/fastapi_service/` como cópia depreciada.
- **Restrições aplicadas:** Sem remoção destrutiva de pastas legadas; zero `ImportError`.

### Tarefa 9: Conectar Frontend ao Backend JWT real e criar Mural Isolado por Turma (Aurora Glass)
- **Alvo:** `Hemera_OS/frontend/src/services/api.ts`, `Hemera_OS/frontend/src/hooks/useAuth.tsx`, `Hemera_OS/frontend/src/components/MuralTurma.tsx`
- **O que fazer:**
  - Evoluir `src/services/api.ts` com `authService` (`login`, `register`, `me`), `muralService` (`listTurmas`, `listAvisos`, `createAviso`) e `pentaiaService` (`health`), usando `Authorization: Bearer <token>` e fallback local transparente quando o backend estiver offline em modo demo.
  - Atualizar `useAuth.tsx` (`schoolTenantId`, `turmaId`, `turmas`) para propagar o isolamento de turma/escola.
  - Criar `src/components/MuralTurma.tsx` em **Tema Claro Aurora Glass** (seletor de turma para professor, turma isolada fixa para aluno, criação e listagem de avisos sem vazar entre turmas) e integrá-lo em `AlunoDashboard.tsx` e `ProfessorDashboard.tsx`.
- **Restrições aplicadas:** Tema Claro Aurora Glass / zero `dark:*`, zero `bg-black`, zero `bg-slate-900`, zero Lovable.

### Tarefa 10: Suíte de testes de Backend (JWT + isolamento de mural + PentaIA) e Frontend (Mural + Auth)
- **Alvo:** `Hemera_OS/backend/tests/test_hemera_api.py`, `Hemera_OS/frontend/src/test/mural-turma.test.tsx`
- **O que fazer:**
  - Testar emissão/verificação de JWT, registro, login e **bloqueio de vazamento entre turmas e escolas** no backend + health check da PentaIA FastAPI.
  - Testar renderização e isolamento por turma no componente `MuralTurma` via Vitest, além de `npm run build` e Auditoria Heimdall com 0 violações.


---

# Fase 7 — Núcleo Escolar Básico do Cortex Legado (CRUD Turmas/Alunos, Frequência, Diário, Horários e Média Ponderada)

> Mapeado diretamente do código real de `C:\Users\Ian Santos\Desktop\VSCODE\cortex` (`forms_legacy.py`, `grade_service.py`) e `Hemera_OS/backend/core/views/`.

## 6. Tarefas Atômicas da Fase 7

### Tarefa 11: CRUD Real de Turmas e Alunos + Matrícula (Cortex `TurmaForm` / `AlunoForm`)
- **Alvo:** `Hemera_OS/server/src/lib/db.ts`, `Hemera_OS/server/src/routes/academic.ts`, `Hemera_OS/server/supabase/001_hemera_schema_rls.sql`
- **O que fazer:**
  - Adicionar endpoints `POST/PATCH/DELETE /api/turmas` e `GET/POST/PATCH/DELETE /api/alunos` isolados por `school_tenant_id`, suportando matrícula, transferência de turma e importação em lote (CSV/JSON).
  - Atualizar schema SQLite e `001_hemera_schema_rls.sql` com tabela `alunos` e RLS.
- **Restrições aplicadas:** Isolamento Zero-Trust por `school_tenant_id` / apenas professor/admin gerenciam turmas e matrículas.

### Tarefa 12: Chamada Diária / Frequência (`PresencaForm`) e Alerta de Faltas (< 75%)
- **Alvo:** `Hemera_OS/server/src/lib/db.ts`, `Hemera_OS/server/src/routes/academic.ts`, `Hemera_OS/frontend/src/components/ChamadaTurma.tsx`
- **O que fazer:**
  - Criar tabela `frequencias` (`school_tenant_id`, `turma_id`, `aluno_id`, `disciplina`, `data`, `presente`, `justificativa`) e endpoints `GET/POST /api/frequencias` com cálculo automático de taxa de frequência por aluno.
  - Criar componente `ChamadaTurma.tsx` (Aurora Glass Light Mode) para o professor marcar presença em 1 clique por data/turma e exibir alerta automático quando o aluno ficar abaixo de 75%.
- **Restrições aplicadas:** Tema Claro Aurora Glass / zero `dark:*` / testes automatizados.

### Tarefa 13: Diário de Classe & Planos de Aula (`DiarioForm`, `PlanoDeAulaForm`)
- **Alvo:** `Hemera_OS/server/src/lib/db.ts`, `Hemera_OS/server/src/routes/academic.ts`, `Hemera_OS/frontend/src/components/DiarioClasse.tsx`
- **O que fazer:**
  - Criar tabelas/endpoints `GET/POST /api/diario` e `GET/POST /api/planos-aula` integrados ao gerador `/api/ai/lesson-plan` da PentaIA.
  - Criar `DiarioClasse.tsx` em Aurora Glass integrado ao `ProfessorDashboard.tsx`.
- **Restrições aplicadas:** Tema Claro Aurora Glass / sem placeholders / isolamento por turma.

### Tarefa 14: Atividades com Peso + Média Ponderada Real (`grade_service.py`) + Boletim por Bimestre
- **Alvo:** `Hemera_OS/server/src/lib/grades.ts`, `Hemera_OS/server/src/routes/academic.ts`, `Hemera_OS/frontend/src/components/BoletimCompleto.tsx`
- **O que fazer:**
  - Portar a lógica de `calcular_media_ponderada` do Cortex legado para `src/lib/grades.ts` (suportando pesos por avaliação e divisão por 1º/2º/3º/4º bimestre).
  - Expor `GET /api/boletim` consolidando média ponderada + % de frequência + situação (`Aprovado`, `Recuperação`, `Reprovado por Falta`) e exibir no `AlunoDashboard` e `ProfessorDashboard`.
- **Restrições aplicadas:** Validação unitária em Vitest / compatível com exportação CSV e PDF.

### Tarefa 15: Grade Horária Real (`salvar_horario` / `grade_horaria`) substituindo `gradeMock`
- **Alvo:** `Hemera_OS/server/src/routes/academic.ts`, `Hemera_OS/frontend/src/pages/ProfessorDashboard.tsx`, `Hemera_OS/frontend/src/pages/AlunoDashboard.tsx`
- **O que fazer:**
  - Criar `GET/PUT /api/horarios` persistido por `school_tenant_id` e `turma_id` (dia da semana, horário início/fim, disciplina, professor).
  - Conectar a grade de `ProfessorDashboard.tsx` (removendo dependência exclusiva de `gradeMock`) e exibir a grade da turma no `AlunoDashboard.tsx`.
- **Restrições aplicadas:** Preservar layout existente / fallback offline seguro.

### Tarefa 16: Carteirinha Estudantil Digital (QR Code) + Materiais da Turma (`MaterialForm`)
- **Alvo:** `Hemera_OS/frontend/src/pages/Profile.tsx`, `Hemera_OS/frontend/src/components/CarteirinhaDigital.tsx`, `Hemera_OS/frontend/src/test/fase7-cortex-core.test.tsx`
- **O que fazer:**
  - Criar `CarteirinhaDigital.tsx` (Aurora Glass Light Mode com matrícula, escola, turma e QR Code de validação) e biblioteca de materiais da turma (`/api/materiais`).
  - Cobrir toda a Fase 7 com testes Vitest (servidor + frontend), `vite build` e Auditoria Heimdall com 0 violações.

## 7. Checklist de Validação da Fase 7 (Auditoria Heimdall + Testes)
- [x] Tarefa 11: CRUD real de Turmas (`/api/turmas`) e Alunos/Matrícula (`/api/alunos`) + schema Supabase RLS atualizado.
- [x] Tarefa 12: Chamada Diária (`/api/frequencias`) e alerta automático de risco de falta (`< 75%`).
- [x] Tarefa 13: Diário de Classe (`/api/diario`) e Planos de Aula (`/api/planos-aula`) integrados ao `CortexGestaoPanel.tsx`.
- [x] Tarefa 14: Média Ponderada real (`src/lib/grades.ts`), `peso`/`bimestre` em `/api/notas`, Boletim completo (`/api/boletim`) e `BoletimCompleto.tsx`.
- [x] Tarefa 15: Grade Horária editável persistida (`/api/horarios`) integrada no `ProfessorDashboard.tsx`.
- [x] Tarefa 16: Carteirinha Estudantil Digital com QR Code (`CarteirinhaDigital.tsx`) e Materiais da Turma (`/api/materiais`) integrados no `AlunoDashboard.tsx`.
