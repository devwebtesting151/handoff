import { NextResponse } from "next/server";

const API = "https://api.vercel.com";

export async function vfetch(token, path, { method = "GET", query = {}, body } = {}) {
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!res.ok) {
    const err = new Error(data?.error?.message || `Vercel API error (${res.status})`);
    err.status = res.status;
    err.code = data?.error?.code;
    throw err;
  }
  return data;
}

export function fail(e) {
  const status = e?.status >= 400 && e?.status < 600 ? e.status : 500;
  return NextResponse.json({ error: e?.message || "Something went wrong" }, { status });
}