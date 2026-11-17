import type { NextRequest } from "next/server";
import { adminRoute, jsonError, readJson } from "@/lib/api";
import { deleteBooking, updateBooking } from "@/lib/data";
import { parseBooking } from "@/lib/validate";

export async function PUT(req: NextRequest, ctx: RouteContext<"/api/admin/bookings/[id]">) {
  return adminRoute(req, async () => {
    const { id } = await ctx.params;
    const parsed = parseBooking(await readJson(req));
    if (!parsed.ok) return jsonError(parsed.error);
    await updateBooking(id, parsed.value);
    return Response.json({ ok: true });
  });
}

export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/admin/bookings/[id]">) {
  return adminRoute(req, async () => {
    const { id } = await ctx.params;
    await deleteBooking(id);
    return Response.json({ ok: true });
  });
}
