"use client";

// The first thing on Home: sales for today in one card. Three numbers —
// deals to close, follow-ups due and today's 10 from Focus — and each one is
// a tab that shows its list underneath. Read-only: every row leads to the
// screen where the work is done.

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Handshake, PhoneCall, Zap } from "lucide-react";

export interface BriefItem {
  id: string;
  title: string;
  category: string;
  urgent: boolean;
  due: string | null;
  deal_value: number | null;
  deal_stage: string | null;
  action_type: string;
}

export interface BriefCall {
  id: string;
  contact: string;
  company: string;
  value_usd: number;
  next_step: string;
  follow_up_on: string | null;
  expected_close_on: string | null;
}

interface Props {
  hoy: BriefItem[];
  llamarHoy: BriefCall[];
  porCerrar: BriefCall[];
  atrasados: number;
  nombre: string;
}

type Tab = "closing" | "followups" | "today";

/** Focus lets you pick at most this many for the day. */
const MAX_TODAY = 10;
/** Rows shown per list before the "more" link. */
const MAX_ROWS = 8;

const EMOJI: Record<string, string> = {
  cerrar: "💰",
  cobrar: "💵",
  distribuidor: "🤝",
  vip: "⭐",
  seguimiento: "🔁",
  instalacion: "🔧",
  operativo: "📦",
  otro: "•",
  algun_dia: "💡",
};

/** How the item gets done, so you know before opening Focus. */
const ACTION_EMOJI: Record<string, string> = {
  llamada: "📞",
  email: "✉️",
  whatsapp: "💬",
  fisico: "🚗",
  otro: "•",
};

function money(n: number) {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

/** "Dec 18" from a YYYY-MM-DD date, without shifting it across time zones. */
function shortDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 19) return "Good afternoon";
  return "Good evening";
}

