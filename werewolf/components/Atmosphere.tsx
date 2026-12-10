"use client";
import { useEffect, useState } from "react";
import { Ambient } from "./Particles";
import { setScene, arm } from "@/lib/ambience";
import { emit, sfx } from "@/lib/fx";
export const themeOf = (phase?: string) => (phase === "night" ? "night" : phase === "day" ? "day" : "dusk");
export const sceneOf = (p?: string) => (p === "night" ? "night" : p === "day" ? "day" : p === "vote" || p === "hunter" ? "tension" : "dusk");
function Lightning() {
  const [n, setN] = useState(0);
  useEffect(() => { const h = () => setN((x) => x + 1); window.addEventListener("ww-lightning", h); return () => window.removeEventListener("ww-lightning", h); }, []);
  return <div key={n} className={"lightning " + (n ? "on" : "")} />;
}
export default function Atmosphere({ phase }: { phase?: string }) {
  const theme = themeOf(phase), scene = sceneOf(phase);
  useEffect(() => { document.documentElement.dataset.theme = theme; return () => { delete document.documentElement.dataset.theme; }; }, [theme]);
  useEffect(() => { setScene(scene); }, [scene]);
  useEffect(() => { const h = () => arm(); window.addEventListener("pointerdown", h); window.addEventListener("keydown", h); return () => { window.removeEventListener("pointerdown", h); window.removeEventListener("keydown", h); }; }, []);
  useEffect(() => { // occasional lightning at night
    if (scene !== "night") return; let t: any;
    const loop = () => { t = setTimeout(() => { emit("ww-lightning"); setTimeout(() => sfx("thunder"), 500 + Math.random() * 900); loop(); }, 22000 + Math.random() * 45000); };
    loop(); return () => clearTimeout(t);
  }, [scene]);
  return (<div key={theme + scene} className={"sky " + theme + (scene === "tension" ? " tension" : "")} aria-hidden="true">
    <div className="stars" /><div className="orb" />{theme === "day" && <div className="rays" />}<div className="fog" />
    <Ambient scene={scene} /><div className="forest" /><div className="vignette" /><Lightning /></div>);
}
