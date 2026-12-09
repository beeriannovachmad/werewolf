"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { sb } from "./supabase";
export function useRoom(code: string, gm: boolean) {
  const [d, setD] = useState<any>({ loading: true });
  const timer = useRef<any>(null);
  const load = useCallback(async () => {
    const { data: s } = await sb.auth.getSession();
    const uid = s.session?.user.id;
    const { data: room } = await sb.from("rooms").select("*").eq("code", code.toUpperCase()).maybeSingle();
    if (!room) return setD({ loading: false, uid, room: null });
    const q = (t: string, o?: string) => sb.from(t).select("*").eq("room_id", room.id).order(o || "id", { ascending: true });
    const [pl, ev, rl, ac, vo] = await Promise.all([q("players", "joined_at"), q("events"), sb.from("player_roles").select("*").eq("room_id", room.id),
      gm ? q("actions") : Promise.resolve({ data: [] }), gm ? q("votes") : Promise.resolve({ data: [] })]);
    const players: any[] = (pl as any).data || [];
    const me = players.find((p) => p.user_id === uid);
    const roles: any = {}; ((rl as any).data || []).forEach((r: any) => (roles[r.player_id] = r));
    const tokens: Record<string, string> = {};
    ((await sb.from("player_tokens").select("player_id,token").eq("room_id", room.id)).data || []).forEach((t: any) => (tokens[t.player_id] = t.token));
    let acted = false, team: string[] = [], witch: any = null;
    if (!gm && me) {
      acted = !!(await sb.rpc("has_acted", { p_room: room.id })).data;
      if (roles[me.id]?.role === "wolf") team = ((await sb.rpc("wolf_team", { p_room: room.id })).data || []).map((x: any) => x.nickname);
    }
    if (!gm && me && roles[me.id]?.role === "witch" && room.phase === "night") witch = ((await sb.rpc("witch_view", { p_room: room.id })).data || [])[0] || null;
    setD({ loading: false, uid, room, players, me, roles, witch, tokens, events: (ev as any).data || [], actions: (ac as any).data || [], votes: (vo as any).data || [], acted, team });
  }, [code, gm]);
  const soon = useCallback(() => { clearTimeout(timer.current); timer.current = setTimeout(load, 250); }, [load]);
  useEffect(() => {
    load();
    const ch = sb.channel("room-" + code + Math.random()).on("postgres_changes", { event: "*", schema: "public" }, soon).subscribe();
    const iv = setInterval(load, 5000); // fallback if realtime drops (reconnect-safe)
    return () => { clearInterval(iv); clearTimeout(timer.current); sb.removeChannel(ch); };
  }, [load, soon, code]);
  return { d, reload: load };
}
