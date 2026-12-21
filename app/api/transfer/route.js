import { NextResponse } from "next/server";
import { vfetch, fail } from "../../../lib/vercel";
import { requireToken } from "../../../lib/session";

function getOrigin(req) {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto =
    req.headers.get("x-forwarded-proto") ||
    (host && host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function POST(req) {
  try {
    const token = await requireToken();
    const { projectId, teamId } = await req.json();
    if (!projectId) {
      return NextResponse.json({ error: "Missing project." }, { status: 400 });
    }

    const data = await vfetch(
      token,
      `/v1/projects/${encodeURIComponent(projectId)}/transfer-request`,
      { method: "POST", query: { teamId: teamId || undefined }, body: {} }
    );

    if (!data.code) {
      return NextResponse.json({ error: "Vercel did not return a transfer code." }, { status: 502 });
    }

    const returnUrl = `${getOrigin(req)}/claim-expired`;
    const claimUrl =
      `https://vercel.com/claim-deployment?code=${encodeURIComponent(data.code)}` +
      `&returnUrl=${encodeURIComponent(returnUrl)}`;

    return NextResponse.json({
      claimUrl,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000, // code is valid for 24 hours
    });
  } catch (e) {
    return fail(e);
  }
}