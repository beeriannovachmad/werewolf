"use client";
import { useEffect, useState } from "react";
import { getMuted, setMuted, sfx } from "@/lib/fx";
import { getMusicOn, setMusicOn } from "@/lib/ambience";
export default function MuteBtn() {
  const [m, setM] = useState(false); const [mu, setMu] = useState(true);
  useEffect(() => { setM(getMuted()); setMu(getMusicOn()); }, []);
  return (<div className="ctl">
    <button className="muteBtn" aria-label={mu ? "Matikan musik latar" : "Nyalakan musik latar"} onClick={() => { const n = !mu; setMusicOn(n); setMu(n); }}>{mu ? "🎵" : "🔕"}</button>
    <button className="muteBtn" aria-label={m ? "Nyalakan efek suara" : "Matikan efek suara"} onClick={() => { const n = !m; setMuted(n); setM(n); if (!n) sfx("lock"); }}>{m ? "🔇" : "🔊"}</button></div>);
}
