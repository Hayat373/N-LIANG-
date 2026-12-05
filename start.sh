#!/usr/bin/env bash
# Start NÜLIANG locally: FastAPI on :8000, Next.js on :3000.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
unset PYTHONPATH  # keep system/ROS packages out of the venv

[ -d "$ROOT/backend/.venv" ] || python3 -m venv "$ROOT/backend/.venv"
# (Re)install when the venv is new, a previous install was interrupted,
# or requirements.txt changed since the last successful install (e.g. after a git pull).
STAMP="$ROOT/backend/.venv/.requirements.installed"
if [ ! -x "$ROOT/backend/.venv/bin/uvicorn" ] || ! cmp -s "$ROOT/backend/requirements.txt" "$STAMP"; then
  "$ROOT/backend/.venv/bin/pip" install --default-timeout=300 --retries 10 \
    -r "$ROOT/backend/requirements.txt"
  cp "$ROOT/backend/requirements.txt" "$STAMP"
fi
# Same for the frontend: install when node_modules is missing or package-lock.json changed.
NSTAMP="$ROOT/frontend/node_modules/.package-lock.installed"
if [ ! -d "$ROOT/frontend/node_modules" ] || ! cmp -s "$ROOT/frontend/package-lock.json" "$NSTAMP"; then
  (cd "$ROOT/frontend" && npm install --fetch-timeout=600000 --fetch-retries=5)
  cp "$ROOT/frontend/package-lock.json" "$NSTAMP"
fi

(cd "$ROOT/backend" && .venv/bin/uvicorn app.main:app --port 8000 --reload --reload-dir app) &
API_PID=$!
trap 'kill $API_PID 2>/dev/null' EXIT

# Wait for the API so the first click in the app never hits a backend that is still starting.
API_UP=0
for _ in $(seq 1 60); do
  if curl -s -o /dev/null http://127.0.0.1:8000/health; then API_UP=1; break; fi
  # stop early if the backend crashed (e.g. a missing package), instead of opening a broken app
  kill -0 $API_PID 2>/dev/null || break
  sleep 1
done
if [ "$API_UP" != 1 ]; then
  echo
  echo "!! The backend (FastAPI on :8000) did not start. See the error above."
  echo "!! If it says 'No module named ...', run:  backend/.venv/bin/pip install -r backend/requirements.txt"
  exit 1
fi

cd "$ROOT/frontend" && npm run dev
