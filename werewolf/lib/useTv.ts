"use client";
import { useEffect, useState } from "react";
import { sb, ensurePlayerSession, errText } from "./supabase";
// Polls the public-only tv_state() function (a monitor is not a room member, so realtime/RLS does not apply to it).
export function useTv(code: string) {
  const [s, setS] = useState<any>(null); const [err, setErr] = useState("");
  useEffect(() => {
    let dead = false, t: any;
    const tick = async () => {
      try {
        await ensurePlayerSession();
        const { data, error } = await sb.rpc("tv_state", { p_code: code });
        if (!dead) { if (error) setErr(errText(error)); else { setS(data); setErr(""); } }
      } catch (e: any) { if (!dead) setErr(errText(e)); }
      if (!dead) t = setTimeout(tick, document.hidden ? 6000 : 1500);
    };
    tick(); return () => { dead = true; clearTimeout(t); };
  }, [code]);
  return { s, err };
}
