// Formatting helpers. Pure functions: safe on server and client
// (deterministic output, so no hydration mismatches).

import type { Direction, Sex, TicketStatus } from "./types";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-01" → "Tue, 1 Dec 2026" */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso || "Date TBA";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${DAYS[d.getUTCDay()]}, ${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
}

/** "2026-12-01" → { day: "1", month: "Dec", weekday: "Tue" } */
export function dateParts(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return { day: String(+m[3]), month: MONTHS[+m[2] - 1], weekday: DAYS[d.getUTCDay()], year: m[1] };
}

/** "SHIV KUMARI" → "Shiv Kumari" */
export function titleCase(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(^|[\s.-])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function sexLabel(sex: Sex): string {
  return sex === "M" ? "Male" : sex === "F" ? "Female" : "";
}

export function directionLabel(d: Direction): string {
  return d === "going" ? "Going" : "Return";
}

export const WAITLIST_STATUSES: TicketStatus[] = ["RLWL", "GNWL", "PQWL", "RSWL", "WL"];

export type Tone = "green" | "amber" | "red" | "gray";

export function statusInfo(status: TicketStatus): { label: string; tone: Tone; hint?: string } {
  if (status === "CNF") return { label: "Confirmed", tone: "green" };
  if (status === "RAC")
    return {
      label: "RAC",
      tone: "amber",
      hint: "You can board. RAC means a shared side-lower berth until the chart is prepared — it often gets a full berth then.",
    };
  if (WAITLIST_STATUSES.includes(status))
    return {
      label: "Waitlisted",
      tone: "red",
      hint: "Not confirmed yet. The final status is known when the chart is prepared, about 4 hours before departure.",
    };
  if (status === "CAN") return { label: "Cancelled", tone: "gray" };
  return { label: "Booked", tone: "gray" };
}

export function isWaiting(status: TicketStatus): boolean {
  return status === "RAC" || WAITLIST_STATUSES.includes(status);
}

/** Digits only — lets "683-8876604" match "6838876604". */
export function pnrDigits(pnr: string): string {
  return pnr.replace(/\D/g, "");
}
