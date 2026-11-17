// Data access layer. Only imported by server code (route handlers / server components).

import { randomUUID } from "node:crypto";
import { DEFAULT_SETTINGS } from "./defaults";
import { pnrDigits } from "./format";
import { getDb } from "./mongodb";
import type { Booking, Journey, Settings } from "./types";

const SETTINGS_ID = "site";
type SettingsDoc = Settings & { _id: string };

export class DataError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function collections() {
  const db = await getDb();
  return {
    journeys: db.collection<Journey>("journeys"),
    bookings: db.collection<Booking>("bookings"),
    settings: db.collection<SettingsDoc>("settings"),
  };
}

const directionOrder = { going: 0, return: 1 } as const;

export function compareJourneys(a: Journey, b: Journey) {
  return (
    directionOrder[a.direction] - directionOrder[b.direction] ||
    a.date.localeCompare(b.date) ||
    a.trainNo.localeCompare(b.trainNo)
  );
}

// ---------- Reads ----------

export async function getJourneys(): Promise<Journey[]> {
  const { journeys } = await collections();
  return (await journeys.find().toArray()).sort(compareJourneys);
}

export async function getBookings(): Promise<Booking[]> {
  const { bookings } = await collections();
  return bookings.find().sort({ pnr: 1 }).toArray();
}

export async function getSettings(): Promise<Settings> {
  const { settings } = await collections();
  const doc = await settings.findOne({ _id: SETTINGS_ID });
  if (!doc) return DEFAULT_SETTINGS;
  const { _id: _ignored, ...rest } = doc;
  void _ignored;
  return { ...DEFAULT_SETTINGS, ...rest };
}

// ---------- Journeys ----------

export async function createJourney(data: Omit<Journey, "_id">): Promise<Journey> {
  const { journeys } = await collections();
  const doc: Journey = { _id: randomUUID(), ...data };
  await journeys.insertOne(doc);
  return doc;
}

export async function updateJourney(id: string, data: Omit<Journey, "_id">): Promise<void> {
  const { journeys } = await collections();
  const res = await journeys.updateOne({ _id: id }, { $set: data });
  if (res.matchedCount === 0) throw new DataError("This train no longer exists.", 404);
}

export async function deleteJourney(id: string): Promise<void> {
  const { journeys, bookings } = await collections();
  const inUse = await bookings.countDocuments({ journeyId: id });
  if (inUse > 0) {
    throw new DataError(
      `This train still has ${inUse} ticket${inUse === 1 ? "" : "s"}. Move or delete them first.`,
      409,
    );
  }
  await journeys.deleteOne({ _id: id });
}

// ---------- Bookings ----------

async function assertBookingValid(data: Omit<Booking, "_id">, ignoreId?: string) {
  const { journeys, bookings } = await collections();
  if (!(await journeys.findOne({ _id: data.journeyId }, { projection: { _id: 1 } }))) {
    throw new DataError("Please choose a valid train.", 400);
  }
  const digits = pnrDigits(data.pnr);
  if (digits) {
    const others = await bookings
      .find(ignoreId ? { _id: { $ne: ignoreId } } : {}, { projection: { pnr: 1 } })
      .toArray();
    if (others.some((o) => pnrDigits(o.pnr) === digits)) {
      throw new DataError(`A ticket with PNR ${data.pnr} already exists.`, 409);
    }
  }
}

export async function createBooking(data: Omit<Booking, "_id">): Promise<Booking> {
  await assertBookingValid(data);
  const { bookings } = await collections();
  const doc: Booking = { _id: randomUUID(), ...data, updatedAt: new Date().toISOString() };
  await bookings.insertOne(doc);
  return doc;
}

export async function updateBooking(id: string, data: Omit<Booking, "_id">): Promise<void> {
  await assertBookingValid(data, id);
  const { bookings } = await collections();
  const res = await bookings.updateOne(
    { _id: id },
    { $set: { ...data, updatedAt: new Date().toISOString() } },
  );
  if (res.matchedCount === 0) throw new DataError("This ticket no longer exists.", 404);
}

export async function deleteBooking(id: string): Promise<void> {
  const { bookings } = await collections();
  await bookings.deleteOne({ _id: id });
}

// ---------- Settings ----------

export async function saveSettings(data: Settings): Promise<void> {
  const { settings } = await collections();
  await settings.updateOne({ _id: SETTINGS_ID }, { $set: data }, { upsert: true });
}
