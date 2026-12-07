import base64
import hashlib
import hmac
import json
import time
import uuid
from typing import Any

from django.conf import settings
from django.contrib.auth import authenticate
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt

DEFAULT_TENANT_UUID = uuid.UUID('00000000-0000-4000-8000-000000000001')
DEFAULT_TURMA_ID = 'turma-9a'


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode('ascii')


def _b64url_decode(data: str) -> bytes:
    padding = '=' * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def encode_jwt(payload: dict[str, Any], secret: str | None = None, expires_in: int | None = None) -> str:
    """Emite um JWT HS256 assinado (RFC 7519) sem depender de bibliotecas externas."""
    signing_secret = (secret or getattr(settings, 'JWT_SECRET_KEY', settings.SECRET_KEY)).encode('utf-8')
    now = int(time.time())
    exp_seconds = expires_in if expires_in is not None else getattr(settings, 'JWT_EXPIRATION_SECONDS', 86400)
    full_payload = {
        **payload,
        'iat': now,
        'exp': now + exp_seconds,
    }
    header_b64 = _b64url_encode(json.dumps({'alg': 'HS256', 'typ': 'JWT'}, separators=(',', ':')).encode('utf-8'))
    payload_b64 = _b64url_encode(json.dumps(full_payload, separators=(',', ':')).encode('utf-8'))
    signing_input = f'{header_b64}.{payload_b64}'.encode('ascii')
    signature = hmac.new(signing_secret, signing_input, hashlib.sha256).digest()
    return f'{header_b64}.{payload_b64}.{_b64url_encode(signature)}'


def decode_jwt(token: str, secret: str | None = None) -> dict[str, Any]:
    """Valida assinatura HS256 e expiração de um JWT."""
    parts = token.split('.')
    if len(parts) != 3:
        raise ValueError('Token JWT malformado.')
    header_b64, payload_b64, sig_b64 = parts
    signing_secret = (secret or getattr(settings, 'JWT_SECRET_KEY', settings.SECRET_KEY)).encode('utf-8')
    expected_sig = hmac.new(
        signing_secret,
        f'{header_b64}.{payload_b64}'.encode('ascii'),
        hashlib.sha256,
    ).digest()
    actual_sig = _b64url_decode(sig_b64)
    if not hmac.compare_digest(expected_sig, actual_sig):
        raise ValueError('Assinatura JWT inválida.')
    payload = json.loads(_b64url_decode(payload_b64).decode('utf-8'))
    if int(payload.get('exp', 0)) < int(time.time()):
        raise ValueError('Token JWT expirado.')
    return payload


