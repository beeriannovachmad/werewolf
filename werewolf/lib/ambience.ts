"use client";
// Procedural background sound (no audio files): wind, pads, crickets, birds, howls, heartbeat. Starts after the first user gesture.
import { getCtx, noise } from "./fx";
type Stop = () => void;
let masterG: any = null, comp: any = null, started = false, cur: string | null = null, want = "dusk", sceneGain: any = null, timers: any[] = [], stops: Stop[] = [];
export const getMusicOn = () => { try { return localStorage.getItem("ww-music") !== "0"; } catch { return true; } };
export function setMusicOn(on: boolean) { try { localStorage.setItem("ww-music", on ? "1" : "0"); } catch {} if (on) arm(); else stopAll(); }
export function setScene(s: string) { want = s; if (started && getMusicOn()) apply(); }
export function arm() { const c = getCtx(); if (!c) return; try { c.resume(); } catch {} if (!started) { started = true; if (getMusicOn()) apply(); } else if (getMusicOn()) apply(); }
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { const c = getCtx(); if (!c || !started) return; try { document.hidden ? c.suspend() : c.resume(); } catch {} });
const bus = (c: any) => { if (!comp) { comp = c.createDynamicsCompressor(); const m = c.createGain(); m.gain.value = 0.9; masterG = m; comp.connect(m); m.connect(c.destination); } return comp; };
const stopNodes = (ns: any[]) => ns.forEach((n) => { try { n.stop(); } catch {} });
function wind(c: any, out: any, freq: number, q: number, gain: number, speed: number) {
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(), l2 = c.createOscillator(), lg2 = c.createGain();
  src.buffer = noise(c); src.loop = true; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
  l.frequency.value = speed; lg.gain.value = freq * 0.45; l.connect(lg); lg.connect(f.frequency);
  l2.frequency.value = speed * 0.6; lg2.gain.value = gain * 0.6; l2.connect(lg2); lg2.connect(g.gain);
  src.connect(f); f.connect(g); g.connect(out); [src, l, l2].forEach((n) => n.start()); stops.push(() => stopNodes([src, l, l2]));
}
function pad(c: any, out: any, freqs: number[], type: OscillatorType, cutoff: number, vol: number, trem: number) {
  const lp = c.createBiquadFilter(), g = c.createGain(), nodes: any[] = [];
  lp.type = "lowpass"; lp.frequency.value = cutoff; g.gain.value = vol; lp.connect(g); g.connect(out);
  freqs.forEach((fq) => [-6, 6].forEach((d) => { const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = fq; o.detune.value = d; og.gain.value = 1 / (freqs.length * 2); o.connect(og); og.connect(lp); o.start(); nodes.push(o); }));
  const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = trem; lg.gain.value = vol * 0.4; l.connect(lg); lg.connect(g.gain); l.start(); nodes.push(l);
  const s = c.createOscillator(), sg = c.createGain(); s.frequency.value = 0.07; sg.gain.value = cutoff * 0.35; s.connect(sg); sg.connect(lp.frequency); s.start(); nodes.push(s);
  stops.push(() => stopNodes(nodes));
}
function crickets(c: any, out: any, vol: number) {
  const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(), gate = c.createGain(), l2 = c.createOscillator(), l2g = c.createGain();
  o.frequency.value = 4300; g.gain.value = vol; l.type = "square"; l.frequency.value = 13; lg.gain.value = vol; l.connect(lg); lg.connect(g.gain);
  gate.gain.value = 0.5; l2.frequency.value = 0.35; l2g.gain.value = 0.5; l2.connect(l2g); l2g.connect(gate.gain);
  o.connect(g); g.connect(gate); gate.connect(out); [o, l, l2].forEach((n) => n.start()); stops.push(() => stopNodes([o, l, l2]));
}
function chirp(c: any, out: any, vol: number, delay: number) {
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(), b = 1500 + Math.random() * 1100;
  o.frequency.setValueAtTime(b, t); o.frequency.exponentialRampToValueAtTime(b * 1.5, t + 0.07); o.frequency.exponentialRampToValueAtTime(b * 1.1, t + 0.13);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.2);
}
const every = (fn: () => void, min: number, span: number, first = 0) => { const run = () => { fn(); timers.push(setTimeout(run, min + Math.random() * span)); }; timers.push(setTimeout(run, first || min + Math.random() * span)); };
function birds(c: any, out: any, vol: number) { every(() => { const n = 1 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) chirp(c, out, vol, i * 0.16); }, 3500, 7000, 1200); }
function distantHowl(c: any, out: any) {
  every(() => {
    const t = c.currentTime, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    o.type = "sawtooth"; f.type = "bandpass"; f.frequency.value = 600; f.Q.value = 3;
    o.frequency.setValueAtTime(250, t); o.frequency.exponentialRampToValueAtTime(450, t + 1); o.frequency.setValueAtTime(450, t + 1.3); o.frequency.exponentialRampToValueAtTime(280, t + 3.2);
    l.frequency.value = 5; lg.gain.value = 8; l.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.8); g.gain.setValueAtTime(0.09, t + 2); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    o.connect(f); f.connect(g); g.connect(out); o.start(t); l.start(t); o.stop(t + 3.5); l.stop(t + 3.5);
  }, 28000, 35000, 9000);
}
function thump(c: any, out: any, delay: number, vol: number) {
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(36, t + 0.18);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25);
}
function heart(c: any, out: any, bpm: number) { const ms = 60000 / bpm; const beat = () => { thump(c, out, 0, 0.5); thump(c, out, 0.22, 0.35); timers.push(setTimeout(beat, ms)); }; beat(); }
function bell(c: any, out: any) {
  every(() => { const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.value = Math.random() > 0.5 ? 784 : 587;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.025, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 3.6); }, 12000, 12000, 4000);
}
function hush(c: any, out: any, vol: number) { // soft low air, replaces the crickets
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noise(c); src.loop = true; f.type = "lowpass"; f.frequency.value = 700; g.gain.value = vol; src.connect(f); f.connect(g); g.connect(out); src.start(); stops.push(() => stopNodes([src]));
}
function build(c: any, o: any, s: string) {
  if (s === "night") { wind(c, o, 380, 0.6, 0.1, 0.12); pad(c, o, [110, 164.8, 220, 261.6], "triangle", 500, 0.1, 0.09); hush(c, o, 0.05); distantHowl(c, o); }
  else if (s === "day") { wind(c, o, 900, 0.5, 0.035, 0.1); pad(c, o, [130.8, 196, 329.6, 493.9], "sine", 1300, 0.07, 0.07); birds(c, o, 0.022); }
  else if (s === "tension") { wind(c, o, 300, 0.7, 0.06, 0.2); pad(c, o, [110, 116.5, 164.8, 233], "sawtooth", 320, 0.07, 0.5); heart(c, o, 72); }
  else { wind(c, o, 500, 0.6, 0.06, 0.1); pad(c, o, [146.8, 174.6, 220, 293.7], "triangle", 450, 0.09, 0.08); bell(c, o); }
}
function fadeOut(c: any) {
  const old = sceneGain, os = stops, ot = timers; stops = []; timers = []; sceneGain = null; ot.forEach(clearTimeout);
  if (old) { old.gain.cancelScheduledValues(c.currentTime); old.gain.setValueAtTime(old.gain.value, c.currentTime); old.gain.linearRampToValueAtTime(0, c.currentTime + 1.4); setTimeout(() => { os.forEach((s) => s()); try { old.disconnect(); } catch {} }, 1600); }
}
function stopAll() { const c = getCtx(); if (c) fadeOut(c); cur = null; }
function apply() {
  const c = getCtx(); if (!c || !started || !getMusicOn() || cur === want) return;
  fadeOut(c);
  const sg = c.createGain(); sg.gain.value = 0; sg.connect(bus(c)); sg.gain.linearRampToValueAtTime(1, c.currentTime + 2.2);
  sceneGain = sg; cur = want; build(c, sg, want);
}

// Lower the music while the narrator speaks.
export function duck(on: boolean) {
  const c = getCtx(); if (!c || !masterG) return;
  try { masterG.gain.cancelScheduledValues(c.currentTime); masterG.gain.setValueAtTime(masterG.gain.value, c.currentTime); masterG.gain.linearRampToValueAtTime(on ? 0.3 : 0.9, c.currentTime + 0.4); } catch {}
}
