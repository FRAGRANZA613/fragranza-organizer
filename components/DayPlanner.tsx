"use client";

// Smart Calendar — calendario personal: día, semana, mes y año, timer,
// avisos, plantillas y "agregar escribiendo". Recibe los seguimientos del
// Pipeline y los pendientes de Enfoque como "external". El dibujo y la lógica viven en
// day-planner/engine.js; aquí solo se monta y se guarda en Supabase.

import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { MARKUP } from "@/components/day-planner/markup";
import { startPlanner } from "@/components/day-planner/engine";
import "@/components/day-planner/planner.css";

export interface ExternalTask {
  id: string;
  src: "deal" | "item";
  title: string;
  notes: string;
  type: string;
  date: string;
  dur: number;
}

interface Props {
  userId: string;
  initial: unknown;
  external: ExternalTask[];
  icsUrl: string;
}

export function DayPlanner({ userId, initial, external, icsUrl }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const supabase = supabaseBrowser();
    root.innerHTML = MARKUP;
    // Lo último que este equipo guardó o recibió, para no recargar ecos propios.
    let last = JSON.stringify(initial ?? null);
    const stop = startPlanner(root, {
      initial,
      external,
      icsUrl,
      // Hecho en el calendario = hecho en Enfoque.
      onDone: async (ext: string) => {
        if (!ext.startsWith("item:")) return;
        await supabase.from("items").update({ status: "done" }).eq("id", ext.slice(5));
      },
      save: async (data: unknown) => {
        last = JSON.stringify(data);
        const { error: e } = await supabase
          .from("planner_state")
          .upsert({ user_id: userId, data, updated_at: new Date().toISOString() });
        setError(e ? "No se pudo guardar. Revisa tu conexión." : "");
      },
    });

    // Mantener al día con lo que se cambia en otro equipo (tablet, teléfono).
    const apply = (data: unknown) => {
      const j = JSON.stringify(data ?? null);
      if (j === last) return;
      if (stop.replace(data)) last = j;
    };
    const pull = async () => {
      const { data } = await supabase
        .from("planner_state")
        .select("data")
        .eq("user_id", userId)
        .maybeSingle();
      if (data) apply(data.data);
    };
    const channel = supabase
      .channel(`planner-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "planner_state", filter: `user_id=eq.${userId}` },
        (p) => apply((p.new as { data?: unknown })?.data)
      )
      .subscribe();
    const onShow = () => {
      if (document.visibilityState === "visible") pull();
    };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    const poll = setInterval(pull, 30000);

    return () => {
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
      supabase.removeChannel(channel);
      stop();
      root.innerHTML = "";
    };
    // Se monta una sola vez; después el motor es dueño del estado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {error && (
        <div className="fixed left-1/2 top-16 z-[70] -translate-x-1/2 rounded-lg bg-red-600 px-4 py-2 text-sm text-white">
          {error}
        </div>
      )}
      <div ref={ref} className="mdp" />
    </>
  );
}
