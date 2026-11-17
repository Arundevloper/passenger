// Shared types used by both the server (API routes, DB) and the browser.

export type Direction = "going" | "return";
export type Sex = "M" | "F" | "";

export const STATUSES = ["CNF", "RAC", "RLWL", "GNWL", "PQWL", "RSWL", "WL", "CAN", ""] as const;
export type TicketStatus = (typeof STATUSES)[number];

export const BERTHS = ["Lower", "Middle", "Upper", "Side Lower", "Side Upper", ""] as const;
export type Berth = (typeof BERTHS)[number];

/** One traveller on a ticket (PNR). */
export interface Passenger {
  id: string;
  name: string;
  age: number | null;
  sex: Sex;
  status: TicketStatus;
  coach: string;
  seat: string;
  berth: Berth;
  /** Waitlist / RAC number, e.g. "1" for RLWL/1. */
  waitNo: string;
}

/** A train leg, e.g. 12994 Nagpur → Vadodara on 1 Dec. */
export interface Journey {
  _id: string;
  direction: Direction;
  trainNo: string;
  trainName: string;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, optional */
  departureTime: string;
  notes: string;
}

/** A ticket (one PNR) on a journey, holding up to ~6 passengers. */
export interface Booking {
  _id: string;
  journeyId: string;
  pnr: string;
  ticketType: string;
  quota: string;
  /** Overrides the journey's "from" station for this ticket (e.g. boarding at Surat). */
  boardingName: string;
  boardingCode: string;
  notes: string;
  passengers: Passenger[];
  updatedAt?: string;
}

export interface Contact {
  name: string;
  phone: string;
}

export interface Settings {
  title: string;
  subtitle: string;
  message: string;
  contacts: Contact[];
}

// ---------- Public search results ----------

export type PublicJourney = Omit<Journey, "_id">;

export interface SeatInfo {
  status: TicketStatus;
  coach: string;
  seat: string;
  berth: Berth;
  waitNo: string;
}

export interface Companion {
  name: string;
  age: number | null;
  sex: Sex;
}

export interface Trip {
  journey: PublicJourney;
  pnr: string;
  ticketType: string;
  quota: string;
  boardingName: string;
  boardingCode: string;
  seat: SeatInfo;
  age: number | null;
  companions: Companion[];
}

export interface GuestResult {
  key: string;
  name: string;
  age: number | null;
  sex: Sex;
  match: "exact" | "similar";
  trips: Trip[];
}

export interface BookingResult {
  pnr: string;
  ticketType: string;
  quota: string;
  boardingName: string;
  boardingCode: string;
  journey: PublicJourney;
  passengers: (SeatInfo & Companion)[];
}

export interface SearchResponse {
  query: string;
  mode: "name" | "pnr";
  guests: GuestResult[];
  bookings: BookingResult[];
}
