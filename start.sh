#!/usr/bin/env bash
# Start NÜLIANG locally: FastAPI on :8000, Next.js on :3000.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
unset PYTHONPATH  # keep system/ROS packages out of the venv

[ -d "$ROOT/backend/.venv" ] || python3 -m venv "$ROOT/backend/.venv"
# Reinstall if a previous install was interrupted (e.g. slow network timeout).
if [ ! -x "$ROOT/backend/.venv/bin/uvicorn" ]; then
  "$ROOT/backend/.venv/bin/pip" install --default-timeout=300 --retries 10 \
    -r "$ROOT/backend/requirements.txt"
fi
[ -d "$ROOT/frontend/node_modules" ] || (cd "$ROOT/frontend" && npm install --fetch-timeout=600000 --fetch-retries=5)

(cd "$ROOT/backend" && .venv/bin/uvicorn app.main:app --port 8000 --reload) &
API_PID=$!
trap 'kill $API_PID 2>/dev/null' EXIT

# Wait for the API so the first click in the app never hits a backend that is still starting.
for _ in $(seq 1 30); do
  curl -s -o /dev/null http://127.0.0.1:8000/health && break
  sleep 1
done

cd "$ROOT/frontend" && npm run dev
