// Narration for the GM to read aloud. Pure function: (phase, context) -> lines. Roles are called even if dead, so nobody learns who is still alive.
export type NarrCtx = { phase: string; day: number; roles: string[]; events: { day: number; text: string }[]; winner?: string | null; hunter?: string; name?: string };
export type Line = { t: string; cue?: boolean };
const say = (t: string): Line => ({ t });
const cue = (t: string): Line => ({ t, cue: true });
const noise = /^(Malam \d+ dimulai|Peran telah|Voting dimulai|Game selesai)/;
export function script(c: NarrCtx): { title: string; lines: Line[] } {
  const has = (r: string) => c.roles.includes(r);
  const L: Line[] = [];
  switch (c.phase) {
    case "lobby":
      L.push(say("Selamat datang di sebuah desa yang tak pernah benar-benar tidur nyenyak."),
        say("Di antara kita ada serigala yang menyamar menjadi warga. Tiap malam mereka berburu. Tiap siang, kalian memutuskan siapa yang dicurigai."),
        say("Pegang HP masing-masing, jangan intip layar orang lain, dan saat malam, tidak ada yang boleh bicara."),
        say("Desa menang bila semua serigala tersingkir. Serigala menang bila jumlah mereka sama dengan sisa warga."),
        cue("Pastikan semua pemain sudah muncul di lobby, lalu atur komposisi dan tekan “Acak & Bagikan Role”."));
      return { title: "Pembukaan", lines: L };
    case "reveal":
      L.push(say("Peran sudah dibagikan. Buka kartumu secara diam-diam, hafalkan kemampuannya, lalu tutup lagi."),
        say("Jangan tunjukkan kartumu kepada siapa pun. Mulai sekarang, kebohongan adalah senjata."),
        cue("Tunggu sampai tanda 👁 menyala untuk semua pemain, lalu tekan “Mulai Malam”."));
      return { title: "Pembagian kartu", lines: L };
    case "night":
      L.push(say(c.day % 2 ? `Malam ${c.day} tiba. Matahari tenggelam dan desa terlelap. Semua orang, hadapkan layar ke dirimu. Tidak ada yang boleh bersuara.` : `Malam ${c.day} turun, dingin dan sunyi. Hadapkan layar ke dirimu dan jangan bersuara.`));
      if (has("wolf")) L.push(say("Para Werewolf, bangunlah. Pilih korban malam ini. Sepakat dalam diam."));
      if (has("seer")) L.push(say("Sang Seer, bukalah mata batinmu. Periksa satu orang yang kau curigai."));
      if (has("doctor")) L.push(say("Sang Doctor, siapa yang akan kau lindungi malam ini?"));
      if (has("witch")) L.push(say("Sang Witch, lihat siapa yang diserang. Pakai ramuanmu, atau simpan untuk malam lain."));
      L.push(say("Siapa pun yang sudah memilih, layarmu akan terkunci. Tetap diam sampai pagi."),
        cue("Bacakan semua peran di atas walau pemerannya sudah mati, supaya tidak ketahuan siapa yang masih hidup. Pantau “Aksi terkunci”, lalu tekan “Tutup Malam & Proses”."));
      return { title: `Malam ${c.day}`, lines: L };
    case "day": {
      const ev = c.events.filter((e) => e.day === c.day && !noise.test(e.text));
      L.push(say("Ayam berkokok. Desa terbangun, dan tidak semua orang menyambut pagi ini."));
      ev.forEach((e) => L.push(say(e.text)));
      if (!ev.length) L.push(say("Entah bagaimana, semua selamat malam ini."));
      L.push(say("Sekarang waktunya bicara. Siapa yang bertingkah mencurigakan? Siapa yang terlalu pendiam?"),
        cue("Pasang timer diskusi (2–5 menit), lalu tekan “Mulai Voting”. Pemain yang sudah mati tidak boleh membocorkan apa pun."));
      return { title: `Pagi hari ${c.day}`, lines: L };
    }
    case "vote":
      L.push(say("Diskusi selesai. Desa harus memilih: siapa yang akan digiring ke tiang gantungan hari ini?"),
        say("Pilih di layarmu. Tidak ada yang melihat pilihanmu, kecuali Game Master."),
        cue("Tunggu “Suara masuk” penuh atau timer habis, lalu tekan “Tutup Voting & Eliminasi”. Seri berarti tidak ada eliminasi."));
      return { title: "Voting", lines: L };
    case "between": {
      const prev = c.events.filter((e) => e.day === c.day - 1);
      let from = 0; prev.forEach((e, i) => { if (/^Voting dimulai/.test(e.text)) from = i + 1; });
      const ev = prev.slice(from).filter((e) => !noise.test(e.text));
      L.push(say("Hasil voting sudah jatuh."));
      ev.forEach((e) => L.push(say(e.text)));
      L.push(say("Senja turun. Bersiaplah. Malam berikutnya akan segera tiba."), cue("Tekan “Mulai Malam” saat semua siap."));
      return { title: "Senja", lines: L };
    }
    case "hunter":
      L.push(say(`${c.hunter || "Sang Hunter"} jatuh, tapi senapannya belum diam. Dengan napas terakhir, ia membidik seseorang…`),
        cue("Tunggu tembakannya. Kalau pemain tidak merespons, gunakan “Lewati tembakan”."));
      return { title: "Sang Hunter", lines: L };
    case "over": {
      const w = c.winner || "";
      L.push(say(w === "villagers" ? "Fajar benar-benar menyingsing. Serigala terakhir telah jatuh. Desa selamat!"
        : w === "werewolves" ? "Desa mendadak sunyi. Tak ada lagi yang cukup banyak untuk melawan. Para serigala menguasai malam."
        : w === "jester" ? "Tawa pecah di tengah alun-alun. Sang Jester menipu seisi desa dan menang!"
        : "Permainan berakhir."),
        say("Buka kartu kalian. Mari lihat siapa yang berbohong sepanjang malam!"),
        cue("Tekan “Main lagi” untuk ronde baru dengan pemain yang sama."));
      return { title: "Akhir permainan", lines: L };
    }
  }
  return { title: "", lines: [] };
}
