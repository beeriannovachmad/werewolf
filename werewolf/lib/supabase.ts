import { createClient } from "@supabase/supabase-js";
// anon key is public by design; security comes from RLS + RPCs (see supabase/migrations)
export const sb = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder",
  { auth: { persistSession: true, autoRefreshToken: true } }
);
export const configured = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export async function ensurePlayerSession() {
  const { data } = await sb.auth.getSession();
  if (data.session) return data.session;
  const r = await sb.auth.signInAnonymously();
  if (r.error) throw r.error;
  return r.data.session;
}
export const errText = (e: any) => ({ room_not_found: "Kode room tidak ditemukan.", room_closed: "Game sudah dimulai/ditutup.", room_full: "Room penuh.", forbidden: "Hanya Game Master yang boleh.", bad_phase: "Fase tidak sesuai.", role_count_mismatch: "Jumlah role harus sama dengan jumlah pemain (min. 4).", need_wolf: "Minimal 1 Werewolf.", dead: "Kamu sudah tereliminasi.", bad_target: "Target tidak valid.", bad_token: "Link pemulihan tidak valid atau sudah diganti GM.", already_in_room: "Perangkat ini sudah terdaftar sebagai pemain lain di room itu.", gm_cannot_play: "Akun GM tidak bisa memakai kursi pemain.", potion_used: "Ramuan itu sudah kamu pakai.", no_victim: "Belum ada korban serigala untuk diselamatkan.", max_one_special: "Maksimal 1 Hunter dan 1 Witch." } as any)[e?.message] || (e?.message?.includes("duplicate key") ? "Sudah terkunci / nickname sudah dipakai." : e?.message || "Terjadi kesalahan.");
