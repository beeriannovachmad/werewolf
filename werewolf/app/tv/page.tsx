"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Atmosphere from "@/components/Atmosphere";
export default function TVEntry() {
  const [code, setCode] = useState(""); const r = useRouter();
  return (<><Atmosphere phase="night" /><div className="hero"><div className="orn">✦ ✦ ✦</div><h1>Monitor</h1><p className="sub">Tampilkan jalannya game di TV atau monitor</p></div>
    <div className="card"><h2>Kode room</h2><input placeholder="mis. K7P2Q" value={code} maxLength={5} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      <button disabled={code.length < 5} onClick={() => r.push("/tv/" + code)}>📺 Buka Monitor</button>
      <div className="mu">Monitor hanya menampilkan informasi publik. Peran dan pilihan rahasia tidak pernah muncul.</div></div>
    <Link className="btn ghost" href="/">← Kembali</Link></>);
}
