"use client";
import { useEffect, useRef, useState } from "react";
import { sfx, buzz, emit } from "@/lib/fx";
const DEATH = /tereliminasi|tewas|gugur|Racun bekerja/;
const SAVED = /diselamatkan/;
const WIN: any = { villagers: ["#f5e2a8", "#c9a24b", "#ffffff", "#8fd694"], werewolves: ["#c0392b", "#7a1212", "#1a1a1a", "#ff6b5e"], jester: ["#ff4d6d", "#ffd23f", "#3bceac", "#6c5ce7", "#0ead69"] };
// Reacts to new game events: death flash + shake, heal chime, game-over confetti. Does not replay history on first load.
export default function Effects({ events, phase, winner }: { events: any[]; phase?: string; winner?: string | null }) {
  const seen = useRef<number | null>(null); const prev = useRef<string | null>(null); const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    const last = events.length ? events[events.length - 1].id : 0;
    if (seen.current === null) { seen.current = last; return; }
    const fresh = events.filter((e) => e.id > (seen.current as number)); seen.current = last;
    for (const e of fresh) {
      if (DEATH.test(e.text) && !/^Voting/.test(e.text)) {
        sfx("death"); buzz([300, 80, 200]); setFlash(e.text); setTimeout(() => setFlash(null), 2600);
        document.body.classList.add("shake"); setTimeout(() => document.body.classList.remove("shake"), 650); break;
      }
      if (SAVED.test(e.text)) { sfx("heal"); buzz(60); }
    }
  }, [events]);
  useEffect(() => {
    if (phase === "over" && prev.current && prev.current !== "over") {
      emit("ww-confetti", { colors: WIN[winner || ""] || WIN.villagers });
      if (winner === "werewolves") { sfx("howl"); setTimeout(() => sfx("lose"), 900); } else sfx("win");
    }
    prev.current = phase || null;
  }, [phase, winner]);
  return flash ? <div className="deathFlash"><div className="skull">💀</div><p>{flash}</p></div> : null;
}
