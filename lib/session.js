import crypto from "crypto";
import { cookies } from "next/headers";

export const COOKIE = "handoff_session";

function getKey() {
  const secret = process.env.SESSION_SECRET;
  return secret ? crypto.createHash("sha256").update(secret).digest() : null;
}

export function seal(token) {
  const key = getKey();
  if (!key) return token;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return "e." + Buffer.concat([iv, tag, enc]).toString("base64url");
}

export function unseal(value) {
  if (!value) return null;
  const key = getKey();
  const encrypted = value.startsWith("e.");
  if (!key) return encrypted ? null : value;
  if (!encrypted) return null;
  try {
    const buf = Buffer.from(value.slice(2), "base64url");
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const data = buf.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export async function getToken() {
  const jar = await cookies();
  return unseal(jar.get(COOKIE)?.value);
}

export async function requireToken() {
  const token = await getToken();
  if (!token) {
    const err = new Error("Not connected. Please connect your Vercel account.");
    err.status = 401;
    throw err;
  }
  return token;
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 8, // 8 hours
};