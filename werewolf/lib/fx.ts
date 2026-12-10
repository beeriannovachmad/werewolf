"use client";
let ctx: any = null;
export const getMuted = () => { try { return localStorage.getItem("ww-mute") === "1"; } catch { return false; } };
export const setMuted = (m: boolean) => { try { localStorage.setItem("ww-mute", m ? "1" : "0"); } catch {} };
export function buzz(p: number | number[]) { try { if (!getMuted()) (navigator as any).vibrate?.(p); } catch {} }
export function getCtx(): any { try { if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)(); return ctx; } catch { return null; } }
export const emit = (name: string, detail?: any) => { try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch {} };
let nbuf: any = null;
export function noise(c: any) { // brown-ish noise, 2s loopable
  if (nbuf && nbuf.sampleRate === c.sampleRate) return nbuf;
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); let l = 0;
  for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; }
  nbuf = b; return b;
}
function tone(f: number, at: number, dur: number, type: OscillatorType = "sine", vol = 0.08) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
  const t = ctx.currentTime + at; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.05);
}
function glide(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, at = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
}
function burstNoise(dur: number, f0: number, f1: number, vol: number, at = 0) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  s.buffer = noise(ctx); f.type = "lowpass"; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(t); s.stop(t + dur + 0.05);
}
function howl() {
  const t = ctx.currentTime, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
  o.type = "sawtooth"; f.type = "bandpass"; f.frequency.value = 650; f.Q.value = 3;
  o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(480, t + 0.9); o.frequency.setValueAtTime(480, t + 1.1); o.frequency.exponentialRampToValueAtTime(300, t + 2.6);
  l.frequency.value = 5.5; lg.gain.value = 9; l.connect(lg); lg.connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.24, t + 0.5); g.gain.setValueAtTime(0.24, t + 1.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
  o.connect(f); f.connect(g); g.connect(ctx.destination); o.start(t); l.start(t); o.stop(t + 2.9); l.stop(t + 2.9);
}
export type Sfx = "night" | "day" | "vote" | "over" | "tick" | "lock" | "howl" | "thunder" | "death" | "reveal" | "stamp" | "heal" | "win" | "lose";
export function sfx(kind: Sfx | "") {
  try {
    if (getMuted() || !kind) return;
    if (!getCtx()) return;
    if (ctx.state === "suspended") ctx.resume();
    switch (kind) {
      case "night": tone(196, 0, 1.2); tone(147, 0.25, 1.4); tone(98, 0.6, 1.8, "triangle", 0.06); break;
      case "day": tone(523, 0, 0.5); tone(659, 0.18, 0.5); tone(784, 0.36, 0.8); break;
      case "vote": tone(330, 0, 0.25, "square", 0.04); tone(330, 0.3, 0.25, "square", 0.04); break;
      case "over": [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.16, 0.7)); break;
      case "tick": tone(880, 0, 0.08, "square", 0.03); break;
      case "lock": tone(440, 0, 0.12, "triangle", 0.05); break;
      case "howl": howl(); break;
      case "thunder": burstNoise(2.4, 520, 55, 0.5); break;
      case "death": glide(170, 42, 0.8, "sawtooth", 0.08); burstNoise(0.35, 300, 60, 0.35); break;
      case "reveal": [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.07, 0.5, "triangle", 0.05)); tone(1568, 0.3, 0.6, "sine", 0.025); break;
      case "stamp": burstNoise(0.2, 260, 60, 0.4); tone(90, 0, 0.18, "sine", 0.09); break;
      case "heal": tone(880, 0, 0.5, "sine", 0.05); tone(1318, 0.12, 0.7, "sine", 0.04); break;
      case "win": [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.9, "triangle", 0.06)); break;
      case "lose": [330, 277, 220].forEach((f, i) => tone(f, i * 0.3, 1, "sawtooth", 0.07)); break;
    }
  } catch {}
}
