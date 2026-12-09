export type RoleKey = "wolf" | "seer" | "doctor" | "villager" | "jester";
export const ROLES: Record<RoleKey, { name: string; emoji: string; team: string; desc: string; ability: string; win: string; night?: string; prompt?: string; color: string }> = {
  wolf: { color: "#c0392b", name: "Werewolf", emoji: "🐺", team: "Werewolf", desc: "Pemburu yang menyamar di antara warga desa.", ability: "Tiap malam, sepakati satu korban bersama sesama serigala (suara terbanyak; seri dipilih acak).", win: "Menang bila jumlah serigala sama dengan atau lebih banyak dari pemain lain yang hidup.", night: "kill", prompt: "Pilih korban malam ini" },
  seer: { color: "#8e6bd8", name: "Seer", emoji: "🔮", team: "Villager", desc: "Peramal yang bisa melihat kebenaran.", ability: "Tiap malam periksa satu pemain: serigala atau bukan. Hasil muncul di kartumu setelah malam diproses.", win: "Menang bersama desa saat semua serigala tereliminasi.", night: "check", prompt: "Periksa siapa?" },
  doctor: { color: "#2e9e6b", name: "Doctor", emoji: "⚕️", team: "Villager", desc: "Tabib desa yang melindungi sesama.", ability: "Tiap malam lindungi satu pemain (boleh dirimu) dari serangan serigala.", win: "Menang bersama desa saat semua serigala tereliminasi.", night: "protect", prompt: "Lindungi siapa?" },
  villager: { color: "#c9a24b", name: "Villager", emoji: "🧑‍🌾", team: "Villager", desc: "Warga biasa dengan insting tajam.", ability: "Tidak ada kemampuan malam. Diskusi dan voting untuk mencari serigala.", win: "Menang bersama desa saat semua serigala tereliminasi." },
  jester: { color: "#d4651e", name: "Jester", emoji: "🃏", team: "Netral", desc: "Badut yang ingin dibenci seisi desa.", ability: "Tidak ada kemampuan malam. Yakinkan desa untuk memilihmu.", win: "Menang sendirian jika tereliminasi lewat voting siang." },
};
export const ROLE_KEYS = Object.keys(ROLES) as RoleKey[];
export type Counts = Record<RoleKey, number>;
export function preset(mode: "beginner" | "classic" | "advanced", n: number): Counts {
  const wolf = Math.max(1, Math.floor(n / 4));
  const c: Counts = { wolf, seer: 1, doctor: 0, villager: 0, jester: 0 };
  if (mode !== "beginner" && n >= 5) c.doctor = 1;
  if (mode === "advanced" && n >= 6) c.jester = 1;
  c.villager = Math.max(0, n - wolf - c.seer - c.doctor - c.jester);
  return c;
}
export const toArray = (c: Counts) => ROLE_KEYS.flatMap((k) => Array(c[k]).fill(k));
