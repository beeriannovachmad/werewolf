"use client";
// Narrator voice via the browser's built-in Web Speech API. Availability and quality of an Indonesian voice depend on the device/browser.
export type NarrPrefs = { voice: boolean; subs: boolean; rate: number; voiceURI: string };
export const DEFAULT_PREFS: NarrPrefs = { voice: true, subs: true, rate: 1, voiceURI: "" };
export const loadPrefs = (): NarrPrefs => { try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem("ww-narr") || "{}") }; } catch { return DEFAULT_PREFS; } };
export const savePrefs = (p: NarrPrefs) => { try { localStorage.setItem("ww-narr", JSON.stringify(p)); } catch {} };
export const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
export function idVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  const v = window.speechSynthesis.getVoices().filter((x) => x.lang.toLowerCase().replace("_", "-").startsWith("id"));
  const score = (x: SpeechSynthesisVoice) => (/natural|online|google/i.test(x.name) ? 0 : 1);
  return v.sort((a, b) => score(a) - score(b));
}
export function pickVoice(uri: string): SpeechSynthesisVoice | null { const v = idVoices(); return v.find((x) => x.voiceURI === uri) || v[0] || null; }
export const cancelSpeech = () => { try { if (speechSupported()) window.speechSynthesis.cancel(); } catch {} };
// Speaks one short line; onEnd is called exactly once (a watchdog covers browsers that never fire the end event).
export function speakLine(text: string, prefs: NarrPrefs, onEnd: () => void) {
  let done = false; const fin = () => { if (!done) { done = true; clearTimeout(wd); onEnd(); } };
  const wd = setTimeout(fin, Math.max(4000, text.length * 130 + 2500));
  try {
    const u = new SpeechSynthesisUtterance(text), v = pickVoice(prefs.voiceURI);
    u.lang = "id-ID"; if (v) u.voice = v; u.rate = prefs.rate; u.pitch = 0.9; u.onend = fin; u.onerror = fin;
    window.speechSynthesis.speak(u);
  } catch { fin(); }
}
