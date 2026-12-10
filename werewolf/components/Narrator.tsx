"use client";
import { script, NarrCtx } from "@/lib/narrator";
export default function Narrator({ ctx }: { ctx: NarrCtx }) {
  const s = script(ctx);
  if (!s.lines.length) return null;
  return (<details className="card" open><summary>🎙 Naskah Narator — {s.title}</summary>
    <div className="narr">{s.lines.map((l, i) => <p key={i} className={l.cue ? "cue" : "say"}>{l.cue ? "▸ " : ""}{l.t}</p>)}</div></details>);
}
