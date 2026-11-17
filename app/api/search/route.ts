import type { NextRequest } from "next/server";
import { jsonError } from "@/lib/api";
import { getBookings, getJourneys } from "@/lib/data";
import { searchAll } from "@/lib/search";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  try {
    const [journeys, bookings] = await Promise.all([getJourneys(), getBookings()]);
    return Response.json(searchAll(journeys, bookings, q), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[search]", err);
    return jsonError("Search is unavailable right now. Please try again in a minute.", 503);
  }
}
