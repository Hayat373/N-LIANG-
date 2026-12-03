"""Download the three voices once, so read-aloud works with no internet at the venue.

Run from backend/:  .venv/bin/python -m app.tts_download
"""
from .tts import MODELS, synthesize

if __name__ == "__main__":
    for lang, name in MODELS.items():
        print(f"Preparing {name} ...", flush=True)
        synthesize({"am": "ሰላም", "om": "Akkam", "ti": "ሰላም"}[lang], lang)
        print(f"  ready: {lang}", flush=True)
    print("All voices ready.")
