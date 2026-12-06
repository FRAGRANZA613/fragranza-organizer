// /dia — Mi día. Carga el calendario guardado de quien entra y se lo pasa
// al componente, que se encarga de todo lo demás.
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { DayPlanner } from "@/components/DayPlanner";

export const dynamic = "force-dynamic";

export default async function DiaPage() {
  const supabase = supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data } = await supabase
    .from("planner_state")
    .select("data")
    .eq("user_id", user.id)
    .maybeSingle();

  return <DayPlanner userId={user.id} initial={data?.data ?? null} />;
}
