import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";

const ADMIN_COOKIE = "zoo_admin_session";
const VOTER_COOKIE = "zoo_voter_code";
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET must be set (min 16 chars)");
  }
  return secret;
}

function sign(value: string): string {
  const sig = crypto.createHmac("sha256", getSecret()).update(value).digest("base64url");
  return `${value}.${sig}`;
}

function verify(signed: string | undefined): string | null {
  if (!signed) return null;
  const idx = signed.lastIndexOf(".");
  if (idx <= 0) return null;
  const value = signed.slice(0, idx);
  const sig = signed.slice(idx + 1);
  const expected = crypto.createHmac("sha256", getSecret()).update(value).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return value;
}

export function verifyPassword(input: string, expected: string | undefined): boolean {
  if (!expected) return false;
  const h1 = crypto.createHash("sha256").update(input).digest();
  const h2 = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(h1, h2);
}

export function cookieOptions(maxAgeSeconds = 60 * 60 * 24 * 3) {
  const isHttps =
    process.env.VERCEL === "1" ||
    process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") === true;
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  return verify(store.get(ADMIN_COOKIE)?.value) === "admin";
}

export async function setAdminSession(): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_COOKIE, sign("admin"), cookieOptions());
}

export async function clearAdminSession(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

export async function getVoterCode(): Promise<string | null> {
  const store = await cookies();
  return verify(store.get(VOTER_COOKIE)?.value);
}

export async function setVoterCode(code: string): Promise<void> {
  const store = await cookies();
  store.set(VOTER_COOKIE, sign(code.trim().toUpperCase()), cookieOptions());
}

export async function clearVoterCode(): Promise<void> {
  const store = await cookies();
  store.delete(VOTER_COOKIE);
}

export function generateVoterCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}
