"use client";
import Link from "next/link";
import Atmosphere from "@/components/Atmosphere";
import { ROLES, ROLE_KEYS, preset } from "@/lib/roles";
const fmt = (c: any) => ROLE_KEYS.filter((k) => c[k] > 0).map((k) => `${(ROLES as any)[k].emoji}${c[k]}`).join(" ");
export default function Panduan() {
  return (<><Atmosphere phase="night" />
    <div className="hero"><h1>Cara Bermain</h1><p className="sub">Aturan, peran, dan alur satu ronde</p></div>
    <div className="guide">
      <div className="card"><h2>Tujuan</h2>
        <p>Pemain dibagi menjadi <b>Desa</b> dan <b>Werewolf</b> (plus peran netral seperti Jester). Warga desa tidak tahu siapa serigalanya. Serigala berpura-pura jadi warga.</p>
        <ul><li><b>Desa menang</b> bila semua serigala tersingkir.</li><li><b>Werewolf menang</b> bila jumlah serigala hidup sama dengan atau lebih banyak dari pemain lain yang hidup.</li><li><b>Jester menang sendirian</b> bila ia tereliminasi lewat voting siang (game langsung selesai).</li></ul></div>
      <div className="card"><h2>Alur satu ronde</h2>
        <ol><li><b>Malam 🌙</b>: semua diam. Peran dengan kemampuan malam memilih target di HP masing-masing. Pilihan terkunci begitu dikirim.</li>
          <li><b>Pagi ☀️</b>: Game Master mengumumkan siapa yang gugur (beserta perannya).</li>
          <li><b>Diskusi</b>: semua bebas bicara dan saling menuduh. Pemain yang sudah gugur tidak boleh membocorkan apa pun.</li>
          <li><b>Voting 🗳️</b>: tiap pemain hidup memilih satu orang di HP-nya. Suara terbanyak tereliminasi dan perannya dibuka. Kalau seri atau tidak ada suara, <b>tidak ada yang tereliminasi</b>.</li>
          <li>Ulangi sampai ada pemenang.</li></ol></div>
      <div className="card"><h2>Cara pakai aplikasi</h2>
        <ul><li><b>Pemain:</b> scan QR dari GM (atau masukkan kode room), isi nickname, lalu tunggu. Setelah role dibagikan, <b>ketuk kartu</b> untuk melihat perannya. Ketuk lagi untuk menutup.</li>
          <li>Saat bermain, jaga layar dari pandangan orang lain.</li>
          <li><b>HP mati atau data hilang?</b> Buka link/QR pemulihan (kartu “🔑 Link pemulihan akses”, atau minta dari GM) di perangkat baru. Kursimu pindah ke sana dan perangkat lama kehilangan akses. Jangan bagikan link itu.</li>
          <li><b>Game Master</b> mengatur komposisi, memulai tiap fase, menutup malam dan voting, serta bisa memasang timer. Timer hanya penanda, GM yang menutup fase. GM bisa melihat siapa memilih siapa.</li></ul></div>
      <div className="card"><h2>Peran</h2>
        {ROLE_KEYS.map((k) => { const r = (ROLES as any)[k]; return (<div className="rolecard" key={k} style={{ ["--rc" as any]: r.color }}>
          <div><b>{r.emoji} {r.name}</b> <span className="mu">(Tim {r.team})</span></div><div>{r.desc}</div><div><b>Kemampuan:</b> {r.ability}</div><div><b>Menang:</b> {r.win}</div></div>); })}</div>
      <div className="card"><h2>Aturan detail</h2>
        <ul><li>Serigala memilih korban bersama. Jika suara terbagi, korban dipilih <b>acak</b> di antara yang terbanyak.</li>
          <li>Doctor boleh melindungi dirinya sendiri dan tidak ada larangan melindungi orang yang sama berturut-turut.</li>
          <li>Witch: maksimal <b>satu ramuan per malam</b>, tiap ramuan hanya sekali per game. Racun tetap membunuh walau korban dilindungi Doctor.</li>
          <li>Hunter yang gugur (malam atau voting) menembak satu pemain hidup. Pemenang baru ditentukan <b>setelah</b> tembakan, jadi tembakan bisa mengubah hasil akhir.</li>
          <li>Seer melihat hasil di kartunya setelah malam diproses.</li>
          <li>Setiap pemain yang gugur dibuka perannya ke semua orang.</li></ul></div>
      <div className="card"><h2>Komposisi yang disarankan</h2>
        <table><thead><tr><th>Pemain</th><th>Classic</th><th>Advanced</th></tr></thead><tbody>
          {[4, 5, 6, 7, 8, 9, 10, 12].map((n) => <tr key={n}><td>{n}</td><td>{fmt(preset("classic", n))}</td><td>{fmt(preset("advanced", n))}</td></tr>)}</tbody></table>
        <p className="mu">🐺 Werewolf • 🔮 Seer • ⚕️ Doctor • 🧑‍🌾 Villager • 🃏 Jester • 🧪 Witch • 🏹 Hunter. Komposisi bisa diubah manual oleh GM.</p></div>
      <div className="card"><h2>Tips</h2>
        <ul><li>Warga: perhatikan siapa yang terlalu cepat menuduh atau terlalu diam.</li><li>Serigala: jangan membela rekan terlalu jelas, dan sesekali ikut menuduh.</li><li>Pemain baru: mulai dengan komposisi Classic dan 6 pemain.</li></ul></div>
    </div>
    <Link className="btn ghost" href="/">← Kembali</Link></>);
}
