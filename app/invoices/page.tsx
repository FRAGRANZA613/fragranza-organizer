// Invoices — server component. Admins only: everyone else is sent back to
// Home. Reuses the Organizer in "invoices" mode, so the screen is the same
// one that used to be a tab on Home.
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { Organizer } from "@/components/Organizer";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  const supabase = supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: members } = await supabase
    .from("profiles")
    .select("id, email, display_name, active, is_admin")
    .order("email", { ascending: true });

  const isAdmin = (members ?? []).find((m) => m.id === user.id)?.is_admin === true;
  if (!isAdmin) redirect("/");

  const { data: invoices } = await supabase
    .from("invoices")
    .select("*")
    .order("due_date", { ascending: true, nullsFirst: false });

  return (
    <Organizer
      mode="invoices"
      initialItems={[]}
      initialMembers={members ?? []}
      initialInvoices={invoices ?? []}
      currentUser={{ id: user.id, email: user.email ?? "" }}
    />
  );
}
