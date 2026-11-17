// Minimal single-admin auth: one password (ADMIN_PASSWORD) and an HMAC-signed,
// http-only session cookie. Changing ADMIN_PASSWORD or SESSION_SECRET logs everyone out.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE = "wt_admin";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function signingKey(): string | null {
  const secret = process.env.SESSION_SECRET;
  const password = process.env.ADMIN_PASSWORD;
  if (!secret || secret.length < 16 || !password) return null;
  return `${secret}:${password}`;
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function authConfigured(): boolean {
  return signingKey() !== null;
}

export function checkPassword(input: unknown): boolean {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || typeof input !== "string") return false;
  return safeEqual(input, password);
}

export function createSessionToken(): string {
  const key = signingKey();
  if (!key) throw new Error("ADMIN_PASSWORD / SESSION_SECRET are not set.");
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = `admin.${exp}`;
  return `${payload}.${sign(payload, key)}`;
}

export function isAdmin(req: NextRequest): boolean {
  const key = signingKey();
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!key || !token) return false;
  const cut = token.lastIndexOf(".");
  if (cut < 0) return false;
  const payload = token.slice(0, cut);
  if (!safeEqual(token.slice(cut + 1), sign(payload, key))) return false;
  const exp = Number(payload.split(".")[1]);
  return Number.isFinite(exp) && exp > Date.now() / 1000;
}
