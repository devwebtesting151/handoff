import { NextResponse } from "next/server";
import { vfetch, fail } from "../../../lib/vercel";
import { requireToken } from "../../../lib/session";

export async function GET(req) {
  try {
    const token = await requireToken();
    const teamId = new URL(req.url).searchParams.get("teamId") || undefined;

    const all = [];
    let until;
    for (let i = 0; i < 10; i++) {
      const data = await vfetch(token, "/v9/projects", {
        query: { teamId, limit: 100, until },
      });
      all.push(...(data.projects || []));
      if (!data.pagination?.next) break;
      until = data.pagination.next;
    }

    const projects = all.map((p) => ({
      id: p.id,
      name: p.name,
      framework: p.framework || null,
      updatedAt: p.updatedAt || p.createdAt || null,
      repo: p.link?.repo ? `${p.link.org || ""}/${p.link.repo}`.replace(/^\//, "") : null,
      domain: p.targets?.production?.alias?.[0] || null,
    }));

    return NextResponse.json({ projects });
  } catch (e) {
    return fail(e);
  }
}