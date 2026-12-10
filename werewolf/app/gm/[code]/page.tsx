"use client";
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { sb, errText } from "@/lib/supabase";
import { useRoom } from "@/lib/useRoom";
import { ROLES, ROLE_KEYS, preset, toArray, Counts } from "@/lib/roles";
import Atmosphere from "@/components/Atmosphere";
import Timer from "@/components/Timer";
import Narrator from "@/components/Narrator";
import Effects from "@/components/Effects";
import { KeepAwake } from "@/components/PWA";
import { QRCodeSVG } from "qrcode.react";
export default function GMRoom() {
  const { code } = useParams<{ code: string }>(); const r = useRouter();
  const { d, reload } = useRoom(code, true);
  const [counts, setCounts] = useState<Counts | null>(null); const [err, setErr] = useState(""); const [confirm, setConfirm] = useState("");
  const [auto, setAuto] = useState(true); const [url, setUrl] = useState(""); const [showQR, setShowQR] = useState<string | null>(null); const [origin, setOrigin] = useState("");
  useEffect(() => { setUrl(location.origin + "/join/" + String(code).toUpperCase()); setOrigin(location.origin); }, [code]);
  const room = d.room, players: any[] = d.players || [], n = players.length;
  const c: Counts = useMemo(() => counts || preset("classic", n), [counts, n]);
  const total = ROLE_KEYS.reduce((s, k) => s + c[k], 0);
  useEffect(() => { document.body.classList.add("wide"); return () => document.body.classList.remove("wide"); }, []);
  useEffect(() => {
    const rm = d.room; if (!auto || !rm || !["night", "vote", "hunter"].includes(rm.phase) || !(d.players || []).some((p: any) => p.is_bot)) return;
    const run = () => { sb.rpc("bot_step", { p_room: rm.id }).then(() => {}); };
    run(); const iv = setInterval(run, 5000); return () => clearInterval(iv);
  }, [auto, d.room?.id, d.room?.phase, d.room?.day, (d.players || []).length]);
  if (d.loading) return <div className="card">Memuat…</div>;
  if (!room || room.gm_id !== d.uid) return <div className="card">Room tidak ditemukan atau kamu bukan GM-nya. <a href="/gm">Kembali</a></div>;
  const call = async (fn: string, args: any = {}) => { setErr(""); const { error } = await sb.rpc(fn, { p_room: room.id, ...args }); if (error) setErr(errText(error)); await reload(); };
  const kick = async (id: string) => { setErr(""); const { error } = await sb.rpc("kick_player", { p: id }); if (error) setErr(errText(error)); await reload(); };
  const ph = room.phase, alive = players.filter((p) => p.alive);
  const need = alive.filter((p) => ["wolf", "seer", "doctor", "witch"].includes(d.roles[p.id]?.role)).length;
  const nm = (id: string) => players.find((p) => p.id === id)?.nickname || "?";
  const setPreset = (m: any) => setCounts(preset(m, n));
  const sure = (key: string, fn: () => void) => confirm === key ? (setConfirm(""), fn()) : setConfirm(key);
  const timerBox = ["night", "day", "vote"].includes(ph) ? (<div><Timer endsAt={room.phase_ends_at} sound={false} /><div>{[30, 60, 120, 300].map((x) => <button key={x} className="ghost sm" onClick={() => call("set_timer", { p_seconds: x })}>⏱ {x >= 60 ? x / 60 + " mnt" : x + " dtk"}</button>)}<button className="ghost sm" onClick={() => call("set_timer", { p_seconds: 0 })}>Stop</button></div></div>) : null;
  return (<>
    <Atmosphere phase={ph} />
    <KeepAwake />
    <Effects events={d.events || []} phase={ph} winner={room.winner} />
    <h1>{room.name}</h1><p className="sub">Kode <b>{room.code}</b> • {room.status} • fase <b>{ph}</b> • hari {room.day}</p>
    {err && <div className="err">{err}</div>}
    <div className="split three">
    <div className="pane">
    {ph === "lobby" && <div className="card" style={{ textAlign: "center" }}><h2>Undang pemain</h2>
      <div className="qr">{url && <QRCodeSVG value={url} size={190} />}</div><p className="mu" style={{ wordBreak: "break-all" }}>{url}</p>
      <button className="ghost" onClick={() => navigator.clipboard?.writeText(url)}>Salin link</button></div>}
    {ph === "reveal" && <div className="card"><h2>Pembukaan kartu</h2><div className="mu">Dibuka: {Object.values(d.roles).filter((x: any) => x.opened).length}/{n} (👁 = sudah dilihat)</div>
      <button onClick={() => call("start_night")}>🌙 Mulai Malam</button></div>}
    {ph === "night" && <div className="card night"><h2>🌙 Malam {room.day}</h2>{timerBox}<div className="mu">Aksi terkunci: {d.actions.filter((a: any) => a.day === room.day).length}/{need}</div>
      {d.actions.filter((a: any) => a.day === room.day).map((a: any) => <div key={a.id} className="mu">{nm(a.player_id)} ({a.kind}) → {nm(a.target_id)}</div>)}
      {players.some((p) => p.is_bot) && <button className="ghost" onClick={() => call("bot_step")}>🤖 Bot beraksi sekarang</button>}<button onClick={() => call("resolve_night")}>Tutup Malam & Proses</button></div>}
    {ph === "day" && <div className="card"><h2>☀️ Diskusi</h2>{timerBox}<button onClick={() => call("start_vote")}>🗳️ Mulai Voting</button></div>}
    {ph === "vote" && <div className="card"><h2>🗳️ Voting</h2>{timerBox}<div className="mu">Suara masuk: {d.votes.filter((v: any) => v.day === room.day).length}/{alive.length}</div>
      {d.votes.filter((v: any) => v.day === room.day).map((v: any) => <div key={v.id} className="mu">{nm(v.voter_id)} → {nm(v.target_id)}</div>)}
      {players.some((p) => p.is_bot) && <button className="ghost" onClick={() => call("bot_step")}>🤖 Bot beraksi sekarang</button>}<button onClick={() => call("close_vote")}>Tutup Voting & Eliminasi</button></div>}
    {ph === "hunter" && <div className="card"><h2>🏹 Hunter membidik</h2><div className="mu">{nm(room.hunter_id)} sedang memilih target. Game menunggu tembakannya.</div><button className="ghost" onClick={() => call("hunter_skip")}>Lewati tembakan</button></div>}
    {ph === "between" && <div className="card"><h2>Hari {room.day} berikutnya</h2><button onClick={() => call("start_night")}>🌙 Mulai Malam</button></div>}
    {ph === "over" && <div className="card"><div className="big">🏆 {room.winner}</div></div>}
    {ph === "lobby" && <div className="card"><h2>Komposisi role</h2>
      <div>{(["beginner", "classic", "advanced"] as const).map((m) => <button key={m} className="ghost sm" onClick={() => setPreset(m)}>{m}</button>)}<span className="mu"> atau atur manual (Custom)</span></div>
      {ROLE_KEYS.map((k) => <div key={k} className="row" style={{ margin: "6px 0" }}><span>{ROLES[k].emoji} {ROLES[k].name} <span className="mu">({ROLES[k].team})</span></span>
        <span><button className="ghost sm" onClick={() => setCounts({ ...c, [k]: Math.max(0, c[k] - 1) })}>−</button> {c[k]} <button className="ghost sm" onClick={() => setCounts({ ...c, [k]: c[k] + 1 })}>+</button></span></div>)}
      <div className={total === n && n >= 4 ? "mu" : "err"}>Total role {total} / pemain {n} (min. 4, min. 1 Werewolf, maks. 1 Hunter & 1 Witch)</div>
      <button disabled={total !== n || n < 4 || c.wolf < 1 || c.hunter > 1 || c.witch > 1} onClick={() => call("start_game", { p_roles: toArray(c) })}>🎲 Acak & Bagikan Role</button></div>}
    <Narrator ctx={{ phase: ph, day: room.day, roles: Object.values(d.roles || {}).map((r: any) => r.role), events: d.events || [], winner: room.winner, hunter: room.hunter_id ? nm(room.hunter_id) : undefined, name: room.name }} />
    </div>
    <div className="pane">
    <div className="card"><h2>Pemain ({n}) — hidup {alive.length}</h2>
      {players.map((p) => <div key={p.id}><div className="row"><span className={p.alive ? "" : "dead"}>{p.is_bot ? "🤖 " : ""}{p.nickname}{d.roles[p.id] ? ` — ${(ROLES as any)[d.roles[p.id].role].emoji} ${(ROLES as any)[d.roles[p.id].role].name}` : ""}{d.roles[p.id]?.opened ? " 👁" : ""}</span>
<span>
          <button className="ghost sm" onClick={() => setShowQR(showQR === p.id ? null : p.id)}>🔑</button>
          {ph === "lobby" && <button className="ghost sm" onClick={() => kick(p.id)}>Keluarkan</button>}</span></div>
        {showQR === p.id && d.tokens?.[p.id] && <div className="card" style={{ textAlign: "center" }}><div className="mu">QR pemulihan {p.nickname} (rahasia, hanya untuk dia)</div>
          <div className="qr"><QRCodeSVG value={`${origin}/rejoin/${d.tokens[p.id]}`} size={150} /></div>
          <button className="ghost" onClick={() => sure("regen" + p.id, async () => { setErr(""); const { error } = await sb.rpc("regen_token", { p_player: p.id }); if (error) setErr(errText(error)); await reload(); })}>{confirm === "regen" + p.id ? "Yakin? Link lama mati" : "Ganti token (invalidasi link lama)"}</button></div>}</div>)}
      <button className="ghost" disabled={!players.length} onClick={() => { window.print(); }}>🖨 Cetak QR semua pemain</button>
      <div className="mu">QR pemulihan memberi akses ke kursi pemain. Bagikan hanya ke orangnya langsung.</div>
      {n === 0 && <div className="mu">Belum ada pemain.</div>}</div>
    </div>
    <div className="pane">
    {ph === "lobby" && <div className="card"><h2>🤖 Mode demo</h2><div className="mu">Tambah pemain bot untuk menguji sendirian. Buka link join di tab incognito untuk ikut main sebagai pemain biasa.</div>
      <div>{[1, 3, 5].map((k) => <button key={k} className="ghost sm" onClick={() => call("add_bots", { p_n: k })}>+{k} bot</button>)}
        <button className="ghost sm" onClick={() => setAuto(!auto)}>{auto ? "Bot otomatis: ON" : "Bot otomatis: OFF"}</button></div></div>}
    <div className="card"><h2>Log</h2>{[...d.events].reverse().map((e: any) => <div key={e.id} className="mu">Hari {e.day}: {e.text}</div>)}</div>
    <div className="card"><h2>Kontrol</h2>
      <a className="btn" href={"/tv/" + room.code} target="_blank" rel="noreferrer">📺 Buka Monitor (layar TV)</a>
      <div className="mu" style={{ marginBottom: 6 }}>Buka di tab baru, lalu seret ke monitor/TV. Hanya menampilkan info publik.</div>
      {ph !== "lobby" && ph !== "over" && <button className="ghost" onClick={() => sure("end", () => call("end_game", { p_winner: "dihentikan GM" }))}>{confirm === "end" ? "Yakin? Tekan lagi" : "Akhiri game"}</button>}
      {ph !== "lobby" && <button className="ghost" onClick={() => sure("reset", () => call("reset_room"))}>{confirm === "reset" ? "Yakin? Tekan lagi" : "Main lagi (reset, pemain tetap)"}</button>}
      <button className="ghost" onClick={() => sure("close", async () => { await call("close_room"); r.push("/gm"); })}>{confirm === "close" ? "Yakin? Tekan lagi" : "Hapus room"}</button>
      <a className="btn ghost" href="/gm">Semua room</a></div>
    </div>
    </div>
    <div className="printSheet">{players.map((p) => d.tokens?.[p.id] && <div className="pc" key={p.id}><b>{p.nickname}</b><div style={{ margin: "8px 0" }}><QRCodeSVG value={`${origin}/rejoin/${d.tokens[p.id]}`} size={140} /></div><small>{room.name} ({room.code}). Simpan rahasia. Scan di HP baru untuk kembali ke permainan.</small></div>)}</div>
  </>);
}
