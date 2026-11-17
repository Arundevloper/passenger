import type { NextRequest } from "next/server";
import { adminRoute, jsonError, readJson } from "@/lib/api";
import { deleteJourney, updateJourney } from "@/lib/data";
import { parseJourney } from "@/lib/validate";

export async function PUT(req: NextRequest, ctx: RouteContext<"/api/admin/journeys/[id]">) {
  return adminRoute(req, async () => {
    const { id } = await ctx.params;
    const parsed = parseJourney(await readJson(req));
    if (!parsed.ok) return jsonError(parsed.error);
    await updateJourney(id, parsed.value);
    return Response.json({ ok: true });
  });
}

export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/admin/journeys/[id]">) {
  return adminRoute(req, async () => {
    const { id } = await ctx.params;
    await deleteJourney(id);
    return Response.json({ ok: true });
  });
}
