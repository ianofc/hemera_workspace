import crypto from "node:crypto";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { createApp, type AppBundle } from "../src/app.js";
import { signJwt, verifyJwt } from "../src/lib/jwt.js";

describe("Hemera OS Unified Node/TS Server (Core + PentaIA)", () => {
  let bundle: AppBundle;

  beforeEach(() => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.GEMINI_API_KEY;
    bundle = createApp({ sqlitePath: ":memory:" });
  });

  afterEach(() => {
    bundle.db.close();
  });

  it("exposes /api/status with Node runtime and sqlite-native mode", async () => {
    const res = await request(bundle.app).get("/api/status");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database_mode).toBe("sqlite-native");
    expect(res.body.features).toContain("pentaia_unified");
  });

  it("signs/verifies HS256 JWT and rejects tampered tokens", () => {
    const token = signJwt(
      {
        sub: "u1",
        name: "Ian",
        email: "ian@hemera.os",
        role: "professor",
        school_tenant_id: crypto.randomUUID(),
        turma_id: "turma-9a",
      },
      { secret: "unit-secret", expiresInSeconds: 300 },
    );

    const claims = verifyJwt(token, "unit-secret");
    expect(claims.email).toBe("ian@hemera.os");
    expect(() => verifyJwt(token, "wrong-secret")).toThrow(/Assinatura/);
  });

  it("enforces Zero-Trust isolation on Mural, Aulas, and Notas across schools and turmas", async () => {
    const schoolA = crypto.randomUUID();
    const schoolB = crypto.randomUUID();

    // 1. Registra professor e aluno da Escola A
    const regProf = await request(bundle.app)
      .post("/api/auth/register")
      .send({
        name: "Prof. Ian",
        email: "prof@escolaa.edu.br",
        password: "Password123!",
        role: "professor",
        school_tenant_id: schoolA,
        turma_id: "turma-9a",
      });
    expect(regProf.status).toBe(201);
    const profToken = regProf.body.token as string;

    // 2. Login real + /api/auth/me
    const login = await request(bundle.app)
      .post("/api/auth/login")
      .send({ email: "prof@escolaa.edu.br", password: "Password123!" });
    expect(login.status).toBe(200);

    const me = await request(bundle.app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${profToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.school_tenant_id).toBe(schoolA);

    // 3. Professor publica avisos separados em turma-9a e turma-8b
    const p1 = await request(bundle.app)
      .post("/api/mural")
      .set("Authorization", `Bearer ${profToken}`)
      .send({ turma_id: "turma-9a", titulo: "Prova 9A", conteudo: "Estudar álgebra.", fixado: true });
    expect(p1.status).toBe(201);

    const p2 = await request(bundle.app)
      .post("/api/mural")
      .set("Authorization", `Bearer ${profToken}`)
      .send({ turma_id: "turma-8b", titulo: "Lab 8B", conteudo: "Trazer jaleco." });
    expect(p2.status).toBe(201);

    // 4. Aluno da Escola A (turma-9a) só acessa turma-9a e leva 403 na turma-8b
    const regAluno = await request(bundle.app)
      .post("/api/auth/register")
      .send({
        name: "Lucas",
        email: "lucas@escolaa.edu.br",
        password: "Password123!",
        role: "aluno",
        school_tenant_id: schoolA,
        turma_id: "turma-9a",
      });
    expect(regAluno.status).toBe(201);
    const alunoToken = regAluno.body.token as string;

    const mural9a = await request(bundle.app)
      .get("/api/mural?turma_id=turma-9a")
      .set("Authorization", `Bearer ${alunoToken}`);
    expect(mural9a.status).toBe(200);
    expect(mural9a.body.avisos.map((a: { titulo: string }) => a.titulo)).toEqual(["Prova 9A"]);

    const crossTurmaRead = await request(bundle.app)
      .get("/api/mural?turma_id=turma-8b")
      .set("Authorization", `Bearer ${alunoToken}`);
    expect(crossTurmaRead.status).toBe(403);

    const crossTurmaPost = await request(bundle.app)
      .post("/api/mural")
      .set("Authorization", `Bearer ${alunoToken}`)
      .send({ turma_id: "turma-8b", titulo: "Invasão", conteudo: "Bloqueado" });
    expect(crossTurmaPost.status).toBe(403);

    // 5. Escola B não vê nenhum dado da Escola A
    const regB = await request(bundle.app)
      .post("/api/auth/register")
      .send({
        name: "Prof B",
        email: "profb@escolab.edu.br",
        password: "Password123!",
        role: "professor",
        school_tenant_id: schoolB,
      });
    const muralB = await request(bundle.app)
      .get("/api/mural?turma_id=turma-9a")
      .set("Authorization", `Bearer ${regB.body.token}`);
    expect(muralB.status).toBe(200);
    expect(muralB.body.avisos).toEqual([]);

    // 6. Aulas e Notas com isolamento
    const createAula = await request(bundle.app)
      .post("/api/aulas")
      .set("Authorization", `Bearer ${profToken}`)
      .send({
        turma_id: "turma-9a",
        modulo: "Módulo 1",
        titulo: "Funções Quadráticas",
        tipo: "TEXTO",
        conteudo: "Resumo completo.",
      });
    expect(createAula.status).toBe(201);

    const nota = await request(bundle.app)
      .post("/api/notas")
      .set("Authorization", `Bearer ${profToken}`)
      .send({
        turma_id: "turma-9a",
        aluno_email: "lucas@escolaa.edu.br",
        disciplina: "Matemática",
        atividade: "Lista 1",
        valor: 9.5,
        feedback: "Excelente raciocínio!",
      });
    expect(nota.status).toBe(201);

    const notasAluno = await request(bundle.app)
      .get("/api/notas?turma_id=turma-9a")
      .set("Authorization", `Bearer ${alunoToken}`);
    expect(notasAluno.status).toBe(200);
    expect(notasAluno.body.notas).toHaveLength(1);
    expect(notasAluno.body.notas[0].valor).toBe(9.5);
  });

  it("serves all ported PentaIA APIs (Health, Chat, BNCC Quiz, ZIOS, TAS, Heimdall, Gorjeio)", async () => {
    const reg = await request(bundle.app)
      .post("/api/auth/register")
      .send({ name: "Prof", email: "ia@hemera.os", password: "Password123!", role: "professor" });
    const token = reg.body.token as string;

    const health = await request(bundle.app).get("/api/ai/health");
    expect(health.status).toBe(200);
    expect(health.body.modules).toContain("ZIOS");

    const chat = await request(bundle.app)
      .post("/api/ai/chat")
      .send({ message: "Como explicar Bhaskara?", role: "professor", user_name: "Ian" });
    expect(chat.status).toBe(200);
    expect(chat.body.status).toBe("success");

    const quiz = await request(bundle.app)
      .post("/api/ai/gerar-questoes")
      .send({ tema: "Leis de Newton", quantidade: 3, dificuldade: "Média" });
    expect(quiz.status).toBe(200);
    expect(quiz.body.questoes).toHaveLength(3);

    const zios = await request(bundle.app)
      .post("/api/ai/proactive/observe")
      .send({
        user_role: "ALUNO",
        current_page: "boletim",
        user_name: "Lucas",
        meta_data: { media_geral: 5.2 },
      });
    expect(zios.status).toBe(200);
    expect(zios.body.should_speak).toBe(true);
    expect(zios.body.source).toBe("ZIOS");

    const heimdall = await request(bundle.app).get("/api/ai/heimdall/check?ip=127.0.0.1");
    expect(heimdall.status).toBe(200);
    expect(heimdall.body.status).toBe("INTERNAL");

    const tas = await request(bundle.app)
      .get("/api/ai/tas/recommend")
      .set("Authorization", `Bearer ${token}`);
    expect(tas.status).toBe(200);
    expect(tas.body.recommendations.length).toBeGreaterThan(0);

    const gorjeioCloud = await request(bundle.app)
      .post("/api/ai/gorjeio/send")
      .set("Authorization", `Bearer ${token}`)
      .send({ recipient_id: "turma-9a", payload: "Olá turma!" });
    expect(gorjeioCloud.status).toBe(200);
    expect(gorjeioCloud.body.mode).toBe("Cloud");

    const gorjeioBadSecret = await request(bundle.app)
      .post("/api/ai/gorjeio/send")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Gorjeio-Mode", "Secret")
      .send({ recipient_id: "turma-9a", content_type: "text/plain", payload: "nao-base64!" });
    expect(gorjeioBadSecret.status).toBe(422);
  });

  it("supports Entregas, CSV Boletim export with formula protection, Heimdall headers, and /api/ready", async () => {
    // 1. Readiness probe + Heimdall security headers
    const ready = await request(bundle.app).get("/api/ready");
    expect(ready.status).toBe(200);
    expect(ready.body.ready).toBe(true);
    expect(ready.headers["x-heimdall-shield"]).toBe("active");
    expect(ready.headers["x-content-type-options"]).toBe("nosniff");
    expect(ready.headers["x-frame-options"]).toBe("DENY");

    // 2. Registra professor e aluno
    const school = crypto.randomUUID();
    const profReg = await request(bundle.app)
      .post("/api/auth/register")
      .send({
        name: "Prof. CSV",
        email: "profcsv@hemera.os",
        password: "Password123!",
        role: "professor",
        school_tenant_id: school,
        turma_id: "turma-9a",
      });
    const profToken = profReg.body.token as string;

    const alunoReg = await request(bundle.app)
      .post("/api/auth/register")
      .send({
        name: "Aluno CSV",
        email: "alunocsv@hemera.os",
        password: "Password123!",
        role: "aluno",
        school_tenant_id: school,
        turma_id: "turma-9a",
      });
    const alunoToken = alunoReg.body.token as string;

    // 3. Aluno envia entrega na própria turma (201) e leva 403 em outra turma
    const okEntrega = await request(bundle.app)
      .post("/api/entregas")
      .set("Authorization", `Bearer ${alunoToken}`)
      .send({ turma_id: "turma-9a", aula_id: "aula-9a-2", resposta: "Alternativa A" });
    expect(okEntrega.status).toBe(201);
    expect(okEntrega.body.entrega.status).toBe("ENVIADA");

    const badEntrega = await request(bundle.app)
      .post("/api/entregas")
      .set("Authorization", `Bearer ${alunoToken}`)
      .send({ turma_id: "turma-8b", aula_id: "aula-8b-1", resposta: "Alternativa A" });
    expect(badEntrega.status).toBe(403);

    // 4. Professor lança nota com payload que tenta CSV formula injection (=SUM)
    await request(bundle.app)
      .post("/api/notas")
      .set("Authorization", `Bearer ${profToken}`)
      .send({
        turma_id: "turma-9a",
        aluno_email: "alunocsv@hemera.os",
        disciplina: "Matemática",
        atividade: "Simulado Final",
        valor: 9.2,
        feedback: "=CMD('calc')",
      });

    // 5. Exporta boletim CSV com proteção anti-formula injection e isolamento por turma
    const csvResp = await request(bundle.app)
      .get("/api/relatorios/boletim.csv?turma_id=turma-9a")
      .set("Authorization", `Bearer ${alunoToken}`);
    expect(csvResp.status).toBe(200);
    expect(csvResp.headers["content-type"]).toContain("text/csv");
    expect(csvResp.text).toContain("Simulado Final");
    expect(csvResp.text).toContain("'=CMD('calc')");

    const csvCrossTurma = await request(bundle.app)
      .get("/api/relatorios/boletim.csv?turma_id=turma-8b")
      .set("Authorization", `Bearer ${alunoToken}`);
    expect(csvCrossTurma.status).toBe(403);
  });

  it("executes full Phase 7 Cortex core: Turmas/Alunos CRUD, Chamada <75% alert, Diario, Horarios, and Weighted Boletim", async () => {
    const school = crypto.randomUUID();
    const profReg = await request(bundle.app)
      .post("/api/auth/register")
      .send({
        name: "Prof. Cortex",
        email: "profcortex@hemera.os",
        password: "Password123!",
        role: "professor",
        school_tenant_id: school,
      });
    const profToken = profReg.body.token as string;

    // 1. Criar Turma + Matricular Aluno
    const tResp = await request(bundle.app)
      .post("/api/turmas")
      .set("Authorization", `Bearer ${profToken}`)
      .send({ id: "turma-3a", nome: "3º Ano A Integral", periodo: "Integral", ano_letivo: 2026 });
    expect(tResp.status).toBe(201);

    const aResp = await request(bundle.app)
      .post("/api/alunos")
      .set("Authorization", `Bearer ${profToken}`)
      .send({ turma_id: "turma-3a", nome: "Maria Clara", email: "maria@hemera.os" });
    expect(aResp.status).toBe(201);

    // 2. Lançar notas com pesos diferentes (8.0 peso 2 + 5.0 peso 1 -> média ponderada = 7.0)
    await request(bundle.app)
      .post("/api/notas")
      .set("Authorization", `Bearer ${profToken}`)
      .send({
        turma_id: "turma-3a",
        aluno_email: "maria@hemera.os",
        disciplina: "Matemática",
        atividade: "Prova",
        valor: 8.0,
        peso: 2,
        bimestre: 1,
      });
    await request(bundle.app)
      .post("/api/notas")
      .set("Authorization", `Bearer ${profToken}`)
      .send({
        turma_id: "turma-3a",
        aluno_email: "maria@hemera.os",
        disciplina: "Matemática",
        atividade: "Trabalho",
        valor: 5.0,
        peso: 1,
        bimestre: 1,
      });

    // 3. Lançar 4 chamadas (2 presenças, 2 faltas -> 50% < 75% -> alerta_evasao + Reprovado por Falta)
    for (const [data, presente] of [
      ["2026-12-01", true],
      ["2026-12-02", true],
      ["2026-12-03", false],
      ["2026-12-04", false],
    ] as const) {
      const fResp = await request(bundle.app)
        .post("/api/frequencias")
        .set("Authorization", `Bearer ${profToken}`)
        .send({
          turma_id: "turma-3a",
          disciplina: "Matemática",
          data,
          registros: [{ aluno_email: "maria@hemera.os", presente }],
        });
      expect(fResp.status).toBe(201);
    }

    const freqGet = await request(bundle.app)
      .get("/api/frequencias?turma_id=turma-3a")
      .set("Authorization", `Bearer ${profToken}`);
    expect(freqGet.status).toBe(200);
    expect(freqGet.body.resumo[0].taxa_frequencia).toBe(50);
    expect(freqGet.body.resumo[0].alerta_evasao).toBe(true);

    // 4. Boletim consolidado com média ponderada (7.0) + situação Reprovado por Falta
    const boletim = await request(bundle.app)
      .get("/api/boletim?turma_id=turma-3a&aluno_email=maria@hemera.os")
      .set("Authorization", `Bearer ${profToken}`);
    expect(boletim.status).toBe(200);
    expect(boletim.body.media_geral_ponderada).toBe(7);
    expect(boletim.body.disciplinas[0].situacao).toBe("Reprovado por Falta");

    // 5. Diário de Classe + Plano de Aula + Grade Horária
    const dResp = await request(bundle.app)
      .post("/api/diario")
      .set("Authorization", `Bearer ${profToken}`)
      .send({ turma_id: "turma-3a", disciplina: "Matemática", data: "2026-12-07", conteudo: "Revisão ENEM" });
    expect(dResp.status).toBe(201);

    const hResp = await request(bundle.app)
      .put("/api/horarios")
      .set("Authorization", `Bearer ${profToken}`)
      .send({ turma_id: "turma-3a", dia_semana: "Segunda", horario: "07:30", disciplina: "Matemática" });
    expect(hResp.status).toBe(200);
    expect(hResp.body.horario.disciplina).toBe("Matemática");
  });
});
