import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { vfetch, fail } from "../../../lib/vercel";
import { COOKIE, cookieOptions, getToken, seal } from "../../../lib/session";

function publicUser(u) {
  return { id: u.id || u.uid, name: u.name || null, username: u.username, email: u.email };
}

// Current session
export async function GET() {
  const token = await getToken();
  if (!token) return NextResponse.json({ user: null });
  try {
    const data = await vfetch(token, "/v2/user");
    return NextResponse.json({ user: publicUser(data.user) });
  } catch (e) {
    if (e.status === 401 || e.status === 403) return NextResponse.json({ user: null });
    return fail(e);
  }
}

// Connect: verify the token against Vercel, then store it in an httpOnly cookie
export async function POST(req) {
  try {
    const { token } = await req.json();
    const clean = String(token || "").trim();
    if (!clean) {
      return NextResponse.json({ error: "Paste your Vercel access token." }, { status: 400 });
    }
    let data;
    try {
      data = await vfetch(clean, "/v2/user");
    } catch (e) {
      if (e.status === 401 || e.status === 403) {
        return NextResponse.json(
          { error: "Vercel rejected that token. Check it and try again." },
          { status: 401 }
        );
      }
      throw e;
    }
    const jar = await cookies();
    jar.set(COOKIE, seal(clean), cookieOptions);
    return NextResponse.json({ user: publicUser(data.user) });
  } catch (e) {
    return fail(e);
  }
}

// Disconnect
export async function DELETE() {
  const jar = await cookies();
  jar.delete(COOKIE);
  return NextResponse.json({ ok: true });
}