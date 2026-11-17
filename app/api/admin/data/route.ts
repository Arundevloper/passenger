import type { NextRequest } from "next/server";
import { adminRoute } from "@/lib/api";
import { getBookings, getJourneys, getSettings } from "@/lib/data";

export async function GET(req: NextRequest) {
  return adminRoute(req, async () => {
    const [journeys, bookings, settings] = await Promise.all([getJourneys(), getBookings(), getSettings()]);
    return Response.json({ journeys, bookings, settings }, { headers: { "Cache-Control": "no-store" } });
  });
}
