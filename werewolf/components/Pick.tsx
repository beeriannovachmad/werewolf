"use client";
import { sfx, buzz } from "@/lib/fx";
export default function Pick({ title, options, onPick, disabled }: { title: string; options: any[]; onPick: (id: string) => void; disabled?: boolean }) {
  return (<div className="card"><h2>{title}</h2>
    <div className="pgrid">{options.map((p) => (<button key={p.id} className="ghost" disabled={disabled} onClick={() => { sfx("stamp"); buzz(30); onPick(p.id); }}>{p.nickname}</button>))}</div>
    {disabled && <div className="hint" style={{ marginTop: 8 }}>Pilihanmu sudah terkunci ✔ Tunggu Game Master.</div>}</div>);
}
