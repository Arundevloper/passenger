import type { NextRequest } from "next/server";
import { adminRoute, jsonError, readJson } from "@/lib/api";
import { createBooking } from "@/lib/data";
import { parseBooking } from "@/lib/validate";

export async function POST(req: NextRequest) {
  return adminRoute(req, async () => {
    const parsed = parseBooking(await readJson(req));
    if (!parsed.ok) return jsonError(parsed.error);
    return Response.json(await createBooking(parsed.value), { status: 201 });
  });
}
