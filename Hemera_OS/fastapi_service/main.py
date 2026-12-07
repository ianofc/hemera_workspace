"""
DEPRECATED SHIM — Instância duplicada de fastapi_service.

A instância canônica e oficial montada pelo docker-compose.yml fica em:
    Hemera_OS/pentaia/fastapi_service/main.py

Este arquivo apenas delega `app` para a instância canônica para evitar
ImportError (o antigo import de `.routers.post` inexistente foi removido).
"""

import sys
import warnings
from pathlib import Path

_PENTAIA_DIR = Path(__file__).resolve().parent.parent / "pentaia"
if str(_PENTAIA_DIR) not in sys.path:
    sys.path.insert(0, str(_PENTAIA_DIR))

warnings.warn(
    "Hemera_OS/fastapi_service está depreciado; use Hemera_OS/pentaia/fastapi_service.",
    DeprecationWarning,
    stacklevel=2,
)

from fastapi_service.main import app, health_check, verify_token  # noqa: E402,F401

if __name__ == "__main__":
    import os
    import uvicorn

    port = int(os.getenv("PORT", 8001))
    uvicorn.run(app, host="0.0.0.0", port=port)
