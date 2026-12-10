"use client";
import { useEffect, useRef } from "react";
const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const CFG: any = {
  night: { n: 26, c: [214, 255, 138], s: [1.4, 2.8], sp: 0.25, mode: "drift" },
  day: { n: 34, c: [255, 236, 160], s: [1, 2.4], sp: 0.18, mode: "float" },
  dusk: { n: 30, c: [255, 160, 90], s: [1, 2.2], sp: 0.5, mode: "rise" },
  tension: { n: 44, c: [255, 70, 60], s: [1, 2.6], sp: 0.9, mode: "rise" },
};
// Ambient particles behind the content: fireflies (night), pollen (day), embers (dusk/tension)
export function Ambient({ scene }: { scene: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (reduced() || !ref.current) return;
    const cv = ref.current, cx = cv.getContext("2d"); if (!cx) return;
    const cfg = CFG[scene] || CFG.dusk, dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0, h = 0, raf = 0;
    const resize = () => { w = window.innerWidth; h = window.innerHeight; cv.width = w * dpr; cv.height = h * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); window.addEventListener("resize", resize);
    const sp = document.createElement("canvas"); sp.width = sp.height = 32; const sc = sp.getContext("2d")!;
    const gr = sc.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, `rgba(${cfg.c},1)`); gr.addColorStop(0.35, `rgba(${cfg.c},.45)`); gr.addColorStop(1, `rgba(${cfg.c},0)`);
    sc.fillStyle = gr; sc.fillRect(0, 0, 32, 32);
    const r = (a: number, b: number) => a + Math.random() * (b - a);
    const ps = Array.from({ length: cfg.n }, () => ({ x: r(0, w), y: r(0, h), a: r(0, 6.28), f: r(0.4, 1.6), ph: r(0, 6.28), s: r(cfg.s[0], cfg.s[1]), v: r(0.3, 1) }));
    const step = (ms: number) => {
      const t = ms / 1000; cx.clearRect(0, 0, w, h);
      for (const p of ps) {
        let al = 1;
        if (cfg.mode === "drift") { p.x += Math.cos(p.a + t * 0.2 * p.f) * cfg.sp; p.y += Math.sin(p.a * 1.3 + t * 0.25 * p.f) * cfg.sp * 0.8; al = 0.25 + 0.75 * Math.max(0, Math.sin(t * p.f + p.ph)); }
        else if (cfg.mode === "float") { p.x += cfg.sp * p.v + Math.sin(t * p.f + p.ph) * 0.15; p.y -= cfg.sp * 0.5 * p.v; al = 0.35 + 0.35 * Math.sin(t * p.f + p.ph); }
        else { p.y -= cfg.sp * p.v * 1.4; p.x += Math.sin(t * p.f + p.ph) * 0.4; al = Math.min(1, p.y / (h * 0.5)) * (0.5 + 0.5 * Math.sin(t * 3 * p.f + p.ph)); }
        if (p.x > w + 20) p.x = -20; if (p.x < -20) p.x = w + 20; if (p.y < -20) { p.y = h + 20; p.x = r(0, w); } if (p.y > h + 20) p.y = -20;
        cx.globalAlpha = Math.max(0, Math.min(1, al)); const d = p.s * 7; cx.drawImage(sp, p.x - d / 2, p.y - d / 2, d, d);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, [scene]);
  return <canvas ref={ref} className="ambient" />;
}
// Overlay above the content for one-shot effects: burst (role reveal), confetti (game over)
export function Overlay() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (reduced() || !ref.current) return;
    const cv = ref.current, cx = cv.getContext("2d"); if (!cx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1); let w = 0, h = 0, raf = 0; let ps: any[] = [];
    const resize = () => { w = window.innerWidth; h = window.innerHeight; cv.width = w * dpr; cv.height = h * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); window.addEventListener("resize", resize);
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const run = () => {
      if (raf) return;
      const step = () => {
        cx.clearRect(0, 0, w, h);
        for (const p of ps) {
          p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vx *= p.drag; p.rot += p.vr; p.life--;
          cx.globalAlpha = Math.max(0, Math.min(1, p.life / 30)); cx.fillStyle = p.color;
          if (p.shape === "c") { cx.beginPath(); cx.arc(p.x, p.y, p.size, 0, 6.28); cx.fill(); }
          else { cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); cx.restore(); }
        }
        ps = ps.filter((p) => p.life > 0 && p.y < h + 30);
        if (ps.length) raf = requestAnimationFrame(step); else { raf = 0; cx.clearRect(0, 0, w, h); }
      };
      raf = requestAnimationFrame(step);
    };
    const burst = (e: any) => {
      const { x, y, color } = e.detail || {};
      for (let i = 0; i < 48; i++) { const a = rnd(0, 6.28), s = rnd(2, 7); ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, g: 0.18, drag: 0.985, life: rnd(50, 85), size: rnd(2, 5), color: color || "#c9a24b", rot: 0, vr: 0, shape: "c" }); }
      run();
    };
    const confetti = (e: any) => {
      const cols: string[] = (e.detail && e.detail.colors) || ["#c9a24b"];
      for (let i = 0; i < 140; i++) ps.push({ x: rnd(0, w), y: rnd(-h * 0.4, -10), vx: rnd(-1.5, 1.5), vy: rnd(2, 5), g: 0.05, drag: 0.995, life: 280, size: rnd(6, 12), color: cols[i % cols.length], rot: rnd(0, 6), vr: rnd(-0.3, 0.3), shape: "r" });
      run();
    };
    window.addEventListener("ww-burst", burst); window.addEventListener("ww-confetti", confetti);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); window.removeEventListener("ww-burst", burst); window.removeEventListener("ww-confetti", confetti); };
  }, []);
  return <canvas ref={ref} className="overlay" />;
}
