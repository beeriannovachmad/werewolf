"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { sb, ensurePlayerSession, errText } from "@/lib/supabase";
export default function Join() {
  const { code } = useParams<{ code: string }>(); const r = useRouter();
  const [nick, setNick] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [ready, setReady] = useState(false);
  useEffect(() => { ensurePlayerSession().then(() => setReady(true)).catch((e) => setErr(errText(e))); }, []);
  const join = async () => {
    setBusy(true); setErr("");
    const { error } = await sb.rpc("join_room", { p_code: code, p_nick: nick.trim() });
    setBusy(false);
    if (error) return setErr(errText(error));
    r.push("/play/" + code.toUpperCase());
  };
  return (<><h1>Gabung Room {String(code).toUpperCase()}</h1><p className="sub">Masukkan nickname-mu</p>
    <div className="card"><input autoFocus maxLength={16} placeholder="Nickname" value={nick} onChange={(e) => setNick(e.target.value)} />
      {err && <div className="err">{err}</div>}
      <button disabled={!ready || busy || !nick.trim()} onClick={join}>{busy ? "Bergabung…" : "Masuk Lobby"}</button></div></>);
}
