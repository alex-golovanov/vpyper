#!/bin/sh
set -eu
cd "$(dirname "$0")/python-service"

# A checkout can have a partial .venv alongside an active pyenv environment.
interpreter=''
for candidate in "${VIRTUAL_ENV:+$VIRTUAL_ENV/bin/python}" .venv/bin/python python3; do
  if [ -n "$candidate" ] && "$candidate" -c 'import fastapi, multipart, uvicorn' >/dev/null 2>&1; then
    interpreter=$candidate
    break
  fi
done
if [ -z "$interpreter" ]; then
  echo 'Activate the Python environment containing python-service/requirements.txt.' >&2
  exit 1
fi
command -v vpype >/dev/null || { echo 'The vpype executable is missing from PATH.' >&2; exit 1; }
(cd ../frontend && VITE_API_BASE='' bun run --bun build)
exec "$interpreter" -m uvicorn main:app --host 127.0.0.1 --port "${PORT:-5005}"
