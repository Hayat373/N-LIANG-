// Voice-first, in four languages.
//
// Listening: the browser's Web Speech API (Chrome sends audio to Google's
// recogniser; Amharic "am-ET" is well supported). We ask for several
// alternatives and keep the most confident one, and fall back from Tigrinya to
// the Amharic recogniser (same script) when the browser lacks Tigrinya.
//
// Speaking: Amharic, Afaan Oromoo and Tigrinya are read by natural local voices
// on our own server (/api/tts, Meta MMS models) because browsers rarely have
// them and would read Ge'ez with an English accent. English uses the browser.

import type { Lang } from "./i18n";

/* eslint-disable @typescript-eslint/no-explicit-any */
const RECOGNISER: Record<Lang, string> = { am: "am-ET", en: "en-US", om: "om-ET", ti: "ti-ET" };

export function speechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

/** Pick the alternative the recogniser is most confident about. */
function best(result: any): string {
  let top = result[0];
  for (let i = 1; i < result.length; i++) if ((result[i].confidence ?? 0) > (top.confidence ?? 0)) top = result[i];
  return top.transcript;
}

/**
 * Start listening. `onText` gets the full transcript so far (final + live words).
 * `onEnd` gets an error code: "unsupported" (language not available), "denied"
 * (microphone blocked), or nothing when she simply stopped.
 */
export function startListening(
  lang: Lang,
  onText: (text: string, final: boolean) => void,
  onEnd: (error?: "unsupported" | "denied") => void,
): () => void {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  let rec: any = null;
  let stopped = false;

  const run = (code: string) => {
    rec = new SR();
    rec.lang = code;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 5;
    rec.onresult = (e: any) => {
      let finalText = "";
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += best(r) + " ";
        else interim += r[0].transcript;
      }
      onText((finalText + interim).replace(/\s+/g, " ").trim(), interim === "");
    };
    rec.onerror = (e: any) => {
      if (e.error === "language-not-supported" && code !== "am-ET" && lang === "ti") {
        run("am-ET"); // Tigrinya shares the Ge'ez script: the Amharic recogniser is the closest
        return;
      }
      stopped = true;
      onEnd(e.error === "language-not-supported" ? "unsupported" : e.error === "not-allowed" ? "denied" : undefined);
    };
    rec.onend = () => { if (!stopped) { stopped = true; onEnd(); } };
    rec.start();
  };

  run(RECOGNISER[lang]);
  return () => rec?.stop();
}

// ---------------------------------------------------------------- speaking

let audio: HTMLAudioElement | null = null;
let audioUrl = "";
let generation = 0; // a newer request (or stop) cancels an older one still loading
let localVoice: Promise<boolean> | null = null;

function localVoiceAvailable(): Promise<boolean> {
  localVoice ??= fetch("/api/tts", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { available: false }))
    .then((j) => Boolean(j.available))
    .catch(() => false);
  return localVoice;
}

/** Guess the language of a text by its script (for text whose language we were not told). */
export function guessLang(text: string, fallback: Lang): Lang {
  if (/[ሀ-፿]/.test(text)) return fallback === "ti" ? "ti" : "am";
  return fallback === "om" ? "om" : "en";
}

async function fetchVoice(text: string, lang: Lang): Promise<Blob | null> {
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, lang }),
    });
    return res.ok ? await res.blob() : null;
  } catch {
    return null;
  }
}

function play(blob: Blob, mine: number): Promise<void> {
  return new Promise((resolve) => {
    if (mine !== generation) return resolve();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = URL.createObjectURL(blob);
    audio = new Audio(audioUrl);
    audio.onended = () => resolve();
    audio.onpause = () => resolve(); // stopped by a new request or Quick Exit
    audio.onerror = () => resolve();
    audio.play().catch(() => resolve());
  });
}

/** Split into sentences, merging very short ones so each request is worth it. */
function sentences(text: string): string[] {
  const parts = text.split(/(?<=[።!?.፧፤])\s*/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    if (out.length && out[out.length - 1].length < 25) out[out.length - 1] += " " + p;
    else out.push(p);
  }
  return out.length ? out : [text];
}

/**
 * Read text aloud. Resolves true as soon as she hears the first sentence (the rest
 * keeps playing, each sentence prepared while the previous one plays), or false if
 * no good voice exists for this language: better silence than an English voice
 * mangling Amharic.
 */
// Ehit is a sister: prefer a woman's voice. Names of common female system voices
// (Chrome, Edge, Windows, macOS, Android, Linux espeak variants).
const FEMALE = /female|woman|zira|aria|jenny|samantha|victoria|karen|moira|tessa|fiona|serena|susan|hazel|libby|sonia|natasha|google us english|google uk english female|\+f\d/i;
const MALE = /\bmale\b|\bman\b|david|mark|guy|daniel|alex|fred|george|ryan|thomas|google uk english male/i;

function femaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return voices.find((v) => FEMALE.test(v.name)) ?? voices.find((v) => !MALE.test(v.name)) ?? voices[0];
}

export async function speak(text: string, lang: Lang): Promise<boolean> {
  stopSpeaking();
  const mine = ++generation;
  if (lang !== "en" && (await localVoiceAvailable())) {
    const parts = sentences(text);
    let next = fetchVoice(parts[0], lang);
    const first = await next;
    if (first && mine === generation) {
      void (async () => {
        let blob: Blob | null = first;
        for (let i = 0; i < parts.length && blob && mine === generation; i++) {
          next = i + 1 < parts.length ? fetchVoice(parts[i + 1], lang) : Promise.resolve(null);
          await play(blob, mine);
          blob = await next;
        }
      })();
      return true;
    }
    if (mine !== generation) return false;
  }
  if (mine !== generation || typeof window === "undefined" || !window.speechSynthesis) return false;
  const voice = femaleVoice(window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang)));
  if (!voice && lang !== "en") return false;
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang === "en" ? "en-US" : RECOGNISER[lang];
  if (voice) utter.voice = voice;
  utter.rate = 0.95;
  if (!voice || !FEMALE.test(voice.name)) utter.pitch = 1.15; // no voice known to be female: lift it a little
  window.speechSynthesis.speak(utter);
  return true;
}

export function stopSpeaking() {
  generation++;
  if (audio) { audio.pause(); audio = null; }
  if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl = ""; }
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}
