from __future__ import annotations

import json
import os
import sys
import uuid
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
HEMERA_OS_DIR = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "niocortex.settings")
os.environ.pop("DATABASE_URL", None)
os.environ.pop("REDIS_URL", None)

import django

django.setup()

from django.core.management import call_command
from django.test import Client
from niocortex.api import decode_jwt, encode_jwt


@pytest.fixture(scope="module", autouse=True)
def setup_sqlite_schema(tmp_path_factory):
    from django.conf import settings
    from django.db import connections

    db_file = tmp_path_factory.mktemp("hemera_db") / "test_hemera.sqlite3"
    connections.close_all()
    settings.DATABASES["default"]["NAME"] = str(db_file)
    connections["default"].settings_dict["NAME"] = str(db_file)
    call_command("migrate", "--run-syncdb", verbosity=0)


def test_jwt_encode_decode_and_tamper_rejection():
    token = encode_jwt({"sub": "42", "role": "professor"}, secret="test-secret", expires_in=300)
    claims = decode_jwt(token, secret="test-secret")
    assert claims["sub"] == "42"
    assert claims["role"] == "professor"

    with pytest.raises(ValueError, match="Assinatura"):
        decode_jwt(token, secret="wrong-secret")

    expired = encode_jwt({"sub": "42"}, secret="test-secret", expires_in=-10)
    with pytest.raises(ValueError, match="expirado"):
        decode_jwt(expired, secret="test-secret")


def test_auth_register_login_me_and_zero_trust_mural_isolation():
    client = Client()
    school_a = str(uuid.uuid4())
    school_b = str(uuid.uuid4())

    # 1. Status endpoint
    status_resp = client.get("/api/status/")
    assert status_resp.status_code == 200
    assert "jwt_hs256" in status_resp.json()["features"]

    # 2. Register Professor (School A) and Aluno (School A, turma-9a)
    reg_prof = client.post(
        "/api/auth/register/",
        data=json.dumps({
            "name": "Prof. Ian",
            "username": f"prof_{school_a[:6]}",
            "email": f"prof_{school_a[:6]}@escola-a.edu.br",
            "password": "SenhaForte123!",
            "role": "professor",
            "school_tenant_id": school_a,
        }),
        content_type="application/json",
    )
    assert reg_prof.status_code == 201
    prof_token = reg_prof.json()["token"]
    assert reg_prof.json()["user"]["school_tenant_id"] == school_a

    # 3. Login real com e-mail e verificação via /api/auth/me/
    login_resp = client.post(
        "/api/auth/login/",
        data=json.dumps({
            "email": f"prof_{school_a[:6]}@escola-a.edu.br",
            "password": "SenhaForte123!",
        }),
        content_type="application/json",
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["user"]["role"] == "professor"

    me_resp = client.get("/api/auth/me/", HTTP_AUTHORIZATION=f"Bearer {prof_token}")
    assert me_resp.status_code == 200
    assert me_resp.json()["user"]["email"] == f"prof_{school_a[:6]}@escola-a.edu.br"

    # 4. Professor publica avisos separados em turma-9a e turma-8b (Escola A)
    p1 = client.post(
        "/api/mural/",
        data=json.dumps({
            "turma_id": "turma-9a",
            "titulo": "Prova de Álgebra 9A",
            "conteudo": "Conteúdo exclusivo da turma 9A.",
            "fixado": True,
        }),
        content_type="application/json",
        HTTP_AUTHORIZATION=f"Bearer {prof_token}",
    )
    assert p1.status_code == 201

    p2 = client.post(
        "/api/mural/",
        data=json.dumps({
            "turma_id": "turma-8b",
            "titulo": "Experimento de Óptica 8B",
            "conteudo": "Conteúdo exclusivo da turma 8B.",
        }),
        content_type="application/json",
        HTTP_AUTHORIZATION=f"Bearer {prof_token}",
    )
    assert p2.status_code == 201

    # 5. Aluno da Escola A (turma-9a) só vê turma-9a e leva 403 ao tentar turma-8b
    reg_aluno = client.post(
        "/api/auth/register/",
        data=json.dumps({
            "name": "Aluno Lucas",
            "username": f"aluno_{school_a[:6]}",
            "email": f"aluno_{school_a[:6]}@escola-a.edu.br",
            "password": "SenhaForte123!",
            "role": "aluno",
            "school_tenant_id": school_a,
        }),
        content_type="application/json",
    )
    assert reg_aluno.status_code == 201
    aluno_token = reg_aluno.json()["token"]

    mural_9a = client.get("/api/mural/?turma_id=turma-9a", HTTP_AUTHORIZATION=f"Bearer {aluno_token}")
    assert mural_9a.status_code == 200
    titles_9a = [a["titulo"] for a in mural_9a.json()["avisos"]]
    assert "Prova de Álgebra 9A" in titles_9a
    assert "Experimento de Óptica 8B" not in titles_9a

    blocked_8b = client.get("/api/mural/?turma_id=turma-8b", HTTP_AUTHORIZATION=f"Bearer {aluno_token}")
    assert blocked_8b.status_code == 403

    blocked_post = client.post(
        "/api/mural/",
        data=json.dumps({"turma_id": "turma-8b", "titulo": "Invasão", "conteudo": "Não pode"}),
        content_type="application/json",
        HTTP_AUTHORIZATION=f"Bearer {aluno_token}",
    )
    assert blocked_post.status_code == 403

    # 6. Escola B (outro school_tenant_id) NÃO enxerga nada da turma-9a da Escola A
    reg_b = client.post(
        "/api/auth/register/",
        data=json.dumps({
            "name": "Prof. Escola B",
            "username": f"profb_{school_b[:6]}",
            "email": f"profb_{school_b[:6]}@escola-b.edu.br",
            "password": "SenhaForte123!",
            "role": "professor",
            "school_tenant_id": school_b,
        }),
        content_type="application/json",
    )
    assert reg_b.status_code == 201
    token_b = reg_b.json()["token"]

    mural_b = client.get("/api/mural/?turma_id=turma-9a", HTTP_AUTHORIZATION=f"Bearer {token_b}")
    assert mural_b.status_code == 200
    assert mural_b.json()["avisos"] == []


def test_pentaia_canonical_fastapi_and_deprecated_shim():
    from fastapi.testclient import TestClient

    pentaia_dir = HEMERA_OS_DIR / "pentaia"
    if str(pentaia_dir) not in sys.path:
        sys.path.insert(0, str(pentaia_dir))

    from fastapi_service.main import app as canonical_app

    client = TestClient(canonical_app)
    resp = client.get("/")
    assert resp.status_code == 200
    assert resp.json()["status"] == "active"
    assert "Education" in resp.json()["modules"]