export function TodayBrief({
  hoy,
  llamarHoy,
  porCerrar,
  atrasados,
  nombre,
}: Props) {
  // Open on whatever has work in it, the day's own picks first.
  const [tab, setTab] = useState<Tab>(
    hoy.length > 0 ? "today" : llamarHoy.length > 0 ? "followups" : "closing"
  );

  const closingTotal = porCerrar.reduce((sum, d) => sum + d.value_usd, 0);

  return (
    <section className="mx-auto mb-6 max-w-5xl rounded-2xl border border-border bg-white p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-ink" suppressHydrationWarning>
        {greeting()}
        {nombre ? `, ${nombre}` : ""}
      </h2>
      <p className="mt-0.5 text-sm text-gray-500">Sales for today.</p>

      <div className="mt-3 grid grid-cols-3 gap-2" role="tablist">
        <Tile
          active={tab === "closing"}
          onClick={() => setTab("closing")}
          icon={<Handshake size={14} />}
          label="Deals to close"
          value={String(porCerrar.length)}
          sub={closingTotal > 0 ? money(closingTotal) : ""}
          tone={porCerrar.length > 0 ? "accent" : "flat"}
        />
        <Tile
          active={tab === "followups"}
          onClick={() => setTab("followups")}
          icon={<PhoneCall size={14} />}
          label="Follow-ups"
          value={String(llamarHoy.length)}
          sub={llamarHoy.length > 0 ? "due today" : ""}
          tone={llamarHoy.length > 0 ? "accent" : "flat"}
        />
        <Tile
          active={tab === "today"}
          onClick={() => setTab("today")}
          icon={<Zap size={14} />}
          label="Today's 10"
          value={`${hoy.length}/${MAX_TODAY}`}
          sub=""
          tone={hoy.length > 0 ? "accent" : "flat"}
        />
      </div>

      <div className="mt-4" role="tabpanel">
        {tab === "closing" && (
          <DealList
            deals={porCerrar}
            empty="No deals in the closing stage right now."
            showClose
          />
        )}

        {tab === "followups" && (
          <DealList
            deals={llamarHoy}
            empty="No follow-ups due today."
          />
        )}

        {tab === "today" &&
          (hoy.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-3 text-sm text-gray-500">
              You haven&apos;t picked anything for today.{" "}
              <Link href="/enfoque" className="font-medium text-accent hover:text-accent-dark">
                Open Focus
              </Link>{" "}
              and choose your 10.
            </p>
          ) : (
            <>
              <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                {hoy.slice(0, MAX_TODAY).map((it, i) => (
                  <li key={it.id} className="flex items-start gap-2 px-3 py-2 text-sm">
                    <span className="w-5 shrink-0 text-right text-gray-400">{i + 1}.</span>
                    <span className="min-w-0 flex-1">
                      <span className="text-ink">
                        {it.urgent && "🚨 "}
                        {ACTION_EMOJI[it.action_type] ?? "•"} {it.title}
                      </span>
                      <span className="ml-2 text-xs text-gray-500">
                        {EMOJI[it.category] ?? "•"}
                      </span>
                      {it.deal_value ? (
                        <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800">
                          {money(it.deal_value)}
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ol>
              <Link
                href="/enfoque"
                className="mt-2 block text-xs font-medium text-accent hover:text-accent-dark"
              >
                Open Focus →
              </Link>
            </>
          ))}
      </div>

      {atrasados > 0 && (
        <p className="mt-4 border-t border-border pt-3 text-xs">
          <Link href="/enfoque" className="inline-flex items-center gap-1 text-red-700 hover:underline">
            <AlertTriangle size={13} /> {atrasados} overdue
          </Link>
        </p>
      )}
    </section>
  );
}

function DealList({
  deals,
  empty,
  showClose = false,
}: {
  deals: BriefCall[];
  empty: string;
  showClose?: boolean;
}) {
  if (deals.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-3 text-sm text-gray-500">
        {empty}
      </p>
    );
  }
  return (
    <>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
        {deals.slice(0, MAX_ROWS).map((d) => (
          <li key={d.id} className="px-3 py-2 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-ink">
                {d.contact}
                {d.company && <span className="text-gray-500"> · {d.company}</span>}
              </span>
              {d.value_usd > 0 && (
                <span className="shrink-0 text-xs font-medium text-emerald-700">
                  {money(d.value_usd)}
                </span>
              )}
            </div>
            {(d.next_step || (showClose && d.expected_close_on)) && (
              <p className="truncate text-xs text-gray-500">
                {showClose && d.expected_close_on && (
                  <span className="mr-1.5 text-gray-700">
                    Close by {shortDate(d.expected_close_on)}
                    {d.next_step ? " ·" : ""}
                  </span>
                )}
                {d.next_step}
              </p>
            )}
          </li>
        ))}
      </ul>
      <Link
        href="/pipeline"
        className="mt-2 block text-xs font-medium text-accent hover:text-accent-dark"
      >
        {deals.length > MAX_ROWS
          ? `and ${deals.length - MAX_ROWS} more in the Pipeline →`
          : "Open Pipeline →"}
      </Link>
    </>
  );
}

function Tile({
  active,
  onClick,
  icon,
  label,
  value,
  sub,
  tone,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  tone: "accent" | "flat";
}) {
  const color =
    tone === "accent"
      ? "border-accent/30 bg-accent/5 text-accent-dark"
      : "border-border bg-gray-50 text-gray-500";
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-xl border p-2.5 text-left transition hover:brightness-95 ${color} ${
        active ? "ring-2 ring-ink/70" : ""
      }`}
    >
      <span className="block text-[11px] font-medium leading-tight">{label}</span>
      <span className="mt-1 flex items-center justify-between gap-1 text-xl font-semibold">
        {value}
        <span className="opacity-60">{icon}</span>
      </span>
      <span className="block h-4 truncate text-[11px]">{sub}</span>
    </button>
  );
}
