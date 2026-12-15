"use client";

// The app bar that sits on top of every signed-in page, with a slide-out
// drawer holding every section, grouped by area. Rendered once from the root
// layout, so adding a section later means adding one line to a group in
// GROUPS below. Sales is the main area: it sits first and is always open.

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  Home,
  ListChecks,
  LogOut,
  Menu,
  Navigation,
  Receipt,
  Tag,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { LogoSvg } from "@/components/LogoSvg";

type Section = {
  href: string;
  label: string;
  icon: typeof Home;
};

type Group = {
  id: string;
  label: string;
  /** Always-open groups have no toggle. */
  pinned?: boolean;
  /** Shown only to admins. The page checks again on the server. */
  adminOnly?: boolean;
  sections: Section[];
};

const HOME: Section = { href: "/", label: "Home", icon: Home };

const GROUPS: Group[] = [
  {
    id: "sales",
    label: "Sales",
    pinned: true,
    sections: [
      { href: "/pipeline", label: "Pipeline", icon: TrendingUp },
      { href: "/enfoque", label: "Focus", icon: ListChecks },
      { href: "/precios", label: "Prices", icon: Tag },
    ],
  },
  {
    id: "day",
    label: "My Day",
    sections: [{ href: "/dia", label: "Smart Calendar", icon: CalendarDays }],
  },
  {
    id: "warehouse",
    label: "Warehouse",
    sections: [{ href: "/cajas", label: "Boxes", icon: Boxes }],
  },
  {
    id: "service",
    label: "Service",
    sections: [
      { href: "/scents", label: "Scent Scheduler", icon: CalendarClock },
      { href: "/ruta", label: "Route", icon: Navigation },
    ],
  },
  {
    id: "finance",
    label: "Finance",
    adminOnly: true,
    sections: [{ href: "/invoices", label: "Invoices", icon: Receipt }],
  },
];

const SECTIONS: Section[] = [HOME, ...GROUPS.flatMap((g) => g.sections)];

/** Pages that are their own thing and get no app bar. */
const HIDDEN_ON = ["/login", "/auth"];

export function AppMenu({
  email,
  isAdmin,
}: {
  email: string;
  isAdmin: boolean;
}) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  /* Groups the person opened by hand; the group of the current page and the
     pinned ones are open regardless. */
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const hidden = !email || HIDDEN_ON.some((p) => pathname.startsWith(p));

  /* Close on Escape, and keep the page behind from scrolling while open. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  /* Any navigation closes the drawer. */
  useEffect(() => { setOpen(false); }, [pathname]);

  if (hidden) return null;

  const current =
    SECTIONS.find((s) => s.href !== "/" && pathname.startsWith(s.href)) ??
    SECTIONS[0];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const link = (s: Section) => {
    const active = isActive(s.href);
    const Icon = s.icon;
    return (
      <Link
        key={s.href}
        href={s.href}
        onClick={() => setOpen(false)}
        className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${
          active ? "bg-gray-100 text-ink" : "text-gray-600 hover:bg-gray-50"
        }`}
      >
        <Icon size={18} className={active ? "" : "text-gray-400"} />
        {s.label}
      </Link>
    );
  };

  return (
    <>
      {/* app bar — sticky, so it keeps its place in the flow and no page
          needs extra top padding to clear it */}
      <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <LogoSvg className="h-7 w-auto" />
          <span className="text-xs uppercase tracking-widest text-gray-400">
            {current.href === "/" ? "Organizer" : current.label}
          </span>
          <button
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="ml-auto rounded-lg border border-border p-2 hover:bg-gray-50"
          >
            <Menu size={20} />
          </button>
        </div>
      </header>

      {/* drawer */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/40"
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <nav className="ml-auto flex h-full w-72 max-w-[85%] flex-col bg-white shadow-xl">
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <LogoSvg className="h-7 w-auto" />
              <button
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="ml-auto rounded-lg p-2 text-gray-500 hover:bg-gray-50 hover:text-gray-900"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {GROUPS.filter((g) => isAdmin || !g.adminOnly).map((g, gi) => {
                const holdsCurrent = g.sections.some((x) => isActive(x.href));
                const isOpen = g.pinned || holdsCurrent || !!expanded[g.id];
                return (
                  <div key={g.id}>
                    {g.pinned ? (
                      <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-widest text-gray-400">
                        {g.label}
                      </p>
                    ) : (
                      <button
                        onClick={() =>
                          setExpanded((e) => ({ ...e, [g.id]: !isOpen }))
                        }
                        aria-expanded={isOpen}
                        className="flex w-full items-center px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-widest text-gray-400 hover:text-gray-600"
                      >
                        {g.label}
                        <ChevronDown
                          size={14}
                          className={`ml-auto transition-transform ${isOpen ? "rotate-180" : ""}`}
                        />
                      </button>
                    )}
                    {isOpen && g.sections.map(link)}
                    {gi === 0 && (
                      <div className="my-2 border-t border-border pt-2">
                        {link(HOME)}
                      </div>
                    )}
                  </div>
                );
              })}

              {pathname === "/" && (
                <button
                  onClick={() => {
                    setOpen(false);
                    window.dispatchEvent(new Event("fragranza:team"));
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-gray-600 hover:bg-gray-50"
                >
                  <Users size={18} className="text-gray-400" />
                  Team
                </button>
              )}
            </div>

            <div className="border-t border-border p-4">
              <p className="truncate text-xs text-gray-500">{email}</p>
              <form action="/auth/signout" method="post" className="mt-2">
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-gray-50"
                >
                  <LogOut size={15} /> Sign out
                </button>
              </form>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
