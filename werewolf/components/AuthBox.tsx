"use client";
import { useState } from "react";
import { sb, errText } from "@/lib/supabase";
export default function AuthBox({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const go = async (signup: boolean) => {
    setBusy(true); setErr("");
    const r = signup ? await sb.auth.signUp({ email, password: pw }) : await sb.auth.signInWithPassword({ email, password: pw });
    setBusy(false);
    if (r.error) return setErr(r.error.message);
    if (!r.data.session) return setErr("Cek email untuk konfirmasi, atau matikan 'Confirm email' di Supabase (lihat README).");
    onDone();
  };
  return (<div className="card"><h2>Masuk sebagai Game Master</h2>
    <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
    <input type="password" placeholder="Password (min. 6)" value={pw} onChange={(e) => setPw(e.target.value)} />
    {err && <div className="err">{err}</div>}
    <button disabled={busy || !email || pw.length < 6} onClick={() => go(false)}>Masuk</button>
    <button className="ghost" disabled={busy || !email || pw.length < 6} onClick={() => go(true)}>Daftar akun GM baru</button></div>);
}
