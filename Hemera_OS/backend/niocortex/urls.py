import logging

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from niocortex import api as hemera_api

logger = logging.getLogger(__name__)


def _optional_include(prefix: str, module_path: str):
    """Inclui rotas SSR legadas sem derrubar a API headless caso um módulo antigo esteja ausente."""
    try:
        return [path(prefix, include(module_path))]
    except ImportError as exc:
        logger.warning("Rota legada '%s' (%s) ignorada por dependência ausente: %s", prefix, module_path, exc)
        return []


urlpatterns = [
    path('admin/', admin.site.urls),

    # API Headless oficial do Hemera OS (JWT HS256 + Turmas + Mural Isolado por Turma)
    path('api/status/', hemera_api.api_status, name='api_status'),
    path('api/status/login/', hemera_api.api_login, name='api_status_login'),
    path('api/auth/login/', hemera_api.api_login, name='api_auth_login'),
    path('api/auth/register/', hemera_api.api_register, name='api_auth_register'),
    path('api/auth/me/', hemera_api.api_me, name='api_auth_me'),
    path('api/turmas/', hemera_api.api_turmas, name='api_turmas'),
    path('api/mural/', hemera_api.api_mural, name='api_mural'),

    # Rotas SSR legadas (opcionais)
    *_optional_include('core/', 'core.urls'),
    *_optional_include('pedagogico/', 'lumenios1.pedagogico.urls'),
    *_optional_include('plataforma/', 'lumenios1.plataforma.urls'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
