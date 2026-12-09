"use client";
import { useEffect, useRef, useState } from "react";
import { sfx, buzz } from "@/lib/fx";
export default function Timer({ endsAt, sound = true }: { endsAt?: string | null; sound?: boolean }) {
  const [left, setLeft] = useState(0); const total = useRef(0); const lastSec = useRef(-1);
  useEffect(() => {
    if (!endsAt) { total.current = 0; return setLeft(0) as any; }
    const end = new Date(endsAt).getTime();
    const tick = () => {
      const l = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      if (!total.current || l > total.current) total.current = l;
      setLeft(l);
      if (sound && l <= 10 && l > 0 && l !== lastSec.current) sfx("tick");
      if (sound && l === 0 && lastSec.current !== 0) { buzz([200, 100, 200]); sfx("lock"); }
      lastSec.current = l;
    };
    tick(); const iv = setInterval(tick, 250); return () => clearInterval(iv);
  }, [endsAt, sound]);
  if (!endsAt) return null;
  const m = Math.floor(left / 60), s = String(left % 60).padStart(2, "0"), pct = total.current ? (left / total.current) * 100 : 0;
  return (<div className={"timer " + (left <= 10 ? "warn" : "")}><div className="tnum">{left === 0 ? "Waktu habis" : `${m}:${s}`}</div><div className="tbar"><i style={{ width: pct + "%" }} /></div></div>);
}
