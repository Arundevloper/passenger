// Guest search: tolerant of the spelling differences that are common on
// railway tickets (Sachine/Sachin, Partima/Pratima, Khushabu/Khushboo …).

import { pnrDigits, titleCase } from "./format";
import type {
  Booking,
  BookingResult,
  Companion,
  GuestResult,
  Journey,
  PublicJourney,
  SearchResponse,
  Trip,
} from "./types";

export function plain(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const DIGRAPHS: [RegExp, string][] = [
  [/ph/g, "f"],
  [/sh/g, "s"],
  [/kh/g, "k"],
  [/gh/g, "g"],
  [/th/g, "t"],
  [/dh/g, "d"],
  [/bh/g, "b"],
  [/ch/g, "c"],
  [/jh/g, "j"],
  [/w/g, "v"],
  [/z/g, "j"],
  [/q/g, "k"],
];

/** Rough sound-alike key for an Indian name token written in English. */
export function phonetic(token: string): string {
  let t = token.toLowerCase().replace(/[^a-z]/g, "");
  for (const [re, rep] of DIGRAPHS) t = t.replace(re, rep);
  t = t.replace(/h/g, "");
  t = t.replace(/ee|ii/g, "i").replace(/oo|uu/g, "u").replace(/aa/g, "a");
  t = t.replace(/(.)\1+/g, "$1");
  if (t.length > 3) t = t.replace(/[aeiou]$/, "");
  return t;
}

/** Optimal-string-alignment distance (Levenshtein + adjacent swaps). */
function osa(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

function tokensSimilar(queryToken: string, nameToken: string): boolean {
  const q = phonetic(queryToken);
  const n = phonetic(nameToken);
  if (!q || !n) return false;
  if (q === n) return true;
  if (q.length >= 3 && n.startsWith(q)) return true;
  if (n.length >= 4 && q.startsWith(n)) return true; // ticket name truncated, e.g. "SHARM"
  const len = Math.max(q.length, n.length);
  const allowed = len <= 3 ? 0 : len <= 5 ? 1 : 2;
  return allowed > 0 && osa(q, n) <= allowed;
}

export function matchName(query: string, name: string): "exact" | "similar" | null {
  const q = plain(query);
  const n = plain(name);
  if (!q || !n) return null;
  if (n.includes(q) || n.replace(/ /g, "").includes(q.replace(/ /g, ""))) return "exact";
  const qTokens = q.split(" ").filter((t) => t.length >= 3);
  if (qTokens.length === 0) return null;
  const nTokens = n.split(" ");
  return qTokens.every((qt) => nTokens.some((nt) => tokensSimilar(qt, nt))) ? "similar" : null;
}

function publicJourney(j: Journey): PublicJourney {
  const { _id: _ignored, ...rest } = j;
  void _ignored;
  return rest;
}

const directionOrder = { going: 0, return: 1 } as const;

function sortTrips(trips: Trip[]) {
  trips.sort(
    (a, b) =>
      directionOrder[a.journey.direction] - directionOrder[b.journey.direction] ||
      a.journey.date.localeCompare(b.journey.date),
  );
}

export const MIN_QUERY = 2;

export function searchAll(journeys: Journey[], bookings: Booking[], rawQuery: string): SearchResponse {
  const query = rawQuery.trim().slice(0, 60);
  const journeyById = new Map(journeys.map((j) => [j._id, j]));
  const digits = query.replace(/[\s-]/g, "");

  // ---- PNR lookup (exact, so the list can't be enumerated by partial numbers)
  if (/^\d{6,}$/.test(digits)) {
    const results: BookingResult[] = [];
    for (const b of bookings) {
      const j = journeyById.get(b.journeyId);
      if (!j || pnrDigits(b.pnr) !== digits) continue;
      results.push({
        pnr: b.pnr,
        ticketType: b.ticketType,
        quota: b.quota,
        boardingName: b.boardingName,
        boardingCode: b.boardingCode,
        journey: publicJourney(j),
        passengers: b.passengers.map((p) => ({
          name: p.name ? titleCase(p.name) : "",
          age: p.age,
          sex: p.sex,
          status: p.status,
          coach: p.coach,
          seat: p.seat,
          berth: p.berth,
          waitNo: p.waitNo,
        })),
      });
    }
    return { query, mode: "pnr", guests: [], bookings: results };
  }

  if (plain(query).length < MIN_QUERY) return { query, mode: "name", guests: [], bookings: [] };

  // ---- Name search, grouped into guests (same name + sex + similar age)
  const groups = new Map<string, GuestResult[]>();
  for (const b of bookings) {
    const j = journeyById.get(b.journeyId);
    if (!j) continue;
    for (const p of b.passengers) {
      if (!p.name.trim()) continue;
      const match = matchName(query, p.name);
      if (!match) continue;

      const companions: Companion[] = b.passengers
        .filter((o) => o.id !== p.id)
        .map((o) => ({ name: o.name ? titleCase(o.name) : "", age: o.age, sex: o.sex }));

      const trip: Trip = {
        journey: publicJourney(j),
        pnr: b.pnr,
        ticketType: b.ticketType,
        quota: b.quota,
        boardingName: b.boardingName,
        boardingCode: b.boardingCode,
        seat: { status: p.status, coach: p.coach, seat: p.seat, berth: p.berth, waitNo: p.waitNo },
        age: p.age,
        companions,
      };

      const key = `${plain(p.name).replace(/ /g, "")}|${p.sex}`;
      const list = groups.get(key) ?? [];
      const guest = list.find(
        (g) => g.age === null || p.age === null || Math.abs(g.age - p.age) <= 2,
      );
      if (guest) {
        guest.trips.push(trip);
        if (match === "exact") guest.match = "exact";
        if (guest.age === null) guest.age = p.age;
      } else {
        list.push({
          key: `${key}|${list.length}`,
          name: titleCase(p.name),
          age: p.age,
          sex: p.sex,
          match,
          trips: [trip],
        });
        groups.set(key, list);
      }
    }
  }

  const guests = [...groups.values()].flat();
  guests.forEach((g) => sortTrips(g.trips));
  guests.sort((a, b) => (a.match === b.match ? a.name.localeCompare(b.name) : a.match === "exact" ? -1 : 1));
  return { query, mode: "name", guests: guests.slice(0, 40), bookings: [] };
}
