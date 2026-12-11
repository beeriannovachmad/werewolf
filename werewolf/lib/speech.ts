"use client";
// Narrator voice via the browser's built-in Web Speech API. Quality and availability of an Indonesian voice depend on the device/browser.
// To sound less robotic we (1) split text into short phrases with natural pauses, (2) vary pitch/rate slightly, (3) use a slower, lower "dramatic" delivery.
export type NarrPrefs = { voice: boolean; subs: boolean; rate: number; pitch: number; style: "dramatis" | "santai"; voiceURI: string };
export const DEFAULT_PREFS: NarrPrefs = { voice: true, subs: true, rate: 1, pitch: 1, style: "dramatis", voiceURI: "" };
export const loadPrefs = (): NarrPrefs => { try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem("ww-narr") || "{}") }; } catch { return DEFAULT_PREFS; } };
export const savePrefs = (p: NarrPrefs) => { try { localStorage.setItem("ww-narr", JSON.stringify(p)); } catch {} };
export const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
export function idVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  const v = window.speechSynthesis.getVoices().filter((x) => x.lang.toLowerCase().replace("_", "-").startsWith("id"));
  const score = (x: SpeechSynthesisVoice) => (/natural|neural|online/i.test(x.name) ? 0 : /google/i.test(x.name) ? 1 : 2);
  return v.sort((a, b) => score(a) - score(b));
}
export function pickVoice(uri: string): SpeechSynthesisVoice | null { const v = idVoices(); return v.find((x) => x.voiceURI === uri) || v[0] || null; }
let gen = 0; // bumping this cancels any speech chain that is still running
export const cancelSpeech = () => { gen++; try { if (speechSupported()) window.speechSynthesis.cancel(); } catch {} };
// Delivery per phase: [rate multiplier, pitch multiplier]
export function prosody(phase: string, line: string, p: NarrPrefs): { rate: number; pitch: number } {
  let r = 1, pt = 1;
  if (p.style === "dramatis") {
    const m: any = { night: [0.88, 0.8], day: [0.96, 0.92], vote: [0.92, 0.85], between: [0.9, 0.85], hunter: [0.85, 0.72], reveal: [0.92, 0.88], over: [0.95, 1] };
    [r, pt] = m[phase] || [0.95, 0.9];
    if (/telah tiada|digantung|tumbang|gugur/.test(line)) { r *= 0.88; pt *= 0.9; }
  }
  return { rate: Math.max(0.5, Math.min(1.6, r * p.rate)), pitch: Math.max(0.1, Math.min(2, pt * p.pitch)) };
}
// "Halo. Ini, contoh kalimat." -> [{t:"Halo.",pause:420},{t:"Ini,",pause:180},{t:"contoh kalimat.",pause:420}]
export function chunks(text: string): { t: string; pause: number }[] {
  const out: { t: string; pause: number }[] = [];
  for (const sent of text.split(/(?<=[.!?…])\s+/).filter(Boolean)) {
    const raw = sent.length > 60 ? sent.split(/(?<=,)\s+/).filter(Boolean) : [sent];
    const parts: string[] = []; let carry = "";
    raw.forEach((t) => { const cur = carry ? carry + " " + t : t; if (cur.length < 12) carry = cur; else { parts.push(cur); carry = ""; } }); // too-short bits would sound choppy
    if (carry) { if (parts.length) parts[parts.length - 1] += " " + carry; else parts.push(carry); }
    parts.forEach((t, i) => out.push({ t, pause: i === parts.length - 1 ? 420 : 180 }));
  }
  return out;
}
// Speaks one line chunk by chunk; onEnd is called exactly once (a watchdog covers browsers that never fire the end event).
export function speakLine(text: string, prefs: NarrPrefs, pro: { rate: number; pitch: number }, onEnd: () => void) {
  const my = gen, cs = chunks(text); let i = 0, done = false;
  const fin = () => { if (!done) { done = true; clearTimeout(wd); if (my === gen) onEnd(); } };
  const wd = setTimeout(fin, Math.max(6000, text.length * 170 + 3000));
  const next = () => {
    if (done || my !== gen) return; if (i >= cs.length) return fin();
    const c = cs[i++];
    try {
      const u = new SpeechSynthesisUtterance(c.t), v = pickVoice(prefs.voiceURI);
      u.lang = "id-ID"; if (v) u.voice = v;
      u.rate = Math.max(0.5, Math.min(1.6, pro.rate * (1 + (Math.random() - 0.5) * 0.08)));
      u.pitch = Math.max(0.1, Math.min(2, pro.pitch * (1 + (Math.random() - 0.5) * 0.1)));
      const go = () => { if (my === gen) setTimeout(next, c.pause); };
      u.onend = go; u.onerror = go; window.speechSynthesis.speak(u);
    } catch { fin(); }
  };
  next();
}
