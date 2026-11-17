import type { NextRequest } from "next/server";
import { adminRoute, jsonError, readJson } from "@/lib/api";
import { createJourney } from "@/lib/data";
import { parseJourney } from "@/lib/validate";

export async function POST(req: NextRequest) {
  return adminRoute(req, async () => {
    const parsed = parseJourney(await readJson(req));
    if (!parsed.ok) return jsonError(parsed.error);
    return Response.json(await createJourney(parsed.value), { status: 201 });
  });
}
