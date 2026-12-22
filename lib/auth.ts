import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { query } from "./db";

const scryptAsync = promisify(scrypt) as (pw: string, salt: string, len: number) => Promise<Buffer>;
export const SESSION_DAYS = 30;

export type User = {
  id: number;
  email: string;
  address: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  diet: "veg" | "nonveg" | "jain" | "eggetarian";
  allergens: string[];
  budget: number;
};

// Stored as "salt:hash". The real password is never saved.
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = await scryptAsync(password, salt, 32);
  return `${salt}:${hash.toString("hex")}`;
}

export async function checkPassword(password: string, stored: string) {
  const [salt, hex] = stored.split(":");
  if (!salt || !hex) return false;
  const hash = await scryptAsync(password, salt, 32);
  return timingSafeEqual(hash, Buffer.from(hex, "hex"));
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

// The token goes to the user. Only its hash goes to the database.
export async function createToken(userId: number) {
  const token = randomBytes(32).toString("hex");
  await query(
    "INSERT INTO tokens (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))",
    [sha256(token), userId, SESSION_DAYS],
  );
  return token;
}

// Reads the token from "Authorization: Bearer x" (MCP) or the "session" cookie (website).
export function readToken(req: Request) {
  const header = req.headers.get("authorization");
  if (header?.startsWith("Bearer ")) return header.slice(7).trim();
  const cookie = req.headers.get("cookie") ?? "";
  return cookie.match(/(?:^|;\s*)session=([a-f0-9]+)/)?.[1] ?? null;
}

export async function getUser(req: Request): Promise<User | null> {
  const token = readToken(req);
  if (!token) return null;
  const rows = await query<User>(
    `SELECT u.id, u.email, u.address, u.city, u.lat, u.lng, u.diet, u.allergens, u.budget
     FROM tokens t JOIN users u ON u.id = t.user_id
     WHERE t.token_hash = $1 AND t.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0] ?? null;
}

export async function deleteToken(req: Request) {
  const token = readToken(req);
  if (token) await query("DELETE FROM tokens WHERE token_hash = $1", [sha256(token)]);
}

export function sessionCookie(token: string, maxAge = SESSION_DAYS * 86400) {
  const secure = process.env.VERCEL ? "; Secure" : "";
  return `session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
