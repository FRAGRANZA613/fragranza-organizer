// /api/ics/<token> — el Smart Calendar como calendario suscrito (.ics) para
// el iPhone y la Mac, con aviso 5 minutos antes de cada bloque. El token es
// el enlace privado de cada persona (planner_state.ics_token).
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

type Block = {
  id: string;
  date: string;
  title: string;
  type: string;
  start: number;
  dur: number;
  notes?: string;
  done?: boolean;
};

const NAMES: Record<string, string> = {
  pipeline: "Pipeline",
  reunion: "Reunión",
  email: "Email",
  cita: "Cita / personal",
  enfoque: "Enfoque",
  admin: "Admin / cobros",
};

const pad = (n: number) => String(n).padStart(2, "0");
const esc = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/** Las líneas de un .ics no pueden pasar de 75 bytes. */
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 73) {
      out.push(cur);
      cur = " " + ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n");
}
const local = (date: string, min: number) =>
  `${date.replace(/-/g, "")}T${pad(Math.floor(min / 60) % 24)}${pad(min % 60)}00`;

export async function GET(_req: Request, { params }: { params: { token: string } }) {
  const token = params.token.replace(/\.ics$/, "");
  if (!/^[0-9a-f-]{36}$/i.test(token)) return new Response("Not found", { status: 404 });

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } }
  );
  const { data, error } = await supabase.rpc("planner_ics", { p_token: token });
  if (error || !data) return new Response("Not found", { status: 404 });

  // Solo de 30 días atrás a 6 meses adelante, para que el iPhone no se llene.
  const now = new Date();
  const from = new Date(now.getTime() - 30 * 864e5).toISOString().slice(0, 10);
  const to = new Date(now.getTime() + 183 * 864e5).toISOString().slice(0, 10);
  const stamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  const blocks: Block[] = (data.ev ?? []).filter(
    (e: Block) => e && e.type !== "refill" && e.date >= from && e.date <= to
  );

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Fragranza 613//Smart Calendar//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Smart Calendar",
    "X-WR-TIMEZONE:America/New_York",
    "REFRESH-INTERVAL;VALUE=DURATION:PT15M",
    "X-PUBLISHED-TTL:PT15M",
    "BEGIN:VTIMEZONE",
    "TZID:America/New_York",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:-0500",
    "TZOFFSETTO:-0400",
    "TZNAME:EDT",
    "DTSTART:19700308T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:-0400",
    "TZOFFSETTO:-0500",
    "TZNAME:EST",
    "DTSTART:19701101T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  for (const e of blocks) {
    const end = e.start + e.dur;
    const endDate =
      end >= 1440
        ? new Date(new Date(e.date + "T12:00:00Z").getTime() + 864e5).toISOString().slice(0, 10)
        : e.date;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@fragranza-organizer`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=America/New_York:${local(e.date, e.start)}`,
      `DTEND;TZID=America/New_York:${local(endDate, end % 1440)}`,
      fold(`SUMMARY:${esc((e.done ? "✓ " : "") + e.title)}`),
      fold(`DESCRIPTION:${esc([NAMES[e.type] ?? "", e.notes ?? ""].filter(Boolean).join(" — "))}`),
      `CATEGORIES:${esc(NAMES[e.type] ?? "Otro")}`
    );
    if (!e.done) {
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        fold(`DESCRIPTION:${esc(e.title)}`),
        "TRIGGER:-PT5M",
        "END:VALARM"
      );
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");

  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Disposition": 'inline; filename="smart-calendar.ics"',
    },
  });
}
