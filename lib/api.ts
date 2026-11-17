// Helpers shared by route handlers.

import type { NextRequest } from "next/server";
import { isAdmin } from "./auth";
import { DataError } from "./data";

export function jsonError(error: string, status = 400) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

/** Runs an admin-only handler: checks the session and turns thrown errors into JSON. */
export async function adminRoute(req: NextRequest, handler: () => Promise<Response>): Promise<Response> {
  if (!isAdmin(req)) return jsonError("Your session has expired. Please log in again.", 401);
  try {
    return await handler();
  } catch (err) {
    if (err instanceof DataError) return jsonError(err.message, err.status);
    console.error("[admin api]", err);
    return jsonError("Something went wrong talking to the database. Please try again.", 500);
  }
}
