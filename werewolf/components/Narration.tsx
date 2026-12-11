"use client";
import { useEffect, useRef, useState } from "react";
import { tvScript } from "@/lib/tvScript";
import { NarrPrefs, loadPrefs, savePrefs, idVoices, pickVoice, speakLine, cancelSpeech, speechSupported, prosody } from "@/lib/speech";
import { duck } from "@/lib/ambience";
// Runs the narration for each new phase (not for the phase the monitor joined in) and renders subtitles.
export function Subtitles({ s, prefs, started }: { s: any; prefs: NarrPrefs; started: boolean }) {
  const [line, setLine] = useState<string | null>(null);
  const latest = useRef(s); latest.current = s; const pr = useRef(prefs); pr.current = prefs;
  const first = useRef(true); const run = useRef(0);
  const key = s ? `${s.room.phase}:${s.room.day}` : "";
  useEffect(() => {
    if (!s || !started) return;
    if (first.current) { first.current = false; return; }
    const id = ++run.current; let timer: any;
    const cur = latest.current, room = cur.room;
    const lines = tvScript({ phase: room.phase, day: room.day, events: cur.events || [], tally: cur.tally || [], hunter: room.hunter, winner: room.winner, alive: (cur.players || []).filter((p: any) => p.alive).length });
    const step = (i: number) => {
      if (id !== run.current) return;
      if (i >= lines.length) { duck(false); timer = setTimeout(() => { if (id === run.current) setLine(null); }, 3500); return; }
      const t = lines[i]; setLine(t);
      const voiceOK = pr.current.voice && speechSupported() && !!pickVoice(pr.current.voiceURI);
      if (voiceOK) { duck(true); speakLine(t, pr.current, prosody(room.phase, t, pr.current), () => { if (id === run.current) timer = setTimeout(() => step(i + 1), 650); }); }
      else timer = setTimeout(() => step(i + 1), Math.max(2400, t.length * 70));
    };
    timer = setTimeout(() => step(0), 2700); // after the phase banner
    return () => { run.current++; clearTimeout(timer); cancelSpeech(); duck(false); };
  }, [key, started]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!prefs.subs) return <div className="subs" />;
  return <div className="subs">{line && <p key={line} className="subline">{line}</p>}</div>;
}
export function useNarrPrefs() {
  const [prefs, setPrefs] = useState<NarrPrefs>(loadPrefs());
  useEffect(() => setPrefs(loadPrefs()), []);
  const update = (p: Partial<NarrPrefs>) => setPrefs((o) => { const n = { ...o, ...p }; savePrefs(n); return n; });
  return { prefs, update };
}
export function NarrSettings({ prefs, update }: { prefs: NarrPrefs; update: (p: Partial<NarrPrefs>) => void }) {
  const [open, setOpen] = useState(false); const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!speechSupported()) return; const load = () => setVoices(idVoices()); load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load); return () => window.speechSynthesis.removeEventListener?.("voiceschanged", load);
  }, []);
  const ok = speechSupported() && voices.length > 0;
  return (<><button className="sm ghost" onClick={() => setOpen(!open)} aria-label="Pengaturan narator">⚙ Narator</button>
    {open && <div className="card tvset">
      <h2>Narator</h2>
      <button className={prefs.voice ? "" : "ghost"} onClick={() => update({ voice: !prefs.voice })}>🎙 Suara narator: {prefs.voice ? "ON" : "OFF"}</button>
      <button className={prefs.subs ? "" : "ghost"} onClick={() => update({ subs: !prefs.subs })}>💬 Subtitle: {prefs.subs ? "ON" : "OFF"}</button>
      {!speechSupported() ? <div className="err">Browser ini tidak mendukung suara narator. Subtitle tetap berjalan.</div>
        : !ok ? <div className="err">Suara bahasa Indonesia tidak ditemukan di perangkat ini, jadi hanya subtitle yang tampil. Coba Chrome atau Edge terbaru.</div>
        : <><label className="mu">Suara</label><select value={prefs.voiceURI || voices[0].voiceURI} onChange={(e) => update({ voiceURI: e.target.value })}>{voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}</select>
          <label className="mu">Kecepatan: {prefs.rate.toFixed(2)}×</label><input type="range" min={0.7} max={1.3} step={0.05} value={prefs.rate} onChange={(e) => update({ rate: parseFloat(e.target.value) })} />
          <button className={prefs.style === "dramatis" ? "" : "ghost"} onClick={() => update({ style: prefs.style === "dramatis" ? "santai" : "dramatis" })}>🎭 Gaya: {prefs.style === "dramatis" ? "Dramatis (pelan & dalam)" : "Santai (biasa)"}</button>
          <label className="mu">Nada: {prefs.pitch.toFixed(2)}×</label><input type="range" min={0.6} max={1.4} step={0.05} value={prefs.pitch} onChange={(e) => update({ pitch: parseFloat(e.target.value) })} />
          <button className="ghost" onClick={() => { cancelSpeech(); duck(true); const t = "Malam tiba. Desa pun terlelap, dan di kejauhan, serigala mulai berburu."; speakLine(t, prefs, prosody("night", t, prefs), () => duck(false)); }}>▶ Tes suara</button>
          <div className="mu">Tip: suara bawaan Microsoft Edge (berlabel “Natural”) jauh lebih alami daripada kebanyakan browser lain.</div></>}
    </div>}</>);
}
