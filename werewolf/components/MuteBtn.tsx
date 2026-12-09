"use client";
import { useEffect, useState } from "react";
import { getMuted, setMuted, sfx } from "@/lib/fx";
export default function MuteBtn() {
  const [m, setM] = useState(false);
  useEffect(() => setM(getMuted()), []);
  return (<button className="muteBtn" aria-label={m ? "Nyalakan suara" : "Matikan suara"} onClick={() => { const n = !m; setMuted(n); setM(n); if (!n) sfx("lock"); }}>{m ? "🔇" : "🔊"}</button>);
}
