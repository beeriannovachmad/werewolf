"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
export default function RecoveryCard({ token }: { token?: string }) {
  const [origin, setOrigin] = useState(""); const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(location.origin), []);
  if (!token) return null;
  const url = `${origin}/rejoin/${token}`;
  return (<details className="card"><summary>🔑 Link pemulihan akses</summary>
    <p className="mu">Kalau HP-mu mati atau data browser terhapus, buka link/QR ini di perangkat baru untuk kembali ke kursimu. Simpan di tempat aman dan <b>jangan dibagikan</b>, karena siapa pun yang memilikinya bisa mengambil alih kursimu.</p>
    <div style={{ textAlign: "center" }}>{origin && <div className="qr"><QRCodeSVG value={url} size={150} /></div>}</div>
    <button className="ghost" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {} }}>{copied ? "Tersalin ✔" : "Salin link"}</button></details>);
}
