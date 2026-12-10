// Public-only narration for the monitor. It must never reveal which roles exist: night lines are generic, roles are only named for players already eliminated.
export type TvCtx = { phase: string; day: number; events: { day: number; text: string }[]; tally: { nickname: string; n: number }[]; hunter?: string; winner?: string | null; alive: number };
const RN: any = { wolf: "Serigala", seer: "Peramal", doctor: "Tabib", villager: "Warga biasa", jester: "Badut", witch: "Penyihir", hunter: "Pemburu" };
const noise = /^(Malam \d+ dimulai|Peran telah|Voting dimulai|Game selesai)/;
export function speakable(t: string): string {
  const m = t.match(/^(.+) tereliminasi\. Perannya: (\w+)$/);
  if (m) return `${m[1]} telah tiada. Ia adalah seorang ${RN[m[2]] || m[2]}.`;
  if (/^Malam tenang/.test(t)) return "Keajaiban. Malam ini tak ada yang gugur.";
  if (/^Ada serangan, tetapi/.test(t)) return "Ada yang diserang malam ini, namun nyawanya berhasil diselamatkan.";
  if (/^Racun bekerja/.test(t)) return "Racun bekerja diam-diam di tengah malam.";
  if (/^Sang Hunter gugur/.test(t)) return "Sang Pemburu gugur, tetapi senapannya belum diam.";
  if (/^Sang Hunter membidik sebelum/.test(t)) return "Sang Pemburu membidik sebelum pergi.";
  if (/^Hunter tidak menembak/.test(t)) return "Sang Pemburu memilih untuk tidak menembak.";
  if (/^Voting seri/.test(t)) return "Suara terbagi rata. Tak seorang pun digantung hari ini.";
  return t;
}
export function tvScript(c: TvCtx): string[] {
  const L: string[] = [];
  switch (c.phase) {
    case "reveal":
      L.push("Peran telah dibagikan. Buka kartumu diam-diam, hafalkan kemampuanmu, lalu tutup kembali.", "Mulai sekarang, kebohongan adalah senjata."); break;
    case "night":
      L.push(c.day % 2 ? `Malam ${c.day} tiba. Matahari tenggelam dan desa terlelap.` : `Malam ${c.day} turun, dingin dan sunyi.`,
        "Semua orang, hadapkan layar ke dirimu dan jangan bersuara.",
        "Mereka yang berkuasa di kegelapan, bangunlah. Lakukan tugasmu dalam diam.", "Fajar masih jauh."); break;
    case "day": {
      L.push("Ayam berkokok. Desa terbangun, dan tidak semua orang menyambut pagi ini.");
      const ev = c.events.filter((e) => e.day === c.day && !noise.test(e.text));
      if (ev.length) ev.forEach((e) => L.push(speakable(e.text))); else L.push("Entah bagaimana, semua selamat malam ini.");
      L.push(`Tersisa ${c.alive} pemain. Sekarang saatnya bicara. Siapa yang bertingkah mencurigakan?`); break;
    }
    case "vote":
      L.push("Diskusi selesai. Desa harus memilih.", "Siapa yang akan kalian gantung hari ini? Pilih di layar masing-masing."); break;
    case "between": {
      const prev = c.events.filter((e) => e.day === c.day - 1); let from = 0; prev.forEach((e, i) => { if (/^Voting dimulai/.test(e.text)) from = i + 1; });
      const ev = prev.slice(from).filter((e) => !noise.test(e.text)); const tie = ev.some((e) => /^Voting seri/.test(e.text));
      L.push("Hasil voting sudah jatuh.");
      if (c.tally.length && !tie) L.push(`Suara terbanyak jatuh pada ${c.tally[0].nickname}, sebanyak ${c.tally[0].n} suara.`);
      ev.forEach((e) => L.push(speakable(e.text)));
      L.push("Senja turun. Bersiaplah. Malam berikutnya akan segera tiba."); break;
    }
    case "hunter":
      L.push(`${c.hunter || "Sang Pemburu"} jatuh, tapi senapannya belum diam. Dengan napas terakhir, ia membidik seseorang.`); break;
    case "over": {
      const w = c.winner || "";
      L.push(w === "villagers" ? "Fajar benar-benar menyingsing. Serigala terakhir telah jatuh. Desa selamat!"
        : w === "werewolves" ? "Desa mendadak sunyi. Tak ada lagi yang cukup banyak untuk melawan. Para serigala menguasai malam."
        : w === "jester" ? "Tawa pecah di alun-alun. Sang Badut menipu seisi desa dan menang!" : "Permainan berakhir.",
        "Buka kartu kalian. Mari lihat siapa yang berbohong sepanjang malam!"); break;
    }
  }
  return L;
}
