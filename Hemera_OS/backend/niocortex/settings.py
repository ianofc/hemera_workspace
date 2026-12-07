from importlib.util import find_spec
from pathlib import Path
import os

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

try:
    import dj_database_url
except ImportError:
    dj_database_url = None

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.getenv('DJANGO_SECRET_KEY', 'hemera-dev-secret-key-change-in-production')
JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY', SECRET_KEY)
JWT_EXPIRATION_SECONDS = int(os.getenv('JWT_EXPIRATION_SECONDS', '86400'))

DEBUG = os.getenv('DJANGO_DEBUG', 'True').lower() in {'1', 'true', 'yes'}

ALLOWED_HOSTS = ['*']

CSRF_TRUSTED_ORIGINS = [
    'http://127.0.0.1:8000',
    'http://localhost:8000',
    'http://127.0.0.1:5173',
    'http://localhost:5173',
]
CSRF_COOKIE_SECURE = False
SESSION_COOKIE_SECURE = False

_has_daphne = find_spec('daphne') is not None
_has_htmx = find_spec('django_htmx') is not None
_has_cors = find_spec('corsheaders') is not None
_has_channels = find_spec('channels') is not None

INSTALLED_APPS = [
    *(['django_htmx'] if _has_htmx else []),
    *(['daphne'] if _has_daphne else []),
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    *(['corsheaders'] if _has_cors else []),
    *(['channels'] if _has_channels else []),
    # Apps reais presentes em Hemera_OS/backend
    'core',
    'lumenios1.pedagogico',
    'lumenios1.plataforma',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    *(['corsheaders.middleware.CorsMiddleware'] if _has_cors else []),
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    *(['django_htmx.middleware.HtmxMiddleware'] if _has_htmx else []),
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'niocortex.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [
            BASE_DIR / 'core' / 'templates',
            BASE_DIR / 'lumenios1' / 'templates',
        ],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'core.context_processors.module_context',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

ASGI_APPLICATION = 'niocortex.asgi.application'
WSGI_APPLICATION = 'niocortex.wsgi.application'

# --- BANCO DE DADOS (Sem segredos hardcoded; fallback seguro para SQLite local) ---
database_url = os.getenv('DATABASE_URL', '').strip()
if database_url and dj_database_url is not None:
    DATABASES = {
        'default': dj_database_url.parse(database_url)
    }
else:
    data_dir = BASE_DIR / 'data'
    data_dir.mkdir(parents=True, exist_ok=True)
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': data_dir / 'db.sqlite3',
        }
    }

# --- CACHE & CHANNELS (Usa Redis apenas se REDIS_URL estiver configurada) ---
redis_url = os.getenv('REDIS_URL', '').strip()
if redis_url and find_spec('django_redis') is not None:
    CACHES = {
        'default': {
            'BACKEND': 'django_redis.cache.RedisCache',
            'LOCATION': redis_url,
            'OPTIONS': {'CLIENT_CLASS': 'django_redis.client.DefaultClient'},
        }
    }
    SESSION_ENGINE = 'django.contrib.sessions.backends.cache'
    SESSION_CACHE_ALIAS = 'default'
else:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
            'LOCATION': 'hemera-local-cache',
        }
    }

if redis_url and find_spec('channels_redis') is not None:
    CHANNEL_LAYERS = {
        'default': {
            'BACKEND': 'channels_redis.core.RedisChannelLayer',
            'CONFIG': {'hosts': [redis_url]},
        }
    }
else:
    CHANNEL_LAYERS = {
        'default': {
            'BACKEND': 'channels.layers.InMemoryChannelLayer',
        }
    }

# --- AUTH & REDIRECTS ---
AUTH_USER_MODEL = 'core.CustomUser'
LOGIN_REDIRECT_URL = 'core:dashboard'
LOGOUT_REDIRECT_URL = 'core:login'
LOGIN_URL = 'core:login'

# --- I18N / STATIC ---
LANGUAGE_CODE = 'pt-br'
TIME_ZONE = 'America/Sao_Paulo'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATICFILES_DIRS = [p for p in [BASE_DIR / 'core' / 'static'] if p.exists()]
STATIC_ROOT = BASE_DIR / 'staticfiles'

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
MERCADO_PAGO_ACCESS_TOKEN = os.getenv('MP_ACCESS_TOKEN', '')

# --- CORS (Frontend React/Vite) ---
CORS_ALLOW_ALL_ORIGINS = True
CORS_ALLOW_CREDENTIALS = True
