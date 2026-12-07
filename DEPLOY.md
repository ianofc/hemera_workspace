# Guia de Deploy em Produção — Hemera OS (100% Node.js / TypeScript)

## 1. Provisionar Banco e Políticas RLS no Supabase (Opcional — fallback SQLite automático)
1. Abra o **SQL Editor** do seu projeto Supabase.
2. Cole e execute o arquivo idempotente:
   `Hemera_OS/server/supabase/001_hemera_schema_rls.sql`
3. Todas as tabelas (`schools`, `turmas`, `mural_avisos`, `aulas`, `notas`, `entregas_exercicios`) e políticas **RLS Zero-Trust Heimdall** por `school_tenant_id` e `turma_id` serão criadas automaticamente.

## 2. Configurar Variáveis de Ambiente (`Hemera_OS/server/.env`)
Copie `Hemera_OS/server/.env.example` para `Hemera_OS/server/.env` e preencha:

```env
PORT=8000
JWT_SECRET=gere-uma-chave-longa-aleatoria-aqui
SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sua-service-role-key
GEMINI_API_KEY=sua-chave-gemini-api
```

> **Modo single-container sem Supabase:** deixe `SUPABASE_URL` vazio e o servidor usará automaticamente o banco nativo **`node:sqlite`** persistido no volume Docker `hemera_prod_data`.

## 3. Subir em Produção (Docker + Nginx Proxy)
```bash
docker compose -f docker-compose.prod.yml up -d --build
```
- **App Web (Nginx SPA + proxy `/api`):** `http://localhost`
- **Readiness Probe (Heimdall):** `GET http://localhost/api/ready`
- **Status Geral:** `GET http://localhost/api/status`
- **PentaIA Health:** `GET http://localhost/api/ai/health`
