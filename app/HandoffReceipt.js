"use client";

import { useCallback, useEffect, useState } from "react";
import { printReceipt } from "./printReceipt";

const OUTSIDE = [
  ["domain", "Domain registration and renewal billing"],
  ["dns", "DNS account"],
  ["database", "Database"],
  ["storage", "File storage (Blob or other)"],
  ["repo", "Git repository"],
  ["keys", "Accounts behind API keys and env variables"],
  ["services", "Other paid services (email, analytics, etc.)"],
];

const CHECKS = [
  ["moved", "Project appears in the client's Vercel team"],
  ["integrations", "Integrations and storage reconnected (or not used)"],
  ["published", "Client made a tiny edit and published it"],
];

export function useReceipts(userId) {
  const key = userId ? `handoff_receipts_${userId}` : null;
  const [items, setItems] = useState([]);

  useEffect(() => {
    try {
      setItems(key ? JSON.parse(localStorage.getItem(key)) || [] : []);
    } catch {
      setItems([]);
    }
  }, [key]);

  const change = useCallback(
    (fn) =>
      setItems((prev) => {
        const next = fn(prev);
        try {
          if (key) localStorage.setItem(key, JSON.stringify(next));
        } catch {}
        return next;
      }),
    [key]
  );

  const add = (project, sender) =>
    change((prev) =>
      prev.some((r) => r.id === project.id)
        ? prev // keep what was already filled in
        : [
            {
              id: project.id,
              project: project.name,
              domain: project.domain,
              repo: project.repo,
              sender,
              client: "",
              owners: {},
              checks: {},
              notes: "",
            },
            ...prev,
          ]
    );

  const update = (id, patch) =>
    change((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const remove = (id) => change((prev) => prev.filter((r) => r.id !== id));

  return { items, add, update, remove };
}

function ownerText(r, value) {
  if (value === "sender") return r.sender || "Sender";
  if (value === "client") return r.client || "Client";
  if (value === "none") return "Not used";
  return "UNKNOWN";
}

function receiptText(r) {
  const client = r.client || "the client";
  return [
    `HANDOFF RECEIPT: ${r.project}`,
    `From: ${r.sender || "Sender"}   To: ${client}`,
    `Updated: ${new Date().toLocaleString()}`,
    r.checks.moved
      ? `Status: sender marked the project as moved to ${client}.`
      : "Status: transfer NOT yet confirmed.",
    r.domain ? `Domain: ${r.domain}` : null,
    r.repo ? `Repository: ${r.repo}` : null,
    "",
    "WHO OWNS OR PAYS (entered by hand, not verified with Vercel)",
    ...OUTSIDE.map(([k, label]) => `- ${label}: ${ownerText(r, r.owners[k])}`),
    "",
    "CHECKLIST",
    ...CHECKS.map(([k, label]) => `[${r.checks[k] ? "x" : " "}] ${label}`),
    "",
    r.notes ? `Notes: ${r.notes}` : null,
    r.checks.published ? null : `Next: ${client} makes a tiny edit and publishes it.`,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

function download(r) {
  const url = URL.createObjectURL(new Blob([receiptText(r)], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `handoff-${r.project}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

const field =
  "w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-zinc-100";
const button =
  "rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-200 hover:bg-white/10";

export function HandoffReceipts({ items, update, remove }) {
  const [copied, setCopied] = useState("");

  if (!items.length) return null;

  async function copy(r) {
    try {
      await navigator.clipboard.writeText(receiptText(r));
      setCopied(r.id);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      download(r);
    }
  }

  return (
    <section className="mt-8 space-y-3">
      <h2 className="text-sm font-semibold text-white">Handoff receipts</h2>
      {items.map((r) => (
        <details key={r.id} className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
          <summary className="cursor-pointer text-sm font-medium text-white">
            {r.project}
            <span className="ml-2 text-xs text-zinc-500">
              {OUTSIDE.filter(([k]) => !r.owners[k]).length} owners unknown
            </span>
          </summary>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[["sender", "Your name"], ["client", "Client name"]].map(([k, label]) => (
              <label key={k} className="text-xs text-zinc-400">
                {label}
                <input
                  className={`${field} mt-1`}
                  value={r[k]}
                  onChange={(e) => update(r.id, { [k]: e.target.value })}
                />
              </label>
            ))}

            {OUTSIDE.map(([k, label]) => (
              <label key={k} className="text-xs text-zinc-400">
                {label}
                <select
                  className={`${field} mt-1`}
                  value={r.owners[k] || ""}
                  onChange={(e) => update(r.id, { owners: { ...r.owners, [k]: e.target.value } })}
                >
                  <option value="">Unknown</option>
                  <option value="sender">{r.sender || "Sender"}</option>
                  <option value="client">{r.client || "Client"}</option>
                  <option value="none">Not used</option>
                </select>
              </label>
            ))}
          </div>

          <div className="mt-4 space-y-2">
            {CHECKS.map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 text-sm text-zinc-300">
                <input
                  type="checkbox"
                  checked={!!r.checks[k]}
                  onChange={(e) => update(r.id, { checks: { ...r.checks, [k]: e.target.checked } })}
                />
                {label}
              </label>
            ))}
          </div>

          <textarea
            className={`${field} mt-4`}
            placeholder="Notes (no passwords or keys)"
            value={r.notes}
            onChange={(e) => update(r.id, { notes: e.target.value })}
          />

          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={button} onClick={() => copy(r)}>
              {copied === r.id ? "Copied" : "Copy receipt"}
            </button>
         <button
  type="button"
  className={button}
  onClick={() =>
    printReceipt(
      r,
      OUTSIDE.map(([k, label]) => [label, ownerText(r, r.owners[k])]),
      CHECKS.map(([k, label]) => [label, !!r.checks[k]])
    )
  }
>
  Save as PDF
</button>
            <button type="button" className={button} onClick={() => remove(r.id)}>
              Delete
            </button>
          </div>
        </details>
      ))}
    </section>
  );
}