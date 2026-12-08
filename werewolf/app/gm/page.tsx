"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { sb, errText } from "@/lib/supabase";
import AuthBox from "@/components/AuthBox";
export default function GM() {
  const r = useRouter(); const [st, setSt] = useState<"load" | "out" | "in">("load"); const [rooms, setRooms] = useState<any[]>([]);
  const [name, setName] = useState(""); const [err, setErr] = useState("");
  const check = useCallback(async () => {
    const { data } = await sb.auth.getSession(); const u = data.session?.user;
    if (!u || (u as any).is_anonymous) return setSt("out");
    setSt("in");
    const { data: rs } = await sb.from("rooms").select("*").eq("gm_id", u.id).order("created_at", { ascending: false });
    setRooms(rs || []);
  }, []);
  useEffect(() => { check(); }, [check]);
  const create = async () => { setErr(""); const { data, error } = await sb.rpc("create_room", { p_name: name.trim() }); if (error) return setErr(errText(error)); r.push("/gm/" + (data as any).code); };
  if (st === "load") return <div className="card">Memuat…</div>;
  if (st === "out") return (<><h1>Game Master</h1><AuthBox onDone={check} /></>);
  return (<><h1>Dashboard GM</h1>
    <div className="card"><h2>Buat room baru</h2><input placeholder="Nama room" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      {err && <div className="err">{err}</div>}<button disabled={!name.trim()} onClick={create}>Buat Room</button></div>
    <div className="card"><h2>Room-mu</h2>{rooms.length === 0 && <div className="mu">Belum ada room.</div>}
      {rooms.map((x) => <button key={x.id} className="ghost" onClick={() => r.push("/gm/" + x.code)}>{x.name} — {x.code} ({x.status}/{x.phase})</button>)}</div>
    <button className="ghost" onClick={async () => { await sb.auth.signOut(); setSt("out"); }}>Keluar</button></>);
}
