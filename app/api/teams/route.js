import { NextResponse } from "next/server";
import { vfetch, fail } from "../../../lib/vercel";
import { requireToken } from "../../../lib/session";

export async function GET() {
  try {
    const token = await requireToken();
    const data = await vfetch(token, "/v2/teams", { query: { limit: 100 } });
    const teams = (data.teams || []).map((t) => ({ id: t.id, name: t.name, slug: t.slug }));
    return NextResponse.json({ teams });
  } catch (e) {
    return fail(e);
  }
}