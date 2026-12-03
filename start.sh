#!/usr/bin/env bash
# Start NÜLIANG locally: FastAPI on :8000, Next.js on :3000.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
unset PYTHONPATH  # keep system/ROS packages out of the venv

if [ ! -d "$ROOT/backend/.venv" ]; then
  python3 -m venv "$ROOT/backend/.venv"
  "$ROOT/backend/.venv/bin/pip" install -r "$ROOT/backend/requirements.txt"
fi
[ -d "$ROOT/frontend/node_modules" ] || (cd "$ROOT/frontend" && npm install)

(cd "$ROOT/backend" && .venv/bin/uvicorn app.main:app --port 8000 --reload) &
API_PID=$!
trap 'kill $API_PID 2>/dev/null' EXIT

cd "$ROOT/frontend" && npm run dev
