export type RoleKey = "wolf" | "seer" | "doctor" | "villager" | "jester" | "witch" | "hunter";
export const ROLES: Record<RoleKey, { name: string; emoji: string; team: string; desc: string; ability: string; win: string; night?: string; prompt?: string; color: string }> = {
  wolf: { color: "#c0392b", name: "Werewolf", emoji: "🐺", team: "Werewolf", desc: "Pemburu yang menyamar di antara warga desa.", ability: "Tiap malam, sepakati satu korban bersama sesama serigala (suara terbanyak; seri dipilih acak).", win: "Menang bila jumlah serigala sama dengan atau lebih banyak dari pemain lain yang hidup.", night: "kill", prompt: "Pilih korban malam ini" },
  seer: { color: "#8e6bd8", name: "Seer", emoji: "🔮", team: "Villager", desc: "Peramal yang bisa melihat kebenaran.", ability: "Tiap malam periksa satu pemain: serigala atau bukan. Hasil muncul di kartumu setelah malam diproses.", win: "Menang bersama desa saat semua serigala tereliminasi.", night: "check", prompt: "Periksa siapa?" },
  doctor: { color: "#2e9e6b", name: "Doctor", emoji: "⚕️", team: "Villager", desc: "Tabib desa yang melindungi sesama.", ability: "Tiap malam lindungi satu pemain (boleh dirimu) dari serangan serigala.", win: "Menang bersama desa saat semua serigala tereliminasi.", night: "protect", prompt: "Lindungi siapa?" },
  villager: { color: "#c9a24b", name: "Villager", emoji: "🧑‍🌾", team: "Villager", desc: "Warga biasa dengan insting tajam.", ability: "Tidak ada kemampuan malam. Diskusi dan voting untuk mencari serigala.", win: "Menang bersama desa saat semua serigala tereliminasi." },
  witch: { color: "#b04fc4", name: "Witch", emoji: "🧪", team: "Villager", desc: "Penyihir tua dengan dua ramuan terlarang.", ability: "Kamu punya 1 ramuan penyembuh (menyelamatkan korban serigala malam itu) dan 1 racun (membunuh pemain pilihanmu). Masing-masing sekali per game, dan maksimal satu ramuan per malam. Kamu melihat siapa yang diserang.", win: "Menang bersama desa saat semua serigala tereliminasi." },
  hunter: { color: "#e0a030", name: "Hunter", emoji: "🏹", team: "Villager", desc: "Pemburu yang tak mau mati sendirian.", ability: "Saat kamu tereliminasi (malam atau voting), kamu langsung menembak satu pemain hidup pilihanmu.", win: "Menang bersama desa saat semua serigala tereliminasi." },
  jester: { color: "#d4651e", name: "Jester", emoji: "🃏", team: "Netral", desc: "Badut yang ingin dibenci seisi desa.", ability: "Tidak ada kemampuan malam. Yakinkan desa untuk memilihmu.", win: "Menang sendirian jika tereliminasi lewat voting siang." },
};
export const ROLE_KEYS = Object.keys(ROLES) as RoleKey[];
export type Counts = Record<RoleKey, number>;
export function preset(mode: "beginner" | "classic" | "advanced", n: number): Counts {
  const wolf = Math.max(1, Math.floor(n / 4));
  const c: Counts = { wolf, seer: 1, doctor: 0, villager: 0, jester: 0, witch: 0, hunter: 0 };
  if (mode !== "beginner" && n >= 5) c.doctor = 1;
  if (mode === "advanced") { if (n >= 6) c.hunter = 1; if (n >= 7) c.witch = 1; if (n >= 8) c.jester = 1; }
  c.villager = Math.max(0, n - wolf - c.seer - c.doctor - c.jester - c.witch - c.hunter);
  return c;
}
export const toArray = (c: Counts) => ROLE_KEYS.flatMap((k) => Array(c[k]).fill(k));
