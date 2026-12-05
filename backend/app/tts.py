"""Natural read-aloud in Amharic, Afaan Oromoo and Tigrinya, on our own server.

Browsers rarely ship an Amharic voice, so they read Ge'ez text with an English
accent. We use Meta's open-source MMS text-to-speech models (VITS), one per
language, which run locally on CPU: free, no API, no internet once downloaded,
and her words never leave our server.

Optional: if torch/transformers are not installed, `available()` is False and
the app falls back to the browser voice.
Models: facebook/mms-tts-amh, -orm, -tir (CC-BY-NC 4.0: fine for this
non-commercial prototype; check the licence before any commercial use).
"""
import io
import logging
import re
import threading
import wave

log = logging.getLogger("nuliang.tts")

MODELS = {"am": "facebook/mms-tts-amh", "om": "facebook/mms-tts-orm", "ti": "facebook/mms-tts-tir"}
_cache: dict[str, tuple] = {}
_lock = threading.Lock()
_uroman = None


def available() -> bool:
    try:
        import torch  # noqa: F401
        import transformers  # noqa: F401
        return True
    except ImportError:
        return False


def warm() -> None:
    """Load every voice and the romaniser at server start (in a background thread),
    so her first "Listen" is not a 40-second wait on a slow laptop."""
    import torch

    torch.set_num_threads(min(4, torch.get_num_threads()))  # more threads is slower on laptops
    for lang in MODELS:
        try:
            synthesize({"am": "ሰላም", "om": "Akkam", "ti": "ሰላም"}[lang], lang)
            log.info("Voice ready: %s", lang)
        except Exception:
            log.warning("Voice %s not available (download it with: python -m app.tts_download)", lang)


def _load(lang: str):
    from transformers import AutoTokenizer, VitsModel

    with _lock:
        if lang not in _cache:
            name = MODELS[lang]
            try:  # offline first: works at a venue with no internet once downloaded
                model = VitsModel.from_pretrained(name, local_files_only=True)
                tok = AutoTokenizer.from_pretrained(name, local_files_only=True)
            except OSError:
                log.info("Downloading voice model %s (first use only)", name)
                model = VitsModel.from_pretrained(name)
                tok = AutoTokenizer.from_pretrained(name)
            model.eval()
            model.speaking_rate = 0.92  # a little slower: clearer for her, easier to follow
            model.noise_scale = 0.55    # steadier pronunciation (default 0.667)
            _cache[lang] = (model, tok)
        return _cache[lang]


def _romanize(text: str) -> str:
    """MMS models for non-Latin scripts were trained on uroman romanisation."""
    global _uroman
    if _uroman is None:
        import uroman as ur

        _uroman = ur.Uroman()
    return _uroman.romanize_string(text)


VOICE_PITCH_HZ = 215.0   # a woman's speaking pitch: Ehit is a sister, not a man
# Women's vocal-tract resonances (formants) are about 15-20 % higher than men's. The shift
# grows with how far the pitch is raised, so a deep male model voice (Amharic, ~96 Hz)
# gets a full female vocal tract, not just a "pitched-up man".
FORMANT_MIN, FORMANT_MAX = 1.08, 1.2


def _feminize(x, rate: int):
    """Raise the voice to a woman's pitch with the WORLD vocoder (keeps timing and
    clarity, unlike speeding the audio up). Skipped if pyworld is not installed."""
    try:
        import numpy as np
        import pyworld as pw
    except ImportError:
        return x
    x = x.astype("float64")
    period = 8.0  # ms: fine enough for speech, about half the work of the 5 ms default
    f0, t = pw.dio(x, rate, frame_period=period)
    f0 = pw.stonemask(x, f0, t, rate)
    voiced = f0[f0 > 0]
    if len(voiced) == 0:
        return x
    k = min(2.4, max(1.0, VOICE_PITCH_HZ / float(np.median(voiced))))
    formant = min(FORMANT_MAX, max(FORMANT_MIN, 1.0 + (k - 1.0) * 0.17))
    sp = pw.cheaptrick(x, f0, t, rate)
    ap = pw.d4c(x, f0, t, rate)
    # stretch the spectral envelope up the frequency axis (formant shift), vectorised
    n = sp.shape[1]
    src = np.arange(n) / formant
    lo = np.floor(src).astype(int)
    hi = np.minimum(lo + 1, n - 1)
    frac = src - lo
    sp = sp[:, lo] * (1 - frac) + sp[:, hi] * frac
    ap = ap[:, lo] * (1 - frac) + ap[:, hi] * frac
    y = pw.synthesize(f0 * k, np.ascontiguousarray(sp), np.ascontiguousarray(ap), rate, period)
    peak = float(np.abs(y).max()) or 1.0
    return y / peak * 0.9  # same comfortable loudness for every language


def _clean(text: str) -> str:
    # numbers and symbols the models were not trained on are read poorly: keep words and pauses
    text = re.sub(r"https?://\S+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def synthesize(text: str, lang: str) -> bytes:
    """WAV bytes for `text` in `lang` (am, om, ti)."""
    import torch

    model, tok = _load(lang)
    chunks = [c for c in re.split(r"(?<=[።!?.፧፤])\s*", _clean(text)) if c.strip()] or [text]
    rate = model.config.sampling_rate
    pieces = []
    for chunk in chunks:
        src = _romanize(chunk) if getattr(tok, "is_uroman", False) else chunk
        inputs = tok(src, return_tensors="pt")
        if inputs["input_ids"].shape[-1] == 0:
            continue
        with torch.inference_mode():
            wav = model(**inputs).waveform[0]
        pieces.append(wav)
        pieces.append(torch.zeros(int(rate * 0.25)))  # short pause between sentences
    audio = torch.cat(pieces) if pieces else torch.zeros(1)
    import numpy as np

    out = np.clip(_feminize(audio.numpy(), rate), -1, 1)
    pcm = (out * 32767).astype(np.int16).tobytes()

    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm)
    return buf.getvalue()
