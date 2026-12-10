"use client";
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { sb, errText } from "@/lib/supabase";
import { useRoom } from "@/lib/useRoom";
import { ROLES } from "@/lib/roles";
import { sfx, buzz } from "@/lib/fx";
import Pick from "@/components/Pick";
import Atmosphere from "@/components/Atmosphere";
import Timer from "@/components/Timer";
import FlipCard from "@/components/FlipCard";
import RecoveryCard from "@/components/RecoveryCard";
import Effects from "@/components/Effects";
import { KeepAwake } from "@/components/PWA";
import { emit } from "@/lib/fx";
const BANNER: any = { night: ["🌙 Malam tiba…", "night", [120, 80, 120]], day: ["☀️ Pagi datang", "day", [80, 60, 80]], vote: ["🗳️ Saatnya voting", "vote", [200]], hunter: ["🏹 Sang Hunter membidik…", "vote", [150, 80, 150]], over: ["🏆 Game selesai", "", [100, 60, 100, 60, 300]] };
const Chip = ({ p, me }: { p: any; me?: boolean }) => (<span className={"chip " + (p.alive ? "" : "dead ") + (me ? "me" : "")}><span className="av">{p.nickname[0]?.toUpperCase()}</span>{p.is_bot ? "🤖 " : ""}{p.nickname}</span>);
export default function Play() {
  const { code } = useParams<{ code: string }>();
  const { d, reload } = useRoom(code, false);
  const [open, setOpen] = useState(false); const [err, setErr] = useState(""); const [banner, setBanner] = useState<string | null>(null);
  const prev = useRef<string | null>(null);
  const room = d.room, me = d.me, mine = me && d.roles?.[me.id];
  useEffect(() => { document.body.classList.add("wide", "narrow"); return () => document.body.classList.remove("wide", "narrow"); }, []);
  useEffect(() => { if (room?.phase === "lobby") setOpen(false); }, [room?.phase]);
  useEffect(() => {
    const ph = room?.phase; if (!ph) return;
    if (prev.current && prev.current !== ph && BANNER[ph]) { setBanner(BANNER[ph][0]); sfx(BANNER[ph][1]); buzz(BANNER[ph][2]); if (ph === "night") setTimeout(() => sfx("howl"), 1500); setTimeout(() => setBanner(null), 2200); }
    prev.current = ph;
  }, [room?.phase]);
  if (d.loading) return <div className="card">Memuat…</div>;
  if (!room) return <div className="card">Room tidak ditemukan atau kamu belum bergabung. <a href={"/join/" + code}>Gabung</a></div>;
  if (!me) return <div className="card">Kamu belum terdaftar di room ini. <a href={"/join/" + code}>Gabung</a></div>;
  const R = mine ? (ROLES as any)[mine.role] : null; const role = mine?.role;
  const witchAct = async (kind: string, target: string | null) => { setErr(""); const { error } = await sb.rpc("witch_action", { p_room: room.id, p_kind: kind, p_target: target }); if (error) setErr(errText(error)); reload(); };
  const others = (d.players as any[]).filter((p) => p.alive && p.id !== me.id);
  const act = async (fn: string, target: string) => { setErr(""); const { error } = await sb.rpc(fn, { p_room: room.id, p_target: target }); if (error) setErr(errText(error)); reload(); };
  const toggle = async () => { const n = !open; setOpen(n); if (n) { buzz(40); sfx("reveal"); emit("ww-burst", { x: window.innerWidth / 2, y: window.innerHeight * 0.42, color: R?.color }); await sb.rpc("mark_opened"); } };
  const last = [...(d.events as any[])].reverse().slice(0, 6);
  const timed = ["night", "day", "vote"].includes(room.phase);
  return (<>
    <Atmosphere phase={room.phase} />
    <KeepAwake />
    <Effects events={d.events || []} phase={room.phase} winner={room.winner} />
    {banner && <div className="banner"><b>{banner}</b></div>}
    <h1>{room.name}</h1><p className="sub">{me.nickname} • Hari {room.day} • {me.alive ? "Hidup" : "Tereliminasi 💀"}</p>
    {err && <div className="err">{err}</div>}
    {timed && <Timer endsAt={room.phase_ends_at} />}
    <div className="split two">
    <div className="pane">
    {room.phase === "lobby" && <RecoveryCard token={d.tokens?.[me.id]} />}
    {room.phase !== "lobby" && mine && R && <>
      <FlipCard open={open} onToggle={toggle} color={R.color}
        front={<><div className="sigil">🂠</div><div className="big">Ketuk untuk membuka kartu</div><div className="hint">Pastikan tidak ada yang mengintip</div></>}
        back={<><div className="sigil">{R.emoji}</div><div className="big">{R.name}</div><div className="mu">Tim {R.team}</div>
          <p>{R.desc}</p><p><b>Kemampuan:</b> {R.ability}</p><p><b>Menang:</b> {R.win}</p>
          {d.team?.length > 0 && <p><b>Rekan serigala:</b> {d.team.join(", ")}</p>}
          {mine.info && <p style={{ whiteSpace: "pre-line" }}>🔎 {mine.info}</p>}
          <div className="hint">Ketuk lagi untuk menutup</div></>} /></>}
    </div>
    <div className="pane">
    {room.phase === "lobby" && <div className="card"><h2>Lobby</h2><p className="hint">Menunggu Game Master memulai…</p>
      {(d.players as any[]).map((p) => <Chip key={p.id} p={p} me={p.id === me.id} />)}</div>}
    {room.phase === "reveal" && <div className="card hint">Lihat kartumu secara rahasia, lalu tutup lagi. Tunggu malam dimulai.</div>}
    {room.phase === "night" && (!me.alive ? <div className="card night hint">Kamu sudah tereliminasi. Menontonlah dalam diam. 🌙</div> :
      role === "witch" ? (<div className="card night"><h2>🧪 Racikan Witch</h2>
        <p>Serigala menyerang: <b>{d.witch?.victim || "belum ada yang dipilih"}</b></p>
        <button disabled={d.acted || !d.witch?.heal_left || !d.witch?.victim} onClick={() => { sfx("lock"); witchAct("heal", null); }}>💚 Ramuan penyembuh {d.witch?.heal_left ? "" : "(habis)"}</button>
        {!d.acted && d.witch?.poison_left && <Pick title="☠️ Racun: pilih korban" options={others} onPick={(id) => witchAct("poison", id)} />}
        {d.acted && <div className="hint">Pilihanmu malam ini terkunci ✔</div>}
        <div className="hint">Maksimal satu ramuan per malam. Tidak ingin memakai? Biarkan saja.</div></div>) : R?.night ? <Pick title={"🌙 " + R.prompt} options={R.night === "protect" ? [me, ...others] : others} disabled={d.acted} onPick={(id) => act("submit_action", id)} />
      : <div className="card night"><div className="big">🌙 Malam</div><p className="hint">Desa tertidur. Tutup matamu dan tunggu pagi.</p></div>)}
    {room.phase === "day" && <div className="card"><div className="big">☀️ Pagi</div><p className="hint">Diskusikan siapa serigalanya. Siapa yang bertingkah mencurigakan?</p></div>}
    {room.phase === "vote" && (!me.alive ? <div className="card hint">Pemain tereliminasi tidak bisa voting.</div> :
      <Pick title="🗳️ Vote eliminasi" options={others} disabled={d.acted} onPick={(id) => act("submit_vote", id)} />)}
    {room.phase === "hunter" && (room.hunter_id === me.id
      ? <Pick title="🏹 Tembak siapa sebelum pergi?" options={others} onPick={(id) => act("hunter_shoot", id)} />
      : <div className="card"><div className="big">🏹</div><p className="hint">Sang Hunter sedang membidik… semua menahan napas.</p></div>)}
    {room.phase === "between" && <div className="card hint">Senja turun… menunggu malam berikutnya.</div>}
    {room.phase === "over" && <div className="card"><div className="big">🏆 {room.winner}</div><h2>Peran semua pemain</h2>
      {(d.players as any[]).map((p) => { const r = (ROLES as any)[d.roles[p.id]?.role]; return <div key={p.id} className={p.alive ? "" : "dead"} style={{ margin: "4px 0" }}>{p.nickname}: {r?.emoji} {r?.name}</div>; })}</div>}
    <a className="btn ghost" href="/panduan" target="_blank" rel="noreferrer">📖 Aturan & peran</a>
    {room.phase !== "lobby" && <RecoveryCard token={d.tokens?.[me.id]} />}
    {room.phase !== "lobby" && <div className="card"><h2>Kabar desa</h2>{last.map((e) => <div key={e.id} className="mu">Hari {e.day}: {e.text}</div>)}
      <div style={{ marginTop: 8 }}>{(d.players as any[]).map((p) => <Chip key={p.id} p={p} me={p.id === me.id} />)}</div></div>}
    </div>
    </div>
  </>);
}
