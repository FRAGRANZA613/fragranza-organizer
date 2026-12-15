"use client";

// Main organizer surface. Mirrors the standalone HTML version
// (list + calendar views, type/priority/status, assignee, filters)
// but persists everything through Supabase and syncs live across teammates.

import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { LogoSvg } from "@/components/LogoSvg";

type ItemType = "task" | "meeting" | "todo";
type Priority = "high" | "medium" | "low";
type Status = "not-started" | "in-progress" | "blocked" | "done";

export interface Item {
  id: string;
  title: string;
  type: ItemType;
  priority: Priority;
  status: Status;
  hours: number | null;
  due: string | null; // ISO timestamp
  notes: string | null;
  assignee: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  email: string;
  display_name: string | null;
  /** false = le quitamos el acceso; sigue apareciendo en el historial. */
  active: boolean;
  /** Puede quitar y devolver accesos. */
  is_admin: boolean;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  company_id: string;
  amount_due: number;
  due_date: string | null; // YYYY-MM-DD
  contact: string; // legacy free-text contact
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  notes: string | null;
  paid: boolean;
  paid_at: string | null;
  assigned_to: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

interface Props {
  initialItems: Item[];
  initialMembers: Member[];
  initialInvoices: Invoice[];
  currentUser: { id: string; email: string };
  /**
   * "items" is Home: tasks and calendar. "invoices" is the Invoices page,
   * which shows only the invoices view. They are separate pages so invoices
   * never sit one tap away from the shared task list.
   */
  mode?: "items" | "invoices";
}

const TYPE_LABEL: Record<ItemType, string> = {
  task: "Task",
  meeting: "Meeting",
  todo: "To-do",
};

const PRIORITY_LABEL: Record<Priority, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

const STATUS_LABEL: Record<Status, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  blocked: "Blocked",
  done: "Done",
};

const PRIORITY_BADGE: Record<Priority, string> = {
  high: "bg-red-100 text-red-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-emerald-100 text-emerald-700",
};

const STATUS_BADGE: Record<Status, string> = {
  "not-started": "bg-gray-100 text-gray-700",
  "in-progress": "bg-blue-100 text-blue-700",
  blocked: "bg-rose-100 text-rose-700",
  done: "bg-emerald-100 text-emerald-700",
};

const TYPE_BADGE: Record<ItemType, string> = {
  task: "bg-indigo-100 text-indigo-700",
  meeting: "bg-purple-100 text-purple-700",
  todo: "bg-slate-100 text-slate-700",
};

