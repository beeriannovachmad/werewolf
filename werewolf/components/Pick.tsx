"use client";
export default function Pick({ title, options, onPick, disabled }: { title: string; options: any[]; onPick: (id: string) => void; disabled?: boolean }) {
  return (<div className="card"><h2>{title}</h2>{options.map((p) => (<button key={p.id} className="ghost" disabled={disabled} onClick={() => onPick(p.id)}>{p.nickname}</button>))}
    {disabled && <div className="mu">Pilihanmu sudah terkunci ✔ Tunggu Game Master.</div>}</div>);
}
