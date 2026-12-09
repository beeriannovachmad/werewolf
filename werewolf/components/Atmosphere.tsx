"use client";
import { useEffect } from "react";
export const themeOf = (phase?: string) => (phase === "night" ? "night" : phase === "day" ? "day" : "dusk");
export default function Atmosphere({ phase }: { phase?: string }) {
  const theme = themeOf(phase);
  useEffect(() => { document.documentElement.dataset.theme = theme; return () => { delete document.documentElement.dataset.theme; }; }, [theme]);
  return (<div key={theme} className={"sky " + theme} aria-hidden="true"><div className="stars" /><div className="orb" /><div className="fog" /><div className="forest" /></div>);
}
