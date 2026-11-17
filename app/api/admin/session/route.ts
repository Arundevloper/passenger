import { NextResponse, type NextRequest } from "next/server";
import { jsonError, readJson } from "@/lib/api";
import {
  authConfigured,
  checkPassword,
  createSessionToken,
  isAdmin,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/auth";

/** Is the current browser logged in? */
export async function GET(req: NextRequest) {
  return Response.json({ loggedIn: isAdmin(req) }, { headers: { "Cache-Control": "no-store" } });
}

/** Log in with the admin password. */
export async function POST(req: NextRequest) {
  if (!authConfigured()) {
    return jsonError("Admin login is not set up. Add ADMIN_PASSWORD and SESSION_SECRET to the environment.", 500);
  }
  const body = (await readJson(req)) as { password?: unknown } | null;
  if (!checkPassword(body?.password)) {
    await new Promise((r) => setTimeout(r, 700)); // slow down guessing
    return jsonError("That password is not right.", 401);
  }
  const res = NextResponse.json({ loggedIn: true });
  res.cookies.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}

/** Log out. */
export async function DELETE() {
  const res = NextResponse.json({ loggedIn: false });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
