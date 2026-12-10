"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { configured } from "@/lib/supabase";
import Atmosphere from "@/components/Atmosphere";
import { InstallButton } from "@/components/PWA";
export default function Home() {
  const [code, setCode] = useState(""); const r = useRouter();
  return (<>
    <Atmosphere phase="night" />
    <div className="hero"><div className="orn">✦ ✦ ✦</div><h1>Werewolf<br />Night</h1><p className="sub">Desa tertidur. Serigala terjaga.</p></div>
    {!configured && <div className="card err">Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY (lihat README).</div>}
    <div className="card"><h2>Gabung permainan</h2>
      <input placeholder="Kode room (mis. K7P2Q)" value={code} maxLength={5} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      <button disabled={code.length < 5} onClick={() => r.push("/join/" + code)}>Gabung</button>
      <div className="mu">Atau scan QR dari Game Master.</div></div>
    <Link className="btn ghost" href="/panduan">📖 Cara bermain</Link>
    <Link className="btn ghost" href="/gm">Aku Game Master</Link>
    <Link className="btn ghost" href="/tv">📺 Mode monitor / TV</Link>
    <InstallButton /></>);
}
