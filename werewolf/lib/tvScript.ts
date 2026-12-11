// Public-only narration for the monitor. It must never reveal which roles exist: night lines are generic, roles are only named for players already eliminated.
// Written as short, spoken-style sentences so text-to-speech sounds more natural.
export type TvCtx = { phase: string; day: number; events: { day: number; text: string }[]; tally: { nickname: string; n: number }[]; hunter?: string; winner?: string | null; alive: number };
const RN: any = { wolf: "serigala", seer: "peramal", doctor: "tabib", villager: "warga biasa", jester: "badut", witch: "penyihir", hunter: "pemburu" };
const noise = /^(Malam \d+ dimulai|Peran telah|Voting dimulai|Game selesai)/;
export function speakable(t: string): string {
  const m = t.match(/^(.+) tereliminasi\. Perannya: (\w+)$/);
  if (m) return `${m[1]} telah tiada. Ternyata, dia seorang ${RN[m[2]] || m[2]}.`;
  if (/^Malam tenang/.test(t)) return "Keajaiban. Malam ini, tidak ada korban.";
  if (/^Ada serangan, tetapi/.test(t)) return "Ada serangan malam ini. Tapi, korbannya berhasil diselamatkan.";
  if (/^Racun bekerja/.test(t)) return "Racun bekerja, diam-diam, di tengah malam.";
  if (/^Sang Hunter gugur/.test(t)) return "Sang Pemburu tumbang. Tapi senapannya, belum diam.";
  if (/^Sang Hunter membidik sebelum/.test(t)) return "Sang Pemburu membidik, sebelum pergi.";
  if (/^Hunter tidak menembak/.test(t)) return "Sang Pemburu memilih, untuk tidak menembak.";
  if (/^Voting seri/.test(t)) return "Suara terbagi rata. Tidak ada yang digantung hari ini.";
  return t;
}
export function tvScript(c: TvCtx): string[] {
  const L: string[] = [];
  switch (c.phase) {
    case "reveal":
      L.push("Peran sudah dibagikan. Intip kartumu diam-diam. Hafalkan, lalu tutup lagi.", "Mulai sekarang, berbohong itu senjata."); break;
    case "night":
      L.push(c.day % 2 ? `Malam ${c.day}. Matahari tenggelam, dan desa pun terlelap.` : `Malam ${c.day}. Dingin, sunyi, dan terlalu gelap.`,
        "Semuanya, hadapkan layar ke dirimu. Jangan ada yang bersuara.",
        "Yang punya kekuatan di malam hari, sekarang waktunya. Pelan-pelan, tanpa suara.", "Sisanya, tetap diam. Tunggu pagi."); break;
    case "day": {
      L.push("Pagi datang. Ayam berkokok. Tapi, tidak semua orang bangun dengan selamat.");
      const ev = c.events.filter((e) => e.day === c.day && !noise.test(e.text));
      if (ev.length) ev.forEach((e) => L.push(speakable(e.text))); else L.push("Entah bagaimana, semua selamat malam ini.");
      L.push(`Tersisa ${c.alive} orang. Sekarang, bicaralah. Siapa yang paling mencurigakan?`); break;
    }
    case "vote":
      L.push("Cukup bicaranya. Saatnya memilih.", "Siapa yang kalian gantung hari ini? Tentukan pilihanmu di layar."); break;
    case "between": {
      const prev = c.events.filter((e) => e.day === c.day - 1); let from = 0; prev.forEach((e, i) => { if (/^Voting dimulai/.test(e.text)) from = i + 1; });
      const ev = prev.slice(from).filter((e) => !noise.test(e.text)); const tie = ev.some((e) => /^Voting seri/.test(e.text));
      L.push("Hasil voting keluar.");
      if (c.tally.length && !tie) L.push(`${c.tally[0].nickname} dapat suara terbanyak. ${c.tally[0].n} suara.`);
      ev.forEach((e) => L.push(speakable(e.text)));
      L.push("Senja turun. Bersiap. Malam berikutnya sudah menunggu."); break;
    }
    case "hunter":
      L.push(`${c.hunter || "Sang Pemburu"} tumbang. Tapi senapannya belum diam. Dengan napas terakhir, dia membidik seseorang.`); break;
    case "over": {
      const w = c.winner || "";
      L.push(w === "villagers" ? "Fajar akhirnya menyingsing. Serigala terakhir sudah tumbang. Desa selamat!"
        : w === "werewolves" ? "Desa mendadak sunyi. Tidak ada lagi yang cukup banyak untuk melawan. Para serigala menguasai malam."
        : w === "jester" ? "Tawa pecah di alun-alun. Sang Badut menipu seisi desa, dan dia menang!" : "Permainan berakhir.",
        "Sekarang, buka kartu kalian. Siapa yang paling jago berbohong?"); break;
    }
  }
  return L;
}
