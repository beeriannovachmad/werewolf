"use client";
let ctx: any = null;
export const getMuted = () => { try { return localStorage.getItem("ww-mute") === "1"; } catch { return false; } };
export const setMuted = (m: boolean) => { try { localStorage.setItem("ww-mute", m ? "1" : "0"); } catch {} };
export function buzz(p: number | number[]) { try { if (!getMuted()) (navigator as any).vibrate?.(p); } catch {} }
function tone(f: number, at: number, dur: number, type: OscillatorType = "sine", vol = 0.08) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
  const t = ctx.currentTime + at; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.05);
}
export type Sfx = "night" | "day" | "vote" | "over" | "tick" | "lock";
export function sfx(kind: Sfx) {
  try {
    if (getMuted()) return;
    ctx = ctx || new (window.AudioContext || (window as any).webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    if (kind === "night") { tone(196, 0, 1.2, "sine"); tone(147, 0.25, 1.4, "sine"); tone(98, 0.6, 1.8, "triangle", 0.06); }
    else if (kind === "day") { tone(523, 0, 0.5); tone(659, 0.18, 0.5); tone(784, 0.36, 0.8); }
    else if (kind === "vote") { tone(330, 0, 0.25, "square", 0.04); tone(330, 0.3, 0.25, "square", 0.04); }
    else if (kind === "over") { [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.16, 0.7)); }
    else if (kind === "tick") tone(880, 0, 0.08, "square", 0.03);
    else if (kind === "lock") tone(440, 0, 0.12, "triangle", 0.05);
  } catch {}
}