def _cors_json(payload: dict[str, Any], status: int = 200) -> JsonResponse:
    response = JsonResponse(payload, status=status)
    response['Access-Control-Allow-Origin'] = '*'
    response['Access-Control-Allow-Headers'] = 'Authorization, Content-Type'
    response['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
    return response


def _normalize_role(raw_role: str | None) -> str:
    val = (raw_role or 'aluno').strip().lower()
    if val in {'professor', 'docente', 'admin', 'gestor'}:
        return 'professor'
    return 'aluno'


def _user_tenant_uuid(user) -> uuid.UUID:
    if getattr(user, 'tenant_id', None):
        return user.tenant_id
    if getattr(user, 'school', None) and getattr(user.school, 'tenant_id', None):
        return user.school.tenant_id
    return DEFAULT_TENANT_UUID


def _user_turma_id(user) -> str:
    if getattr(user, 'turma_id', None):
        return str(user.turma_id)
    return DEFAULT_TURMA_ID


def _serialize_user(user) -> dict[str, Any]:
    return {
        'id': str(user.id),
        'name': user.get_full_name() or user.username,
        'email': user.email,
        'role': _normalize_role(getattr(user, 'role', None)),
        'school_tenant_id': str(_user_tenant_uuid(user)),
        'turma_id': _user_turma_id(user),
    }


def _issue_user_token(user) -> str:
    data = _serialize_user(user)
    return encode_jwt({
        'sub': data['id'],
        'name': data['name'],
        'email': data['email'],
        'role': data['role'],
        'school_tenant_id': data['school_tenant_id'],
        'turma_id': data['turma_id'],
    })


def _extract_claims(request) -> tuple[dict[str, Any] | None, JsonResponse | None]:
    auth_header = request.META.get('HTTP_AUTHORIZATION', '')
    if not auth_header.startswith('Bearer '):
        return None, _cors_json({'error': 'Token Bearer obrigatório.'}, status=401)
    raw_token = auth_header[7:].strip()
    try:
        claims = decode_jwt(raw_token)
        return claims, None
    except ValueError as exc:
        return None, _cors_json({'error': str(exc)}, status=401)


def api_status(request):
    if request.method == 'OPTIONS':
        return _cors_json({'ok': True})
    return _cors_json({
        'status': 'ok',
        'system': 'Hemera OS Backend',
        'features': ['jwt_hs256', 'mural_isolado_por_turma', 'multi_tenant'],
    })


@csrf_exempt
def api_login(request):
    if request.method == 'OPTIONS':
        return _cors_json({'ok': True})
    if request.method != 'POST':
        return _cors_json({'error': 'Apenas POST'}, status=405)

    try:
        body = json.loads(request.body or '{}')
    except json.JSONDecodeError:
        return _cors_json({'error': 'Payload JSON inválido.'}, status=400)

    identifier = (body.get('email') or body.get('username') or '').strip()
    password = body.get('password') or ''
    if not identifier or not password:
        return _cors_json({'error': 'Informe e-mail/usuário e senha.'}, status=400)

    from core.models import CustomUser

    user = None
    try:
        u = CustomUser.objects.get(email__iexact=identifier)
        user = authenticate(request, username=u.username, password=password)
    except CustomUser.DoesNotExist:
        user = authenticate(request, username=identifier, password=password)

    if user is None:
        return _cors_json({'error': 'Credenciais inválidas.'}, status=401)

    return _cors_json({
        'token': _issue_user_token(user),
        'user': _serialize_user(user),
    })


@csrf_exempt
def api_register(request):
    if request.method == 'OPTIONS':
        return _cors_json({'ok': True})
    if request.method != 'POST':
        return _cors_json({'error': 'Apenas POST'}, status=405)

    try:
        body = json.loads(request.body or '{}')
    except json.JSONDecodeError:
        return _cors_json({'error': 'Payload JSON inválido.'}, status=400)

    email = (body.get('email') or '').strip().lower()
    password = body.get('password') or ''
    name = (body.get('name') or '').strip()
    username = (body.get('username') or (email.split('@')[0] if '@' in email else '')).strip()
    role = _normalize_role(body.get('role'))
    requested_tenant = body.get('school_tenant_id')

    if not email or not password or not username:
        return _cors_json({'error': 'Campos obrigatórios: email, username e password.'}, status=400)

    from core.models import CustomUser, School

    if CustomUser.objects.filter(email__iexact=email).exists() or CustomUser.objects.filter(username__iexact=username).exists():
        return _cors_json({'error': 'Já existe uma conta com este e-mail ou nome de usuário.'}, status=409)

    try:
        tenant_uuid = uuid.UUID(str(requested_tenant)) if requested_tenant else DEFAULT_TENANT_UUID
    except ValueError:
        return _cors_json({'error': 'school_tenant_id inválido (UUID esperado).'}, status=400)

    school, _ = School.objects.get_or_create(
        tenant_id=tenant_uuid,
        defaults={'nome': 'Escola Hemera Padrão'},
    )

    name_parts = name.split(' ', 1) if name else [username]
    user = CustomUser.objects.create_user(
        username=username,
        email=email,
        password=password,
        first_name=name_parts[0],
        last_name=name_parts[1] if len(name_parts) > 1 else '',
        role=role.upper(),
        school=school,
        tenant_id=tenant_uuid,
        is_professor=(role == 'professor'),
        is_aluno=(role == 'aluno'),
    )

    return _cors_json(
        {
            'token': _issue_user_token(user),
            'user': _serialize_user(user),
        },
        status=201,
    )


def api_me(request):
    if request.method == 'OPTIONS':
        return _cors_json({'ok': True})
    claims, err = _extract_claims(request)
    if err:
        return err
    return _cors_json({
        'user': {
            'id': claims['sub'],
            'name': claims.get('name', ''),
            'email': claims.get('email', ''),
            'role': claims.get('role', 'aluno'),
            'school_tenant_id': claims.get('school_tenant_id', str(DEFAULT_TENANT_UUID)),
            'turma_id': claims.get('turma_id', DEFAULT_TURMA_ID),
        }
    })


def api_turmas(request):
    if request.method == 'OPTIONS':
        return _cors_json({'ok': True})
    claims, err = _extract_claims(request)
    if err:
        return err

    from lumenios1.pedagogico.models import Turma

    db_turmas = [
        {'id': str(t.id), 'nome': t.nome, 'periodo': t.periodo, 'ano_letivo': t.ano_letivo}
        for t in Turma.objects.all().order_by('nome')
    ]
    if not db_turmas:
        db_turmas = [
            {'id': 'turma-9a', 'nome': '9º Ano A — Matutino', 'periodo': 'Matutino', 'ano_letivo': 2026},
            {'id': 'turma-8b', 'nome': '8º Ano B — Matutino', 'periodo': 'Matutino', 'ano_letivo': 2026},
            {'id': 'turma-1m', 'nome': '1º Ensino Médio — Vespertino', 'periodo': 'Vespertino', 'ano_letivo': 2026},
        ]

    if claims.get('role') == 'aluno':
        user_turma = str(claims.get('turma_id') or DEFAULT_TURMA_ID)
        filtered = [t for t in db_turmas if t['id'] == user_turma]
        if not filtered:
            filtered = [{'id': user_turma, 'nome': f'Turma {user_turma}', 'periodo': 'Matutino', 'ano_letivo': 2026}]
        return _cors_json({'turmas': filtered, 'school_tenant_id': claims.get('school_tenant_id')})

    return _cors_json({'turmas': db_turmas, 'school_tenant_id': claims.get('school_tenant_id')})


@csrf_exempt
def api_mural(request):
    """
    Mural de avisos estritamente isolado por school_tenant_id + turma_id (Heimdall Zero-Trust).
    Alunos só podem consultar/interagir na própria turma; professores alternam entre turmas da própria escola.
    """
    if request.method == 'OPTIONS':
        return _cors_json({'ok': True})

    claims, err = _extract_claims(request)
    if err:
        return err

    from core.models import MuralAviso

    tenant_uuid = uuid.UUID(str(claims.get('school_tenant_id', DEFAULT_TENANT_UUID)))
    user_role = claims.get('role', 'aluno')
    user_turma = str(claims.get('turma_id') or DEFAULT_TURMA_ID)

    if request.method == 'GET':
        requested_turma = (request.GET.get('turma_id') or user_turma).strip()
        if user_role == 'aluno' and requested_turma != user_turma:
            return _cors_json(
                {'error': 'Acesso negado: mural isolado por turma (Heimdall).'},
                status=403,
            )

        avisos = MuralAviso.objects.filter(
            school_tenant_id=tenant_uuid,
            turma_id=requested_turma,
        )
        return _cors_json({
            'turma_id': requested_turma,
            'school_tenant_id': str(tenant_uuid),
            'avisos': [
                {
                    'id': str(a.id),
                    'turma_id': a.turma_id,
                    'titulo': a.titulo,
                    'conteudo': a.conteudo,
                    'autor_nome': a.autor_nome,
                    'autor_role': a.autor_role,
                    'fixado': a.fixado,
                    'criado_em': a.criado_em.isoformat(),
                }
                for a in avisos
            ],
        })

    if request.method == 'POST':
        try:
            body = json.loads(request.body or '{}')
        except json.JSONDecodeError:
            return _cors_json({'error': 'Payload JSON inválido.'}, status=400)

        requested_turma = str(body.get('turma_id') or user_turma).strip()
        titulo = (body.get('titulo') or '').strip()
        conteudo = (body.get('conteudo') or '').strip()
        fixado = bool(body.get('fixado', False)) and user_role == 'professor'

        if user_role == 'aluno' and requested_turma != user_turma:
            return _cors_json(
                {'error': 'Acesso negado: não é permitido publicar no mural de outra turma (Heimdall).'},
                status=403,
            )
        if not titulo or not conteudo:
            return _cors_json({'error': 'Informe título e conteúdo do aviso.'}, status=400)

        aviso = MuralAviso.objects.create(
            school_tenant_id=tenant_uuid,
            turma_id=requested_turma,
            autor_id=int(claims['sub']) if str(claims.get('sub', '')).isdigit() else None,
            autor_nome=claims.get('name') or claims.get('email') or 'Usuário Hemera',
            autor_role=user_role,
            titulo=titulo,
            conteudo=conteudo,
            fixado=fixado,
        )

        return _cors_json(
            {
                'aviso': {
                    'id': str(aviso.id),
                    'turma_id': aviso.turma_id,
                    'titulo': aviso.titulo,
                    'conteudo': aviso.conteudo,
                    'autor_nome': aviso.autor_nome,
                    'autor_role': aviso.autor_role,
                    'fixado': aviso.fixado,
                    'criado_em': aviso.criado_em.isoformat(),
                }
            },
            status=201,
        )

    return _cors_json({'error': 'Método não permitido.'}, status=405)
