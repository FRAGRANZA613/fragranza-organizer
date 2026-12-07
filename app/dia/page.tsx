// /dia — Smart Calendar. Carga el calendario guardado de quien entra, más
// los seguimientos del Pipeline y los pendientes de Enfoque que tienen fecha,
// para que aparezcan solos en "Por agendar" el día que tocan.
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { supabaseServer } from "@/lib/supabase/server";
import { DayPlanner, type ExternalTask } from "@/components/DayPlanner";

export const dynamic = "force-dynamic";

/** Cuánto tiempo apartar según cómo se hace el pendiente. */
const DUR: Record<string, number> = { llamada: 15, email: 15, whatsapp: 15, fisico: 60 };
/** Color del bloque según la categoría de Enfoque. */
const TYPE: Record<string, string> = {
  cerrar: "pipeline", seguimiento: "pipeline", distribuidor: "pipeline", vip: "pipeline",
  cobrar: "admin", operativo: "admin",
};
/** Los pendientes que se hacen por email van con su propio color. */
const BY_ACTION: Record<string, string> = {
  email: "email",
};

export default async function DiaPage() {
  const supabase = supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [{ data }, { data: deals }, { data: items }] = await Promise.all([
    supabase.from("planner_state").select("data, ics_token").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("deals")
      .select("id, contact, company, next_step, follow_up_on, stage")
      .not("follow_up_on", "is", null)
      .not("stage", "in", "(ganado,perdido)"),
    supabase
      .from("items")
      .select("id, title, notes, status, due, focus_on, category, action_type")
      .neq("status", "done"),
  ]);

  const external: ExternalTask[] = [
    ...(deals ?? []).map((d) => ({
      id: `deal:${d.id}`,
      src: "deal" as const,
      title: `Seguimiento: ${d.company || d.contact}`,
      notes: d.next_step ?? "",
      type: "pipeline",
      date: String(d.follow_up_on).slice(0, 10),
      dur: 30,
    })),
    ...(items ?? [])
      .filter((i) => (i.focus_on || i.due) && i.category !== "algun_dia")
      .map((i) => ({
        id: `item:${i.id}`,
        src: "item" as const,
        title: i.title,
        notes: i.notes ?? "",
        type: BY_ACTION[i.action_type] ?? TYPE[i.category] ?? "enfoque",
        date: i.focus_on
          ? String(i.focus_on).slice(0, 10)
          : new Date(i.due as string).toLocaleDateString("en-CA", { timeZone: "America/New_York" }),
        dur: DUR[i.action_type] ?? 30,
      })),
  ];

  // Enlace privado para suscribir el calendario en el iPhone. Si la persona
  // nunca guardó nada, se crea su registro para que tenga token desde ya.
  let token = data?.ics_token as string | undefined;
  if (!token) {
    const { data: row } = await supabase
      .from("planner_state")
      .upsert({ user_id: user.id, data: { ev: [], inbox: [], top3: {}, notes: {} } })
      .select("ics_token")
      .maybeSingle();
    token = row?.ics_token;
  }
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "fragranza-organizer.vercel.app";
  const icsUrl = token ? `https://${host}/api/ics/${token}` : "";

  return (
    <DayPlanner
      userId={user.id}
      initial={data?.data ?? null}
      external={external}
      icsUrl={icsUrl}
    />
  );
}
