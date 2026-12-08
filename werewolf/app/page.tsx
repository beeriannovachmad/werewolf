"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { configured } from "@/lib/supabase";
export default function Home() {
  const [code, setCode] = useState(""); const r = useRouter();
  return (<>
    <h1>🐺 WEREWOLF NIGHT</h1><p className="sub">Desa tertidur. Serigala terjaga.</p>
    {!configured && <div className="card err">Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY (lihat README).</div>}
    <div className="card"><h2>Gabung permainan</h2>
      <input placeholder="Kode room (mis. K7P2Q)" value={code} maxLength={5} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      <button disabled={code.length < 5} onClick={() => r.push("/join/" + code)}>Gabung</button>
      <div className="mu">Atau scan QR dari Game Master.</div></div>
    <Link className="btn ghost" href="/gm">Aku Game Master</Link></>);
}