function memberLabel(m: Member | undefined) {
  if (!m) return "Unassigned";
  return m.display_name && m.display_name.trim() ? m.display_name : m.email;
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function addMonths(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
function ymd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function Organizer({
  initialItems,
  initialMembers,
  initialInvoices,
  currentUser,
  mode = "items",
}: Props) {
  const supabase = supabaseBrowser();

  const [items, setItems] = useState<Item[]>(initialItems);
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices);

  const [view, setView] = useState<"list" | "calendar" | "invoices">(
    mode === "invoices" ? "invoices" : "list"
  );

  // Invoice form state
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [editInvoiceId, setEditInvoiceId] = useState<string | null>(null);
  const [invFilter, setInvFilter] = useState<"overdue" | "open" | "paid" | "all">("overdue");
  const [iNumber, setINumber] = useState("");
  const [iCompany, setICompany] = useState("");
  const [iAmount, setIAmount] = useState("");
  const [iDue, setIDue] = useState("");
  const [iContactName, setIContactName] = useState("");
  const [iContactPhone, setIContactPhone] = useState("");
  const [iContactEmail, setIContactEmail] = useState("");
  const [iNotes, setINotes] = useState("");
  const [iAssignee, setIAssignee] = useState<string>(currentUser.id);
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [filterType, setFilterType] = useState<"all" | ItemType>("all");
  const [filterPriority, setFilterPriority] = useState<"all" | Priority>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | Status>("all");
  const [filterAssignee, setFilterAssignee] = useState<"all" | "me" | string>("all");

  const [calCursor, setCalCursor] = useState<Date>(startOfMonth(new Date()));

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [showMembers, setShowMembers] = useState(false);

  // The team modal is opened from the drawer in AppMenu, which lives
  // outside this component.
  useEffect(() => {
    const onTeam = () => setShowMembers(true);
    window.addEventListener("fragranza:team", onTeam);
    return () => window.removeEventListener("fragranza:team", onTeam);
  }, []);

  // Form state
  const [fTitle, setFTitle] = useState("");
  const [fType, setFType] = useState<ItemType>("task");
  const [fPriority, setFPriority] = useState<Priority>("medium");
  const [fStatus, setFStatus] = useState<Status>("not-started");
  const [fHours, setFHours] = useState<string>("");
  const [fDue, setFDue] = useState<string>("");
  const [fAssignee, setFAssignee] = useState<string>("");
  const [fNotes, setFNotes] = useState<string>("");
  const [saving, setSaving] = useState(false);

  // Member-invite state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteStatus, setInviteStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [inviteMsg, setInviteMsg] = useState("");

  // ---------------------- Acceso del equipo ----------------------
  const isAdmin =
    members.find((m) => m.id === currentUser.id)?.is_admin === true;
  const [accessBusy, setAccessBusy] = useState<string | null>(null);
  const [accessMsg, setAccessMsg] = useState("");

  async function setAccess(m: Member, active: boolean) {
    const verb = active ? "devolver el acceso a" : "quitar el acceso a";
    if (!window.confirm(`¿Seguro que quieres ${verb} ${m.email}?`)) return;
    setAccessBusy(m.id);
    setAccessMsg("");
    try {
      const res = await fetch("/api/team/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: m.id, active }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error ?? "No se pudo guardar");
      setMembers((prev) =>
        prev.map((p) => (p.id === m.id ? { ...p, active } : p))
      );
      setAccessMsg(
        active
          ? `${m.email} vuelve a tener acceso.`
          : `${m.email} ya no puede entrar.`
      );
    } catch (err) {
      setAccessMsg(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setAccessBusy(null);
    }
  }

  // ---------------------- Realtime subscription ----------------------
  useEffect(() => {
    const channel = supabase
      .channel("workspace")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "items" },
        (payload) => {
          setItems((prev) => {
            if (payload.eventType === "INSERT") {
              const next = payload.new as Item;
              if (prev.some((i) => i.id === next.id)) return prev;
              return [...prev, next];
            }
            if (payload.eventType === "UPDATE") {
              const next = payload.new as Item;
              return prev.map((i) => (i.id === next.id ? next : i));
            }
            if (payload.eventType === "DELETE") {
              const old = payload.old as { id: string };
              return prev.filter((i) => i.id !== old.id);
            }
            return prev;
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        (payload) => {
          setMembers((prev) => {
            if (payload.eventType === "INSERT") {
              const next = payload.new as Member;
              if (prev.some((p) => p.id === next.id)) return prev;
              return [...prev, next];
            }
            if (payload.eventType === "UPDATE") {
              const next = payload.new as Member;
              return prev.map((p) => (p.id === next.id ? next : p));
            }
            if (payload.eventType === "DELETE") {
              const old = payload.old as { id: string };
              return prev.filter((p) => p.id !== old.id);
            }
            return prev;
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "invoices" },
        (payload) => {
          setInvoices((prev) => {
            if (payload.eventType === "INSERT") {
              const next = payload.new as Invoice;
              if (prev.some((i) => i.id === next.id)) return prev;
              return [...prev, next];
            }
            if (payload.eventType === "UPDATE") {
              const next = payload.new as Invoice;
              return prev.map((i) => (i.id === next.id ? next : i));
            }
            if (payload.eventType === "DELETE") {
              const old = payload.old as { id: string };
              return prev.filter((i) => i.id !== old.id);
            }
            return prev;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  // ---------------------- Filtering ----------------------
  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (filterType !== "all" && i.type !== filterType) return false;
      if (filterPriority !== "all" && i.priority !== filterPriority) return false;
      if (filterStatus !== "all" && i.status !== filterStatus) return false;
      if (filterAssignee === "me" && i.assignee !== currentUser.id) return false;
      if (
        filterAssignee !== "all" &&
        filterAssignee !== "me" &&
        i.assignee !== filterAssignee
      )
        return false;
      return true;
    });
  }, [items, filterType, filterPriority, filterStatus, filterAssignee, currentUser.id]);

  const stats = useMemo(() => {
    const total = items.length;
    const open = items.filter((i) => i.status !== "done").length;
    const overdue = items.filter(
      (i) => i.status !== "done" && i.due && new Date(i.due) < new Date()
    ).length;
    const totalHours = items.reduce((s, i) => s + (i.hours ?? 0), 0);
    return { total, open, overdue, totalHours };
  }, [items]);

  // ---------------------- Form handlers ----------------------
  function openNew() {
    setEditId(null);
    setFTitle("");
    setFType("task");
    setFPriority("medium");
    setFStatus("not-started");
    setFHours("");
    setFDue("");
    setFAssignee(currentUser.id);
    setFNotes("");
    setShowForm(true);
  }

  function openEdit(it: Item) {
    setEditId(it.id);
    setFTitle(it.title);
    setFType(it.type);
    setFPriority(it.priority);
    setFStatus(it.status);
    setFHours(it.hours == null ? "" : String(it.hours));
    setFDue(it.due ? it.due.slice(0, 16) : "");
    setFAssignee(it.assignee ?? "");
    setFNotes(it.notes ?? "");
    setShowForm(true);
  }

  async function saveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!fTitle.trim()) return;
    setSaving(true);
    const payload = {
      title: fTitle.trim(),
      type: fType,
      priority: fPriority,
      status: fStatus,
      hours: fHours === "" ? null : Number(fHours),
      due: fDue ? new Date(fDue).toISOString() : null,
      notes: fNotes.trim() || null,
      assignee: fAssignee || null,
    };
    if (editId) {
      const { error } = await supabase.from("items").update(payload).eq("id", editId);
      if (error) alert(error.message);
    } else {
      const { error } = await supabase
        .from("items")
        .insert({ ...payload, created_by: currentUser.id });
      if (error) alert(error.message);
    }
    setSaving(false);
    setShowForm(false);
  }

  async function deleteItem(id: string) {
    if (!confirm("Delete this item?")) return;
    const { error } = await supabase.from("items").delete().eq("id", id);
    if (error) alert(error.message);
  }

  async function quickStatus(id: string, status: Status) {
    const { error } = await supabase.from("items").update({ status }).eq("id", id);
    if (error) alert(error.message);
  }

  // ---------------------- Invoice CRUD ----------------------
  function resetInvoiceForm() {
    setEditInvoiceId(null);
    setINumber("");
    setICompany("");
    setIAmount("");
    setIDue("");
    setIContactName("");
    setIContactPhone("");
    setIContactEmail("");
    setINotes("");
    setIAssignee(currentUser.id);
  }

  function openNewInvoice() {
    resetInvoiceForm();
    setShowInvoiceForm(true);
  }

  function openEditInvoice(inv: Invoice) {
    setEditInvoiceId(inv.id);
    setINumber(inv.invoice_number ?? "");
    setICompany(inv.company_id ?? "");
    setIAmount(inv.amount_due != null ? String(inv.amount_due) : "");
    setIDue(inv.due_date ?? "");
    // Fall back to legacy `contact` text on the name field if the new ones are blank.
    setIContactName(inv.contact_name || (inv.contact_phone || inv.contact_email ? "" : inv.contact ?? ""));
    setIContactPhone(inv.contact_phone ?? "");
    setIContactEmail(inv.contact_email ?? "");
    setINotes(inv.notes ?? "");
    setIAssignee(inv.assigned_to ?? currentUser.id);
    setShowInvoiceForm(true);
  }

  async function saveInvoice(e: React.FormEvent) {
    e.preventDefault();
    setSavingInvoice(true);
    const amountNum = Number(iAmount);
    const payload = {
      invoice_number: iNumber.trim(),
      company_id: iCompany.trim(),
      amount_due: Number.isFinite(amountNum) ? amountNum : 0,
      due_date: iDue || null,
      contact_name: iContactName.trim(),
      contact_phone: iContactPhone.trim(),
      contact_email: iContactEmail.trim(),
      // Keep the legacy contact column in sync for any UI that still reads it.
      contact: iContactName.trim(),
      notes: iNotes.trim() || null,
      assigned_to: iAssignee || currentUser.id,
    };
    if (editInvoiceId) {
      const { error } = await supabase
        .from("invoices")
        .update(payload)
        .eq("id", editInvoiceId);
      setSavingInvoice(false);
      if (error) {
        alert(error.message);
        return;
      }
    } else {
      const { data, error } = await supabase
        .from("invoices")
        .insert({ ...payload, created_by: currentUser.id })
        .select()
        .single();
      setSavingInvoice(false);
      if (error) {
        alert(error.message);
        return;
      }
      if (data) setInvoices((prev) => [...prev, data as Invoice]);
    }
    setShowInvoiceForm(false);
    resetInvoiceForm();
  }

  async function deleteInvoice(id: string) {
    if (!confirm("Delete this invoice?")) return;
    const { error } = await supabase.from("invoices").delete().eq("id", id);
    if (error) alert(error.message);
  }

  async function togglePaid(inv: Invoice) {
    const next = !inv.paid;
    const { error } = await supabase
      .from("invoices")
      .update({ paid: next, paid_at: next ? new Date().toISOString() : null })
      .eq("id", inv.id);
    if (error) alert(error.message);
  }

  // ---------------------- Member invite ----------------------
  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviteStatus("sending");
    setInviteMsg("");
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      (typeof window !== "undefined" ? window.location.origin : "");
    const { error } = await supabase.auth.signInWithOtp({
      email: inviteEmail.trim(),
      options: { emailRedirectTo: `${siteUrl}/auth/confirm` },
    });
    if (error) {
      setInviteStatus("error");
      setInviteMsg(error.message);
      return;
    }
    setInviteStatus("sent");
    setInviteMsg(`Invite sent to ${inviteEmail.trim()}.`);
    setInviteEmail("");
    setInviteName("");
    setTimeout(() => setInviteStatus("idle"), 4000);
  }

  // ---------------------- Calendar grid ----------------------
  const calendarCells = useMemo(() => {
    const first = startOfMonth(calCursor);
    const startDow = first.getDay(); // 0..6 (Sun)
    const lastDay = new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 0).getDate();

    const cells: { date: Date | null; items: Item[] }[] = [];
    for (let i = 0; i < startDow; i++) cells.push({ date: null, items: [] });
    for (let d = 1; d <= lastDay; d++) {
      const date = new Date(calCursor.getFullYear(), calCursor.getMonth(), d);
      const key = ymd(date);
      const dayItems = items.filter((i) => i.due && ymd(new Date(i.due)) === key);
      cells.push({ date, items: dayItems });
    }
    while (cells.length % 7 !== 0) cells.push({ date: null, items: [] });
    return cells;
  }, [calCursor, items]);

  const monthLabel = calCursor.toLocaleString(undefined, {
    month: "long",
    year: "numeric",
  });

  // ---------------------- Render ----------------------
  return (
    <div className="min-h-screen bg-bg">
      
      <main className="max-w-6xl mx-auto px-6 py-8">
        {mode === "items" && (
        <>
        {/* Stat strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total", value: stats.total },
            { label: "Open", value: stats.open },
            { label: "Overdue", value: stats.overdue },
            { label: "Total hrs", value: stats.totalHours },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-white border border-border rounded-xl p-4"
            >
              <div className="text-xs uppercase text-gray-500 tracking-wide">
                {s.label}
              </div>
              <div className="text-2xl font-semibold text-ink mt-1">{s.value}</div>
            </div>
          ))}
        </section>

        {/* Toolbar */}
        <section className="flex flex-wrap items-center gap-2 mb-4">
          <div className="inline-flex bg-white border border-border rounded-lg overflow-hidden">
            <button
              onClick={() => setView("list")}
              className={`px-4 py-2 text-sm ${
                view === "list" ? "bg-accent text-white" : "text-ink hover:bg-gray-50"
              }`}
            >
              List
            </button>
            <button
              onClick={() => setView("calendar")}
              className={`px-4 py-2 text-sm ${
                view === "calendar" ? "bg-accent text-white" : "text-ink hover:bg-gray-50"
              }`}
            >
              Calendar
            </button>
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as "all" | ItemType)}
            className="bg-white border border-border rounded-lg px-3 py-2 text-sm"
          >
            <option value="all">All types</option>
            <option value="task">Tasks</option>
            <option value="meeting">Meetings</option>
            <option value="todo">To-dos</option>
          </select>
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value as "all" | Priority)}
            className="bg-white border border-border rounded-lg px-3 py-2 text-sm"
          >
            <option value="all">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as "all" | Status)}
            className="bg-white border border-border rounded-lg px-3 py-2 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="not-started">Not started</option>
            <option value="in-progress">In progress</option>
            <option value="blocked">Blocked</option>
            <option value="done">Done</option>
          </select>
          <select
            value={filterAssignee}
            onChange={(e) => setFilterAssignee(e.target.value)}
            className="bg-white border border-border rounded-lg px-3 py-2 text-sm"
          >
            <option value="all">Anyone</option>
            <option value="me">Assigned to me</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {memberLabel(m)}
              </option>
            ))}
          </select>

          <div className="flex-1" />
          <button
            onClick={openNew}
            className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-dark text-white font-semibold text-sm"
          >
            + New item
          </button>
        </section>
        </>
        )}

        {/* List view */}
        {view === "list" && (
          <section className="bg-white border border-border rounded-xl overflow-hidden">
            {filtered.length === 0 ? (
              <div className="text-center py-16 text-gray-500">
                Nothing here yet — click <span className="font-semibold">+ New item</span> to add one.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {filtered
                  .slice()
                  .sort((a, b) => {
                    const ad = a.due ? new Date(a.due).getTime() : Infinity;
                    const bd = b.due ? new Date(b.due).getTime() : Infinity;
                    return ad - bd;
                  })
                  .map((it) => {
                    const member = members.find((m) => m.id === it.assignee);
                    const overdue =
                      it.status !== "done" &&
                      it.due &&
                      new Date(it.due) < new Date();
                    return (
                      <li
                        key={it.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-gray-50"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_BADGE[it.type]}`}
                            >
                              {TYPE_LABEL[it.type]}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${PRIORITY_BADGE[it.priority]}`}
                            >
                              {PRIORITY_LABEL[it.priority]}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_BADGE[it.status]}`}
                            >
                              {STATUS_LABEL[it.status]}
                            </span>
                            <span
                              className={`font-medium text-ink truncate ${it.status === "done" ? "line-through text-gray-400" : ""}`}
                            >
                              {it.title}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                            {it.due && (
                              <span className={overdue ? "text-red-600 font-medium" : ""}>
                                Due {new Date(it.due).toLocaleString(undefined, {
                                  month: "short",
                                  day: "numeric",
                                  hour: "numeric",
                                  minute: "2-digit",
                                })}
                                {overdue ? " (overdue)" : ""}
                              </span>
                            )}
                            {it.hours != null && <span>{it.hours} h</span>}
                            <span>· {memberLabel(member)}</span>
                          </div>
                          {it.notes && (
                            <div className="text-sm text-gray-600 mt-1 whitespace-pre-line">
                              {it.notes}
                            </div>
                          )}
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <select
                            value={it.status}
                            onChange={(e) => quickStatus(it.id, e.target.value as Status)}
                            className="text-xs bg-white border border-border rounded-lg px-2 py-1.5"
                          >
                            <option value="not-started">Not started</option>
                            <option value="in-progress">In progress</option>
                            <option value="blocked">Blocked</option>
                            <option value="done">Done</option>
                          </select>
                          <button
                            onClick={() => openEdit(it)}
                            className="text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-gray-50"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => deleteItem(it.id)}
                            className="text-xs px-3 py-1.5 rounded-lg border border-border text-red-600 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </li>
                    );
                  })}
              </ul>
            )}
          </section>
        )}

        {/* Calendar view */}
        {view === "calendar" && (
          <section className="bg-white border border-border rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <button
                onClick={() => setCalCursor(addMonths(calCursor, -1))}
                className="px-3 py-1.5 rounded-lg border border-border hover:bg-gray-50 text-sm"
              >
                ‹
              </button>
              <div className="font-semibold text-ink">{monthLabel}</div>
              <button
                onClick={() => setCalCursor(addMonths(calCursor, 1))}
                className="px-3 py-1.5 rounded-lg border border-border hover:bg-gray-50 text-sm"
              >
                ›
              </button>
            </div>
            <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden text-xs">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div
                  key={d}
                  className="bg-gray-50 px-2 py-1 text-gray-500 font-medium text-center"
                >
                  {d}
                </div>
              ))}
              {calendarCells.map((c, idx) => (
                <div
                  key={idx}
                  className={`bg-white min-h-[90px] p-1.5 ${c.date ? "" : "bg-gray-50"}`}
                >
                  {c.date && (
                    <>
                      <div className="text-[11px] text-gray-500 mb-1">
                        {c.date.getDate()}
                      </div>
                      <div className="space-y-1">
                        {c.items.slice(0, 3).map((it) => (
                          <button
                            key={it.id}
                            onClick={() => openEdit(it)}
                            className={`block w-full text-left text-[11px] px-1.5 py-0.5 rounded truncate ${PRIORITY_BADGE[it.priority]} ${it.status === "done" ? "line-through opacity-60" : ""}`}
                            title={it.title}
                          >
                            {it.title}
                          </button>
                        ))}
                        {c.items.length > 3 && (
                          <div className="text-[10px] text-gray-400 px-1">
                            +{c.items.length - 3} more
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Invoices view */}
        {view === "invoices" && (
          <section className="bg-white border border-border rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-ink">Invoices</h2>
                <div className="inline-flex bg-white border border-border rounded-lg overflow-hidden text-xs">
                  {(["overdue", "open", "paid", "all"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setInvFilter(f)}
                      className={`px-3 py-1.5 capitalize ${
                        invFilter === f
                          ? "bg-accent text-white"
                          : "text-ink hover:bg-gray-50"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={openNewInvoice}
                className="px-3 py-2 rounded-lg bg-accent text-white text-sm hover:opacity-90"
              >
                + New invoice
              </button>
            </div>

            {/* Receipts forecast: how much money is expected to come in each day */}
            {(() => {
              const today = ymd(new Date());
              const fmtUSD = (n: number) =>
                "$" +
                n.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                });

              const unpaid = invoices.filter((i) => !i.paid);
              const overdueTotal = unpaid
                .filter((i) => !!i.due_date && i.due_date < today)
                .reduce((s, i) => s + Number(i.amount_due ?? 0), 0);

              // Group future + today by date string.
              const buckets = new Map<string, { date: string; count: number; total: number }>();
              unpaid.forEach((i) => {
                if (!i.due_date) return;
                if (i.due_date < today) return;
                const b = buckets.get(i.due_date) ?? {
                  date: i.due_date,
                  count: 0,
                  total: 0,
                };
                b.count += 1;
                b.total += Number(i.amount_due ?? 0);
                buckets.set(i.due_date, b);
              });
              const days = Array.from(buckets.values()).sort((a, b) =>
                a.date.localeCompare(b.date)
              );

              const within = (d: string, days: number) => {
                const t = new Date(today + "T00:00:00").getTime();
                const cutoff = t + days * 86400000;
                return new Date(d + "T00:00:00").getTime() <= cutoff;
              };
              const next7 = days
                .filter((d) => within(d.date, 7))
                .reduce((s, d) => s + d.total, 0);
              const next30 = days
                .filter((d) => within(d.date, 30))
                .reduce((s, d) => s + d.total, 0);
              const grandTotal = days.reduce((s, d) => s + d.total, 0);

              if (days.length === 0 && overdueTotal === 0) return null;

              const fmtLong = (d: string) =>
                new Date(d + "T00:00:00").toLocaleDateString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                });
              const isToday = (d: string) => d === today;

              return (
                <div className="mb-6 border border-border rounded-xl overflow-hidden">
                  <div className="bg-gray-50 px-4 py-2 border-b border-border flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-ink">Receipts forecast</div>
                    <div className="text-xs text-gray-500 flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        Overdue (still expected):{" "}
                        <span className="text-rose-600 font-semibold">
                          {fmtUSD(overdueTotal)}
                        </span>
                      </span>
                      <span>
                        Next 7 days: <span className="text-ink font-semibold">{fmtUSD(next7)}</span>
                      </span>
                      <span>
                        Next 30 days:{" "}
                        <span className="text-ink font-semibold">{fmtUSD(next30)}</span>
                      </span>
                      <span>
                        Total expected:{" "}
                        <span className="text-ink font-semibold">{fmtUSD(grandTotal)}</span>
                      </span>
                    </div>
                  </div>
                  {days.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-gray-500">
                      No invoices coming due. Only the overdue total above is outstanding.
                    </div>
                  ) : (
                    <div className="flex overflow-x-auto divide-x divide-border">
                      {days.map((d) => (
                        <div
                          key={d.date}
                          className={`min-w-[140px] px-4 py-3 ${
                            isToday(d.date) ? "bg-amber-50" : ""
                          }`}
                        >
                          <div className="text-[11px] uppercase tracking-wider text-gray-500">
                            {isToday(d.date) ? "Today" : fmtLong(d.date)}
                          </div>
                          <div className="text-lg font-semibold text-ink mt-0.5">
                            {fmtUSD(d.total)}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {d.count} invoice{d.count === 1 ? "" : "s"}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {(() => {
              const today = ymd(new Date());
              const filtered = invoices
                .filter((inv) => {
                  if (invFilter === "all") return true;
                  if (invFilter === "paid") return inv.paid;
                  if (invFilter === "open") return !inv.paid;
                  // overdue
                  return !inv.paid && !!inv.due_date && inv.due_date < today;
                })
                .sort((a, b) => {
                  const ad = a.due_date ?? "9999-12-31";
                  const bd = b.due_date ?? "9999-12-31";
                  return ad.localeCompare(bd);
                });

              const totalDue = filtered
                .filter((i) => !i.paid)
                .reduce((sum, i) => sum + Number(i.amount_due ?? 0), 0);

              if (filtered.length === 0) {
                return (
                  <div className="text-sm text-gray-500 py-8 text-center">
                    No invoices in this view.
                  </div>
                );
              }

              return (
                <>
                  <div className="text-xs text-gray-500 mb-2">
                    {filtered.length} invoice{filtered.length === 1 ? "" : "s"} · Outstanding:{" "}
                    <span className="text-ink font-semibold">
                      ${totalDue.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase tracking-wider text-gray-500 border-b border-border">
                          <th className="py-2 pr-3">Invoice #</th>
                          <th className="py-2 pr-3">Company ID</th>
                          <th className="py-2 pr-3">Due date</th>
                          <th className="py-2 pr-3">Amount due</th>
                          <th className="py-2 pr-3">Contact</th>
                          <th className="py-2 pr-3">Assigned to</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 pr-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((inv) => {
                          const isOverdue =
                            !inv.paid && !!inv.due_date && inv.due_date < today;
                          return (
                            <tr
                              key={inv.id}
                              className="border-b border-border last:border-0 hover:bg-gray-50"
                            >
                              <td className="py-2 pr-3 font-medium text-ink">
                                {inv.invoice_number || "—"}
                              </td>
                              <td className="py-2 pr-3 text-ink">
                                {inv.company_id || <span className="text-gray-400">—</span>}
                              </td>
                              <td className="py-2 pr-3">
                                <span
                                  className={
                                    isOverdue ? "text-rose-600 font-medium" : "text-ink"
                                  }
                                >
                                  {inv.due_date
                                    ? new Date(inv.due_date + "T00:00:00").toLocaleDateString()
                                    : "—"}
                                </span>
                              </td>
                              <td className="py-2 pr-3 font-medium text-ink">
                                ${Number(inv.amount_due ?? 0).toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </td>
                              <td className="py-2 pr-3 text-ink">
                                {(() => {
                                  const name =
                                    inv.contact_name ||
                                    (!inv.contact_phone && !inv.contact_email
                                      ? inv.contact ?? ""
                                      : "");
                                  const hasAny =
                                    name || inv.contact_phone || inv.contact_email;
                                  if (!hasAny) {
                                    return <span className="text-gray-400">—</span>;
                                  }
                                  return (
                                    <div className="leading-tight">
                                      {name && <div>{name}</div>}
                                      {inv.contact_phone && (
                                        <div className="text-xs text-gray-500">
                                          <a
                                            href={`tel:${inv.contact_phone}`}
                                            className="hover:underline"
                                          >
                                            {inv.contact_phone}
                                          </a>
                                        </div>
                                      )}
                                      {inv.contact_email && (
                                        <div className="text-xs text-gray-500">
                                          <a
                                            href={`mailto:${inv.contact_email}`}
                                            className="hover:underline"
                                          >
                                            {inv.contact_email}
                                          </a>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                                {inv.notes && (
                                  <div className="text-xs text-gray-500 mt-0.5 max-w-[280px] truncate">
                                    {inv.notes}
                                  </div>
                                )}
                              </td>
                              <td className="py-2 pr-3 text-ink">
                                {inv.assigned_to ? (
                                  inv.assigned_to === currentUser.id ? (
                                    <span className="text-emerald-700">You</span>
                                  ) : (
                                    memberLabel(members.find((m) => m.id === inv.assigned_to))
                                  )
                                ) : (
                                  <span className="text-gray-400">Unassigned</span>
                                )}
                              </td>
                              <td className="py-2 pr-3">
                                {inv.paid ? (
                                  <span className="inline-block px-2 py-0.5 rounded text-xs bg-emerald-100 text-emerald-700">
                                    Paid
                                  </span>
                                ) : isOverdue ? (
                                  <span className="inline-block px-2 py-0.5 rounded text-xs bg-rose-100 text-rose-700">
                                    Overdue
                                  </span>
                                ) : (
                                  <span className="inline-block px-2 py-0.5 rounded text-xs bg-amber-100 text-amber-700">
                                    Open
                                  </span>
                                )}
                              </td>
                              <td className="py-2 pr-3 text-right whitespace-nowrap">
                                <button
                                  onClick={() => togglePaid(inv)}
                                  className="text-xs px-2 py-1 rounded border border-border hover:bg-white mr-1"
                                >
                                  {inv.paid ? "Mark unpaid" : "Mark paid"}
                                </button>
                                <button
                                  onClick={() => openEditInvoice(inv)}
                                  className="text-xs px-2 py-1 rounded border border-border hover:bg-white mr-1"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => deleteInvoice(inv.id)}
                                  className="text-xs px-2 py-1 rounded border border-border text-rose-600 hover:bg-white"
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </section>
        )}
      </main>

      {/* Invoice form modal */}
      {showInvoiceForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <form onSubmit={saveInvoice} className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-ink">
                  {editInvoiceId ? "Edit invoice" : "New invoice"}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowInvoiceForm(false);
                    resetInvoiceForm();
                  }}
                  className="text-gray-400 hover:text-ink text-xl leading-none"
                >
                  ×
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-gray-500 mb-1">
                    Invoice #
                  </label>
                  <input
                    type="text"
                    value={iNumber}
                    onChange={(e) => setINumber(e.target.value)}
                    placeholder="INV-1042"
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-gray-500 mb-1">
                    Company ID
                  </label>
                  <input
                    type="text"
                    value={iCompany}
                    onChange={(e) => setICompany(e.target.value)}
                    placeholder="ACME-001"
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-gray-500 mb-1">
                    Amount due
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={iAmount}
                    onChange={(e) => setIAmount(e.target.value)}
                    placeholder="1250.00"
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-gray-500 mb-1">
                    Due date
                  </label>
                  <input
                    type="date"
                    value={iDue}
                    onChange={(e) => setIDue(e.target.value)}
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2 border border-border rounded-lg p-3 bg-gray-50">
                <div className="text-xs uppercase tracking-wider text-gray-500">
                  Contact for follow-up
                </div>
                <div>
                  <label className="block text-[11px] text-gray-500 mb-1">Name</label>
                  <input
                    type="text"
                    value={iContactName}
                    onChange={(e) => setIContactName(e.target.value)}
                    placeholder="Jane Smith"
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-gray-500 mb-1">Phone</label>
                    <input
                      type="tel"
                      value={iContactPhone}
                      onChange={(e) => setIContactPhone(e.target.value)}
                      placeholder="555-123-4567"
                      className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-500 mb-1">Email</label>
                    <input
                      type="email"
                      value={iContactEmail}
                      onChange={(e) => setIContactEmail(e.target.value)}
                      placeholder="jane@acme.com"
                      className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-gray-500 mb-1">
                  Assigned to
                </label>
                <select
                  value={iAssignee}
                  onChange={(e) => setIAssignee(e.target.value)}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value={currentUser.id}>
                    {memberLabel(members.find((m) => m.id === currentUser.id)) || currentUser.email}{" "}
                    (you)
                  </option>
                  {members
                    .filter((m) => m.id !== currentUser.id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {memberLabel(m)}
                      </option>
                    ))}
                </select>
                <p className="text-[11px] text-gray-500 mt-1">
                  Only the assignee (and you, the creator) can see this invoice.
                </p>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-gray-500 mb-1">
                  Notes
                </label>
                <textarea
                  value={iNotes}
                  onChange={(e) => setINotes(e.target.value)}
                  rows={3}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowInvoiceForm(false);
                    resetInvoiceForm();
                  }}
                  className="px-3 py-2 text-sm rounded-lg border border-border hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingInvoice}
                  className="px-4 py-2 text-sm rounded-lg bg-accent text-white hover:opacity-90 disabled:opacity-60"
                >
                  {savingInvoice ? "Saving…" : editInvoiceId ? "Save changes" : "Add invoice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Item form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <form onSubmit={saveItem} className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-ink">
                  {editId ? "Edit item" : "New item"}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-gray-400 hover:text-ink text-xl leading-none"
                >
                  ×
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Title
                </label>
                <input
                  required
                  autoFocus
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg"
                  placeholder="What needs to happen?"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Type
                  </label>
                  <select
                    value={fType}
                    onChange={(e) => setFType(e.target.value as ItemType)}
                    className="w-full px-3 py-2 border border-border rounded-lg"
                  >
                    <option value="task">Task</option>
                    <option value="meeting">Meeting</option>
                    <option value="todo">To-do</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Priority
                  </label>
                  <select
                    value={fPriority}
                    onChange={(e) => setFPriority(e.target.value as Priority)}
                    className="w-full px-3 py-2 border border-border rounded-lg"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Status
                  </label>
                  <select
                    value={fStatus}
                    onChange={(e) => setFStatus(e.target.value as Status)}
                    className="w-full px-3 py-2 border border-border rounded-lg"
                  >
                    <option value="not-started">Not started</option>
                    <option value="in-progress">In progress</option>
                    <option value="blocked">Blocked</option>
                    <option value="done">Done</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Hours
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    value={fHours}
                    onChange={(e) => setFHours(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-lg"
                    placeholder="0"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Due date / time
                  </label>
                  <input
                    type="datetime-local"
                    value={fDue}
                    onChange={(e) => setFDue(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-lg"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Assignee
                  </label>
                  <select
                    value={fAssignee}
                    onChange={(e) => setFAssignee(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-lg"
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {memberLabel(m)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg"
                  placeholder="Optional context, links, agenda…"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg border border-border hover:bg-gray-50 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-dark text-white font-semibold text-sm disabled:opacity-60"
                >
                  {saving ? "Saving…" : editId ? "Save" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Team modal */}
      {showMembers && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-ink">Team</h2>
                <button
                  type="button"
                  onClick={() => setShowMembers(false)}
                  className="text-gray-400 hover:text-ink text-xl leading-none"
                >
                  ×
                </button>
              </div>

              <div>
                <h3 className="text-xs uppercase tracking-wide text-gray-500 mb-2">
                  Invite by email
                </h3>
                <form onSubmit={sendInvite} className="space-y-2">
                  <input
                    type="text"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Name (optional)"
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm"
                  />
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="teammate@example.com"
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm"
                  />
                  <button
                    type="submit"
                    disabled={inviteStatus === "sending"}
                    className="w-full py-2 bg-accent hover:bg-accent-dark text-white font-semibold rounded-lg text-sm disabled:opacity-60"
                  >
                    {inviteStatus === "sending" ? "Sending…" : "Send magic-link invite"}
                  </button>
                  {inviteMsg && (
                    <p
                      className={`text-xs text-center ${inviteStatus === "error" ? "text-red-600" : "text-emerald-700"}`}
                    >
                      {inviteMsg}
                    </p>
                  )}
                </form>
                <p className="text-xs text-gray-500 mt-2">
                  They'll receive a sign-in email — once they click it, they share this workspace.
                </p>
              </div>

              <div>
                <h3 className="text-xs uppercase tracking-wide text-gray-500 mb-2">
                  Members ({members.length})
                </h3>
                <ul className="divide-y divide-border border border-border rounded-lg">
                  {members.map((m) => (
                    <li
                      key={m.id}
                      className="px-3 py-2 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="text-ink font-medium truncate">
                          {memberLabel(m)}
                          {m.active === false && (
                            <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-gray-500">
                              sin acceso
                            </span>
                          )}
                        </div>
                        {m.display_name && (
                          <div className="text-xs text-gray-500 truncate">{m.email}</div>
                        )}
                      </div>
                      {m.id === currentUser.id ? (
                        <span className="text-xs text-gray-400">you</span>
                      ) : isAdmin ? (
                        <button
                          type="button"
                          disabled={accessBusy === m.id}
                          onClick={() => setAccess(m, m.active === false)}
                          className={`shrink-0 rounded-lg border px-2 py-1 text-xs font-medium disabled:opacity-60 ${
                            m.active === false
                              ? "border-border text-gray-600 hover:bg-gray-50"
                              : "border-red-200 text-red-600 hover:bg-red-50"
                          }`}
                        >
                          {accessBusy === m.id
                            ? "…"
                            : m.active === false
                              ? "Dar acceso"
                              : "Quitar acceso"}
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
                {accessMsg && (
                  <p className="mt-2 text-xs text-gray-600">{accessMsg}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
