#!/usr/bin/env bash
# Sirve Trazo3D en local.
# Uso: ./start.sh [puerto]
# Sin argumentos usa el 8000; si está ocupado, prueba los siguientes.
set -euo pipefail

REQUESTED_PORT="${1:-8000}"
MAX_TRIES=20
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v python3 >/dev/null 2>&1; then
  echo "Se necesita Python 3 para iniciar el servidor local." >&2
  exit 1
fi

port_is_free() {
  python3 - "$1" <<'PY'
import socket, sys
s = socket.socket()
try:
    s.bind(("0.0.0.0", int(sys.argv[1])))
except OSError:
    sys.exit(1)
finally:
    s.close()
PY
}

PORT="$REQUESTED_PORT"
if [[ -z "${1:-}" ]]; then
  for ((i = 0; i < MAX_TRIES; i++)); do
    if port_is_free "$PORT"; then break; fi
    PORT=$((PORT + 1))
  done
fi

if ! port_is_free "$PORT"; then
  echo "El puerto $PORT está ocupado. Prueba con otro: ./start.sh 9000" >&2
  exit 1
fi

if [[ "$PORT" != "$REQUESTED_PORT" ]]; then
  echo "El puerto $REQUESTED_PORT estaba ocupado; usando el $PORT."
fi

echo "Trazo3D disponible en http://localhost:${PORT}"
echo "Pulsa Ctrl+C para detener el servidor."
cd "$DIR"
exec python3 -m http.server "$PORT"
