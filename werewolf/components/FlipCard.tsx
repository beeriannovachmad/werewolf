"use client";
export default function FlipCard({ open, onToggle, color, front, back }: { open: boolean; onToggle: () => void; color: string; front: React.ReactNode; back: React.ReactNode }) {
  return (<div className="flipWrap" onClick={onToggle} role="button" aria-pressed={open}>
    <div className={"flip " + (open ? "open" : "")} style={{ ["--rc" as any]: color }}>
      <div className="face front">{front}</div><div className="face back">{back}</div></div></div>);
}
