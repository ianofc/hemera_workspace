# HANDOFF_CONTEXT — Hemera OS (Transição de Conversa para Workspace Ativo)

> Use este arquivo ao abrir `C:\Users\Ian Santos\Downloads\hemera-react\hemera_workspace-main\hemera_workspace-main` como **Workspace ativo no Antigravity** para herdar 100% do histórico, decisões e próximos passos sem retrabalho.

---

## 1. O que já foi concluído e testado (Fases 1 a 6)
- **Repositório GitHub sincronizado via SSH:** `git@github.com:ianofc/hemera_workspace.git` (branch `main`).
- **Stack 100% Node.js 22 / TypeScript** (substituindo Django + FastAPI no runtime ativo):
  - **Servidor Unificado (`Hemera_OS/server/`, porta `8000`):** Express + Zod + JWT HS256 (`node:crypto`) + Camada Híbrida **Supabase + fallback automático `node:sqlite`** + **Middleware Heimdall** (security headers, rate-limit `/api/auth`, anti-CSV-injection, `/api/ready`).
  - **APIs já prontas:** `/api/status`, `/api/ready`, `/api/auth/{login,register,me}`, `/api/turmas`, `/api/mural` (isolado Zero-Trust por `school_tenant_id` + `turma_id`, bloqueio `403` cross-turma), `/api/aulas`, `/api/notas`, `/api/entregas`, `/api/relatorios/boletim.csv`, e toda a suíte **PentaIA** (`/api/ai/{health,chat,gerar-questoes,lesson-plan,proactive/observe,proactive/analyze-performance,tas/recommend,heimdall/check,gorjeio/send}`).
  - **Frontend Aurora Glass (`Hemera_OS/frontend/`, porta `5173`):** 0 violações Heimdall (zero Lovable, zero dark mode), `AuthProvider` unificado, `MuralTurma.tsx`, `SalaDeAula.tsx` (Aulas + Notas + Entregas + Mentor ZIOS), `ZiosInsightsBar.tsx` (trilhas TAS + CSV) e `PentaIaStudio.tsx` (gerador BNCC + notas + CSV).
  - **Banco de Produção + Deploy:** `Hemera_OS/server/supabase/001_hemera_schema_rls.sql`, `Dockerfile.prod`, `nginx.conf`, `docker-compose.prod.yml` e `DEPLOY.md`.
- **Contas de teste locais já criadas no SQLite (`Hemera_OS/server/data/hemera.sqlite`):**
  - Professor: `professor@hemera.os` / `hemera123`
  - Aluno (`turma-9a`): `aluno@hemera.os` / `hemera123`

## 2. Próxima Missão Prioritária — Fase 7 (Trazer o Básico Real do Cortex Legado)
Mapeado diretamente de `C:\Users\Ian Santos\Desktop\VSCODE\cortex` (`app/forms/forms_legacy.py`, `app/services/grade_service.py`) e `Hemera_OS/backend/core/views/`:
1. **CRUD de Turmas e Alunos (`TurmaForm`, `AlunoForm`, `EditarAlunoForm`)** — criar/editar/remover turmas e matricular/transferir alunos (com importação CSV via `papaparse` aproveitada do Ágora OS).
2. **Chamada / Frequência Diária (`PresencaForm`)** — lançar presença/falta por turma/data/disciplina e calcular % de frequência (alerta automático < 75%).
3. **Diário de Classe & Planos de Aula (`DiarioForm`, `PlanoDeAulaForm`)** — registro diário de conteúdo ministrado + CRUD de planos de aula integrados ao gerador BNCC da PentaIA.
4. **Atividades com Peso & Média Ponderada (`AtividadeForm` + `grade_service.calcular_media_ponderada`)** — cálculo real por bimestre/unidade no Boletim.
5. **Grade Horária Real (`salvar_horario` / `grade_horaria`)** — substituir `gradeMock` em `ProfessorDashboard.tsx` por persistência real no banco (`/api/horarios`).
6. **Carteirinha Estudantil Digital + Materiais (`carteirinha_digital`, `MaterialForm`) + Boletim PDF A4** (reaproveitando `tasPdfGenerator.ts` do Censo CEEP).

> As tarefas atômicas (Tarefas 11 a 16) já estão detalhadas no final de `MVP_PLAN.md`.

## 3. Prompt Pronto para Abrir a Nova Conversa neste Workspace
> "Leia `PROJECT_SPEC.md`, `HANDOFF_CONTEXT.md` e a **Fase 7** do `MVP_PLAN.md`. Vamos executar a Fase 7 (núcleo escolar básico do Cortex legado em Node/TS + Aurora Glass Light Mode) tarefa por tarefa com testes e Auditoria Heimdall."
