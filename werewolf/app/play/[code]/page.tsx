"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { sb, errText } from "@/lib/supabase";
import { useRoom } from "@/lib/useRoom";
import { ROLES } from "@/lib/roles";
import Pick from "@/components/Pick";
export default function Play() {
  const { code } = useParams<{ code: string }>();
  const { d, reload } = useRoom(code, false);
  const [open, setOpen] = useState(false); const [err, setErr] = useState("");
  const room = d.room, me = d.me, mine = me && d.roles?.[me.id];
  useEffect(() => { if (room?.phase === "lobby") setOpen(false); }, [room?.phase]);
  if (d.loading) return <div className="card">Memuat…</div>;
  if (!room) return <div className="card">Room tidak ditemukan atau kamu belum bergabung. <a href={"/join/" + code}>Gabung</a></div>;
  if (!me) return <div className="card">Kamu belum terdaftar di room ini. <a href={"/join/" + code}>Gabung</a></div>;
  const R = mine ? (ROLES as any)[mine.role] : null;
  const others = (d.players as any[]).filter((p) => p.alive && p.id !== me.id);
  const act = async (fn: string, target: string) => { setErr(""); const { error } = await sb.rpc(fn, { p_room: room.id, p_target: target }); if (error) setErr(errText(error)); reload(); };
  const reveal = async () => { setOpen(true); await sb.rpc("mark_opened"); };
  const last = [...(d.events as any[])].reverse().slice(0, 6);
  return (<>
    <h1>{room.name}</h1><p className="sub">Kamu: <b>{me.nickname}</b> • Hari {room.day} • {me.alive ? "Hidup" : "Tereliminasi"}</p>
    {err && <div className="err">{err}</div>}
    {room.phase === "lobby" && <div className="card"><h2>Lobby</h2><p>Menunggu Game Master memulai…</p>
      {(d.players as any[]).map((p) => <span className="chip" key={p.id}>{p.nickname}</span>)}</div>}
    {room.phase !== "lobby" && mine && (open ? <div className="roleCard">
        <div style={{ fontSize: "3rem" }}>{R.emoji}</div><div className="big">{R.name}</div><div className="mu">Tim {R.team}</div>
        <p>{R.desc}</p><p><b>Kemampuan:</b> {R.ability}</p><p><b>Menang:</b> {R.win}</p>
        {d.team?.length > 0 && <p><b>Rekan serigala:</b> {d.team.join(", ")}</p>}
        {mine.info && <p style={{ whiteSpace: "pre-line" }}>🔎 {mine.info}</p>}
        <button className="ghost" onClick={() => setOpen(false)}>Tutup kartu</button></div>
      : <button onClick={reveal}>🂠 Buka Kartu Saya</button>)}
    {room.phase === "reveal" && <div className="card">Lihat kartumu secara rahasia, lalu tunggu malam dimulai.</div>}
    {room.phase === "night" && (!me.alive ? <div className="card night">Kamu sudah tereliminasi. 🌙</div> :
      R?.night ? <Pick title={"🌙 " + R.prompt} options={R.night === "protect" ? [me, ...others] : others} disabled={d.acted} onPick={(id) => act("submit_action", id)} />
      : <div className="card night"><div className="big">🌙 Malam</div><p>Desa tertidur. Tutup matamu dan tunggu pagi.</p></div>)}
    {room.phase === "day" && <div className="card"><div className="big">☀️ Pagi</div><p>Diskusikan siapa serigalanya.</p></div>}
    {room.phase === "vote" && (!me.alive ? <div className="card">Pemain tereliminasi tidak bisa voting.</div> :
      <Pick title="🗳️ Vote eliminasi" options={others} disabled={d.acted} onPick={(id) => act("submit_vote", id)} />)}
    {room.phase === "between" && <div className="card">Menunggu malam berikutnya…</div>}
    {room.phase === "over" && <div className="card"><div className="big">🏆 {room.winner}</div><h2>Peran semua pemain</h2>
      {(d.players as any[]).map((p) => <div key={p.id} className={p.alive ? "" : "dead"}>{p.nickname}: {(ROLES as any)[d.roles[p.id]?.role]?.emoji} {(ROLES as any)[d.roles[p.id]?.role]?.name}</div>)}</div>}
    {room.phase !== "lobby" && <div className="card"><h2>Kabar desa</h2>{last.map((e) => <div key={e.id} className="mu">Hari {e.day}: {e.text}</div>)}
      <div className="mu" style={{ marginTop: 8 }}>Pemain: {(d.players as any[]).map((p) => <span key={p.id} className={"chip " + (p.alive ? "" : "dead")}>{p.nickname}</span>)}</div></div>}
  </>);
}
