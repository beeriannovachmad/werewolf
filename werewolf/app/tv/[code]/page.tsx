"use client";
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useTv } from "@/lib/useTv";
import { ROLES } from "@/lib/roles";
import { sfx } from "@/lib/fx";
import Atmosphere from "@/components/Atmosphere";
import Effects from "@/components/Effects";
import Timer from "@/components/Timer";
import { KeepAwake } from "@/components/PWA";
import { Subtitles, NarrSettings, useNarrPrefs } from "@/components/Narration";
const noise = /^(Malam \d+ dimulai|Peran telah|Voting dimulai|Game selesai)/;
const BANNER: any = { night: ["🌙 Malam tiba…", "night"], day: ["☀️ Pagi datang", "day"], vote: ["🗳️ Saatnya voting", "vote"], hunter: ["🏹 Sang Hunter membidik…", "vote"] };
const PHASE: any = { lobby: "🏰 Lobby", reveal: "🂠 Pembagian Kartu", night: "🌙 Malam", day: "☀️ Pagi", vote: "🗳️ Voting", between: "🌆 Senja", hunter: "🏹 Hunter", over: "🏆 Selesai" };
const CAP: any = {
  night: ["Desa terlelap. Di balik kabut, sesuatu bergerak.", "Tutup matamu. Jangan bersuara.", "Bulan menjadi saksi satu-satunya.", "Sunyi… terlalu sunyi."],
  day: ["Siapa yang tak terlihat tenang pagi ini?", "Tatap mata sesamamu. Ada yang berbohong.", "Bicaralah. Waktu terus berjalan.", "Percaya pada insting, bukan pada senyum."],
  vote: ["Satu nama. Satu keputusan. Tak bisa ditarik kembali.", "Tunjuk si serigala, atau korbankan warga tak bersalah.", "Pilih dengan hati-hati."],
  between: ["Senja turun. Malam berikutnya mengintai.", "Desa menarik napas, menunggu gelap."],
};
const hue = (n: string) => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
function Roster({ players, voted }: { players: any[]; voted: string[] }) {
  return (<div className="roster">{players.map((p) => (<div key={p.id} className="avwrap">
    <div className={"av2 " + (p.alive ? "" : "dead ") + (voted.includes(p.id) ? "voted" : "")} style={{ background: `hsl(${hue(p.nickname)} 45% 38%)` }}>{p.nickname.replace(/^Bot /, "")[0]?.toUpperCase()}</div>
    <div className={"avname " + (p.alive ? "" : "dead")}>{p.is_bot ? "🤖 " : ""}{p.nickname}</div></div>))}</div>);
}
export default function TV() {
  const { code } = useParams<{ code: string }>(); const { s, err } = useTv(String(code).toUpperCase());
  const { prefs, update } = useNarrPrefs(); const [started, setStarted] = useState(false); const [banner, setBanner] = useState<string | null>(null); const [origin, setOrigin] = useState(""); const prev = useRef<string | null>(null);
  useEffect(() => { setOrigin(location.origin); document.body.classList.add("tvmode"); return () => document.body.classList.remove("tvmode"); }, []);
  const room = s?.room;
  useEffect(() => {
    const ph = room?.phase; if (!ph) return;
    if (prev.current && prev.current !== ph && BANNER[ph]) { setBanner(BANNER[ph][0]); sfx(BANNER[ph][1]); if (ph === "night") setTimeout(() => sfx("howl"), 1500); setTimeout(() => setBanner(null), 2400); }
    prev.current = ph;
  }, [room?.phase]);
  const fullscreen = () => { try { document.documentElement.requestFullscreen?.(); } catch {} };
  if (!s) return (<><Atmosphere phase="night" /><div className="card" style={{ margin: "30vh auto 0", maxWidth: 520 }}>{err ? <><div className="err">{err}</div><a className="btn ghost" href="/tv">Kembali</a></> : <p className="hint">Menghubungkan ke room {String(code).toUpperCase()}…</p>}</div></>);
  const players: any[] = s.players || [], events: any[] = s.events || [], ph = room.phase, alive = players.filter((p) => p.alive);
  const cap = (CAP[ph] || [""])[(room.day || 0) % (CAP[ph] || [""]).length];
  const dayEv = events.filter((e) => e.day === room.day && !noise.test(e.text));
  const prevEv = events.filter((e) => e.day === room.day - 1); let from = 0; prevEv.forEach((e, i) => { if (/^Voting dimulai/.test(e.text)) from = i + 1; });
  const voteEv = ph === "hunter" && !prevEv.length ? dayEv : prevEv.slice(from).filter((e) => !noise.test(e.text));
  const feed = events.filter((e) => !noise.test(e.text)).slice(-8).reverse(); const maxT = Math.max(1, ...(s.tally || []).map((t: any) => t.n));
  return (<>
    <Atmosphere phase={ph} /><Effects events={events} phase={ph} winner={room.winner} /><KeepAwake />
    {banner && <div className="banner"><b>{banner}</b></div>}
    {!started && <div className="tvstart" onClick={() => { setStarted(true); fullscreen(); }}><div><div style={{ fontSize: "5rem" }}>📺</div><h1>Monitor {room.code}</h1><p>Ketuk layar untuk mulai (mengaktifkan suara & layar penuh)</p></div></div>}
    <div className="tvbar"><div className="room">{room.name} <span className="mu">• {room.code}</span></div>
      <div className="pill">{PHASE[ph]}{room.day > 0 && ph !== "lobby" && ph !== "over" ? ` • Hari ${room.day}` : ""}</div>
      <div className="tvtools"><NarrSettings prefs={prefs} update={update} /><button className="sm ghost" onClick={fullscreen}>⛶ Layar penuh</button></div></div>
    <div className="tvmain"><div className="stage tv">
      {ph === "lobby" && <><h2 className="huge">Gabung sekarang!</h2>
        <div className="qrbig">{origin && <QRCodeSVG value={`${origin}/join/${room.code}`} size={260} />}</div>
        <div className="codebig">{room.code}</div><p className="cap">Scan QR atau buka alamat game lalu masukkan kode ini.<br /><b>{players.length}</b> pemain sudah masuk</p></>}
      {ph === "reveal" && <><h2 className="huge">Buka kartumu</h2><p className="cap">Lihat peranmu diam-diam, lalu tutup kembali. Jangan perlihatkan ke siapa pun.</p><div className="codebig">👁 {s.opened}/{players.length}</div></>}
      {ph === "night" && <><h2 className="huge">Malam {room.day}</h2><p className="cap">{cap}</p><Timer endsAt={room.phase_ends_at} /></>}
      {ph === "day" && <><h2 className="huge">Pagi hari ke-{room.day}</h2>
        <div className="annc">{dayEv.length ? dayEv.map((e, i) => <div key={e.id} className="ann" style={{ animationDelay: i * 0.9 + "s" }}>{/tereliminasi|tewas|gugur|Racun/.test(e.text) ? "💀 " : /selamat/.test(e.text) ? "💚 " : "🌅 "}{e.text}</div>) : <div className="ann">🌅 Semua selamat malam ini.</div>}</div>
        <p className="cap">{cap}</p><Timer endsAt={room.phase_ends_at} /></>}
      {ph === "vote" && <><h2 className="huge">Saatnya memilih</h2><p className="cap">{cap}</p><div className="codebig">🗳️ {(s.voted || []).length}/{alive.length}</div><Timer endsAt={room.phase_ends_at} /></>}
      {ph === "between" && <><h2 className="huge">Hasil voting</h2>
        <div className="bars">{(s.tally || []).length ? s.tally.map((t: any) => <div className="barrow" key={t.nickname}><span>{t.nickname}</span><div className="track"><i style={{ width: (t.n / maxT) * 100 + "%" }} /></div><b>{t.n}</b></div>) : <p className="cap">Tidak ada suara.</p>}</div>
        {voteEv.map((e, i) => <div key={e.id} className="ann" style={{ animationDelay: 0.6 + i * 0.9 + "s" }}>{/tereliminasi/.test(e.text) ? "⚖️ " : "🤝 "}{e.text}</div>)}<p className="cap">{cap}</p></>}
      {ph === "hunter" && <><h2 className="huge">🏹 {room.hunter || "Sang Hunter"}</h2><p className="cap">membidik sebelum pergi…</p><div className="cross">⌖</div></>}
      {ph === "over" && <><h2 className="huge">🏆 {room.winner === "villagers" ? "Desa Menang!" : room.winner === "werewolves" ? "Werewolf Menang!" : room.winner === "jester" ? "Jester Menang!" : room.winner}</h2>
        <div className="rolegrid">{(s.roles || []).map((r: any) => { const R = (ROLES as any)[r.role]; return <div key={r.nickname} className="rg" style={{ borderColor: R?.color }}><span>{R?.emoji}</span><b>{r.nickname}</b><small>{R?.name}</small></div>; })}</div></>}
    </div>
    <div className="feed card"><h2>Kabar desa</h2>{feed.length ? feed.map((e) => <div key={e.id} className="feedrow">Hari {e.day}: {e.text}</div>) : <div className="mu">Belum ada kabar.</div>}</div></div>
    <Subtitles s={s} prefs={prefs} started={started} />
    <Roster players={players} voted={s.voted || []} />
  </>);
}
