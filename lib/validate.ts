// Input sanitising for admin writes. Never trust the browser.

import { randomUUID } from "node:crypto";
import { BERTHS, STATUSES } from "./types";
import type { Berth, Booking, Contact, Direction, Journey, Passenger, Settings, Sex, TicketStatus } from "./types";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function str(v: unknown, max = 120): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function age(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 125 ? Math.round(n) : null;
}

function sex(v: unknown): Sex {
  const s = str(v).toUpperCase();
  return s === "M" || s === "F" ? s : "";
}

function status(v: unknown): TicketStatus {
  const s = str(v).toUpperCase();
  return (STATUSES as readonly string[]).includes(s) ? (s as TicketStatus) : "";
}

function berth(v: unknown): Berth {
  const s = str(v).toLowerCase();
  return BERTHS.find((b) => b.toLowerCase() === s) ?? "";
}

export function parseJourney(input: unknown): Result<Omit<Journey, "_id">> {
  const o = obj(input);
  const direction: Direction = o.direction === "return" ? "return" : "going";
  const value = {
    direction,
    trainNo: str(o.trainNo, 10),
    trainName: str(o.trainName, 80),
    from: str(o.from, 60),
    fromCode: str(o.fromCode, 20).toUpperCase(),
    to: str(o.to, 60),
    toCode: str(o.toCode, 20).toUpperCase(),
    date: str(o.date, 10),
    departureTime: str(o.departureTime, 5),
    notes: str(o.notes, 300),
  };
  if (!value.trainNo) return { ok: false, error: "Train number is required." };
  if (!value.from || !value.to) return { ok: false, error: "From and To stations are required." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.date)) return { ok: false, error: "Please pick a travel date." };
  if (value.departureTime && !/^\d{2}:\d{2}$/.test(value.departureTime)) value.departureTime = "";
  return { ok: true, value };
}

function parsePassenger(input: unknown): Passenger {
  const o = obj(input);
  const id = typeof o.id === "string" && /^[\w-]{6,64}$/.test(o.id) ? o.id : randomUUID();
  return {
    id,
    name: str(o.name, 60).toUpperCase(),
    age: age(o.age),
    sex: sex(o.sex),
    status: status(o.status),
    coach: str(o.coach, 8).toUpperCase(),
    seat: str(o.seat, 8),
    berth: berth(o.berth),
    waitNo: str(o.waitNo, 8),
  };
}

export function parseBooking(input: unknown): Result<Omit<Booking, "_id">> {
  const o = obj(input);
  const passengersIn = Array.isArray(o.passengers) ? o.passengers : [];
  if (passengersIn.length === 0) return { ok: false, error: "Add at least one passenger." };
  if (passengersIn.length > 12) return { ok: false, error: "A ticket can have at most 12 passengers." };
  const passengers = passengersIn.map(parsePassenger);
  const ids = new Set<string>();
  for (const p of passengers) {
    if (ids.has(p.id)) p.id = randomUUID();
    ids.add(p.id);
  }
  const value = {
    journeyId: str(o.journeyId, 64),
    pnr: str(o.pnr, 20),
    ticketType: str(o.ticketType, 30) || "E-Ticket",
    quota: str(o.quota, 30),
    boardingName: str(o.boardingName, 60),
    boardingCode: str(o.boardingCode, 10).toUpperCase(),
    notes: str(o.notes, 300),
    passengers,
  };
  if (!value.journeyId) return { ok: false, error: "Please choose a train." };
  if (!value.pnr) return { ok: false, error: "PNR is required." };
  return { ok: true, value };
}

export function parseSettings(input: unknown): Result<Settings> {
  const o = obj(input);
  const contacts: Contact[] = (Array.isArray(o.contacts) ? o.contacts : [])
    .map((c) => ({ name: str(obj(c).name, 40), phone: str(obj(c).phone, 20) }))
    .filter((c) => c.name || c.phone)
    .slice(0, 4);
  const value: Settings = {
    title: str(o.title, 80),
    subtitle: str(o.subtitle, 160),
    message: str(o.message, 400),
    contacts,
  };
  if (!value.title) return { ok: false, error: "Title is required." };
  return { ok: true, value };
}
