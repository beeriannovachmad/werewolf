"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { sb, ensurePlayerSession, errText } from "@/lib/supabase";
import Atmosphere from "@/components/Atmosphere";
export default function Rejoin() {
  const { token } = useParams<{ token: string }>(); const r = useRouter(); const [err, setErr] = useState("");
  useEffect(() => {
    (async () => {
      try { await ensurePlayerSession(); } catch (e) { return setErr(errText(e)); }
      const { data, error } = await sb.rpc("claim_player", { p_token: token });
      if (error) return setErr(errText(error));
      r.replace("/play/" + data);
    })();
  }, [token, r]);
  return (<><Atmosphere /><div className="hero"><h1>Pemulihan</h1></div>
    <div className="card">{err ? (<><div className="err">{err}</div><Link className="btn ghost" href="/">Ke beranda</Link></>) : <p className="hint">Memulihkan kursimu…</p>}</div></>);
}
