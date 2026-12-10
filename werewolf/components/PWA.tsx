"use client";
import { useEffect, useState } from "react";
// Registers the service worker (production only).
export function PWARegister() {
  useEffect(() => { if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  return null;
}
// Keeps the screen on while a game page is open (useful for the GM's tablet). Silently ignored where unsupported.
export function KeepAwake() {
  useEffect(() => {
    let lock: any = null; let dead = false;
    const get = async () => { try { if (!dead && (navigator as any).wakeLock && document.visibilityState === "visible") lock = await (navigator as any).wakeLock.request("screen"); } catch {} };
    get(); const vis = () => { if (document.visibilityState === "visible") get(); }; document.addEventListener("visibilitychange", vis);
    return () => { dead = true; document.removeEventListener("visibilitychange", vis); try { lock?.release(); } catch {} };
  }, []);
  return null;
}
// "Install app" button: uses Chrome/Android's install prompt; shows a hint for iOS Safari; hidden when already installed.
export function InstallButton() {
  const [ev, setEv] = useState<any>(null); const [ios, setIos] = useState(false); const [installed, setInstalled] = useState(false); const [tip, setTip] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true; setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone);
    const bip = (e: any) => { e.preventDefault(); setEv(e); }; const done = () => { setInstalled(true); setEv(null); };
    window.addEventListener("beforeinstallprompt", bip); window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", bip); window.removeEventListener("appinstalled", done); };
  }, []);
  if (installed) return null;
  if (ev) return <button className="ghost" onClick={async () => { ev.prompt(); try { await ev.userChoice; } catch {} setEv(null); }}>📲 Pasang aplikasi</button>;
  if (ios) return (<><button className="ghost" onClick={() => setTip(!tip)}>📲 Pasang di layar utama</button>
    {tip && <div className="card hint">Di Safari: ketuk tombol <b>Bagikan</b> (kotak dengan panah), lalu pilih <b>Tambahkan ke Layar Utama</b>.</div>}</>);
  return null;
}
