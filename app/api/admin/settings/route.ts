import type { NextRequest } from "next/server";
import { adminRoute, jsonError, readJson } from "@/lib/api";
import { saveSettings } from "@/lib/data";
import { parseSettings } from "@/lib/validate";

export async function PUT(req: NextRequest) {
  return adminRoute(req, async () => {
    const parsed = parseSettings(await readJson(req));
    if (!parsed.ok) return jsonError(parsed.error);
    await saveSettings(parsed.value);
    return Response.json({ ok: true });
  });
}
