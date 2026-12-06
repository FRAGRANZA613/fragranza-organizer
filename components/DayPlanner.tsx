"use client";

// Mi día — calendario personal: día, semana, mes y año, timer, avisos,
// plantillas y "agregar escribiendo". El dibujo y la lógica viven en
// day-planner/engine.js; aquí solo se monta y se guarda en Supabase.

import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { MARKUP } from "@/components/day-planner/markup";
import { startPlanner } from "@/components/day-planner/engine";
import "@/components/day-planner/planner.css";

interface Props {
  userId: string;
  initial: unknown;
}

export function DayPlanner({ userId, initial }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const supabase = supabaseBrowser();
    root.innerHTML = MARKUP;
    const stop = startPlanner(root, {
      initial,
      save: async (data: unknown) => {
        const { error: e } = await supabase
          .from("planner_state")
          .upsert({ user_id: userId, data, updated_at: new Date().toISOString() });
        setError(e ? "No se pudo guardar. Revisa tu conexión." : "");
      },
    });
    return () => {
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
