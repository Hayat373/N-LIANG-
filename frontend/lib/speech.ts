// Voice-first: Amharic speech-to-text and text-to-speech using the browser's
// Web Speech API (works in Chrome/Android). Server-side Meta MMS is the roadmap
// option for browsers without Amharic support.

/* eslint-disable @typescript-eslint/no-explicit-any */
export function speechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export function startListening(
  lang: "am" | "en",
  onText: (text: string, final: boolean) => void,
  onEnd: () => void,
): () => void {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const rec = new SR();
  rec.lang = lang === "am" ? "am-ET" : "en-US";
  rec.interimResults = true;
  rec.continuous = true;
  rec.onresult = (e: any) => {
    let text = "";
    let final = true;
    for (let i = 0; i < e.results.length; i++) {
      text += e.results[i][0].transcript;
      if (!e.results[i].isFinal) final = false;
    }
    onText(text, final);
  };
  rec.onend = onEnd;
  rec.onerror = onEnd;
  rec.start();
  return () => rec.stop();
}

export function speak(text: string, lang: "am" | "en"): boolean {
  if (typeof window === "undefined" || !window.speechSynthesis) return false;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang === "am" ? "am-ET" : "en-US";
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
  if (voice) utter.voice = voice;
  utter.rate = 0.95;
  window.speechSynthesis.speak(utter);
  return true;
}

export function stopSpeaking() {
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}
