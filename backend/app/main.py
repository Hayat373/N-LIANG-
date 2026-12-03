import logging
import threading

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import rag
from . import tts as tts_engine
from .config import APP_NAME, CLAUDE_MODEL, CORS_ORIGINS
from .db import Base, engine, ensure_columns
from .llm import ai_enabled
from .routers import cases, chat, economic, evidence, safety, services, tts, ussd, worker

logging.basicConfig(level=logging.INFO)
Base.metadata.create_all(engine)
ensure_columns()

app = FastAPI(title=f"{APP_NAME} API", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def no_store(request, call_next):
    # no-trace: never let browsers or proxies cache survivor data
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


if tts_engine.available():
    # warm the local voices in the background; the API is usable immediately
    threading.Thread(target=tts_engine.warm, daemon=True).start()

if not ai_enabled():
    logging.getLogger("nuliang").warning(
        "\n\n  *** Ehit is in OFFLINE mode: replies are fixed templates, not Claude. ***\n"
        "  To get real AI answers and photo reading, put your key in backend/.env:\n"
        "      ANTHROPIC_API_KEY=sk-ant-...\n"
        "  (and make sure AI_MODE is not 'offline'), then restart the backend.\n"
    )

safety.start_watcher()  # sends check-in alerts when a timer runs out

for r in (chat.router, cases.router, evidence.router, services.router, economic.router, ussd.router, tts.router, safety.router, worker.router):
    app.include_router(r)


@app.get("/health")
def health():
    return {"app": APP_NAME, "ai": "claude" if ai_enabled() else "offline", "model": CLAUDE_MODEL, "library_docs": len(rag.DOCS)}
