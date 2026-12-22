"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { HandoffReceipts, useReceipts } from "./HandoffReceipt";
/* ───────────────────────── helpers ───────────────────────── */

async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Request failed");
    err.status = res.status;
    throw err;
  }
  return data;
}

function timeLeft(expiresAt, now) {
  const ms = expiresAt - now;
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function fmtDate(v) {
  if (!v) return "—";
  return new Date(v).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  }
}

function clientMessage(name, url) {
  return `Hi,\n\nI've prepared your Vercel project "${name}" for transfer to you.\n\nPlease open the link below, log in to Vercel (or create a free account), select the team that should receive the project, and click Transfer:\n\n${url}\n\nThe link expires in 24 hours. If it expires, let me know and I'll send a new one.`;
}

/* ───────────────────────── ui atoms ───────────────────────── */

const ICONS = {
  check: "M5 13l4 4L19 7",
  copy: "M8 8h10a2 2 0 012 2v10a2 2 0 01-2 2H8a2 2 0 01-2-2V10a2 2 0 012-2zM16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2",
  link: "M10 14a4 4 0 005.66 0l3-3a4 4 0 00-5.66-5.66l-1 1M14 10a4 4 0 00-5.66 0l-3 3a4 4 0 005.66 5.66l1-1",
  search: "M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z",
  x: "M6 6l12 12M18 6L6 18",
  logout: "M15 17l5-5-5-5M20 12H9M12 21H5a2 2 0 01-2-2V5a2 2 0 012-2h7",
  arrow: "M5 12h14M13 6l6 6-6 6",
  clock: "M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z",
  warn: "M12 9v4M12 17h.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z",
  external: "M14 4h6v6M20 4l-9 9M10 4H5a1 1 0 00-1 1v14a1 1 0 001 1h14a1 1 0 001-1v-5",
  sort: "M7 10l5-5 5 5M7 14l5 5 5-5",
  mail: "M4 6h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1zM3 7l9 6 9-6",
  git: "M6 3v12M18 9a3 3 0 100-6 3 3 0 000 6zM6 21a3 3 0 100-6 3 3 0 000 6zM18 9a9 9 0 01-9 9",
  globe: "M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18",
  box: "M21 8l-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8",
};

function Icon({ name, className = "h-4 w-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function Spinner({ className = "h-4 w-4" }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const focusRing =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#47d4ff]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#07080a]";

const btnPrimary = `inline-flex items-center justify-center gap-2 rounded-lg bg-[#e8ff47] px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-[#f1ff7a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
const btnCyan = `inline-flex items-center justify-center gap-2 rounded-lg bg-[#47d4ff] px-4 py-2.5 text-sm font-semibold text-[#00131a] transition hover:bg-[#7ae0ff] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
const btnGhost = `inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.07] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
const inputCls =
  "w-full rounded-lg border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 transition focus:border-[#47d4ff]/60 focus:outline-none focus:ring-4 focus:ring-[#47d4ff]/10";

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/logo.jpg" alt="" className="h-7 w-7 rounded-lg object-contain" />
      <span className="text-[17px] font-semibold tracking-tight text-white">Handoff</span>
    </div>
  );
}

function Background() {
  return (
    <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(900px_420px_at_12%_-10%,rgba(232,255,71,0.07),transparent_60%),radial-gradient(800px_420px_at_95%_0%,rgba(71,212,255,0.08),transparent_60%)]" />
  );
}

function Modal({ onClose, labelledBy, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-[#0d0f13] shadow-2xl shadow-black/60">
        {children}
      </div>
    </div>
  );
}

/* ───────────────────────── page ───────────────────────── */

export default function Home() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);

  const [tokenInput, setTokenInput] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [authError, setAuthError] = useState("");

  const [teams, setTeams] = useState([]);
  const [scope, setScope] = useState(""); // "" = personal account
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState({ key: "updated", dir: "desc" });
  const [error, setError] = useState("");

  const [modal, setModal] = useState(null); // { project, phase, link, error }
  const [links, setLinks] = useState([]); // in memory only
  const [toast, setToast] = useState("");
    const [now, setNow] = useState(0); // real time is set on the client in the effect below
const receipts = useReceipts(user?.id);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  const handleError = useCallback((e) => {
    if (e.status === 401) {
      setUser(null);
      setModal(null);
      setAuthError("Your session expired. Please reconnect.");
    } else {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    api("/api/auth")
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    api("/api/teams")
      .then((d) => setTeams(d.teams))
      .catch(handleError);
  }, [user, handleError]);

  const loadProjects = useCallback(() => {
    setLoadingProjects(true);
    setError("");
    api(`/api/projects${scope ? `?teamId=${encodeURIComponent(scope)}` : ""}`)
      .then((d) => setProjects(d.projects))
      .catch(handleError)
      .finally(() => setLoadingProjects(false));
  }, [scope, handleError]);

  useEffect(() => {
    if (user) loadProjects();
  }, [user, loadProjects]);

  async function connect(e) {
    e.preventDefault();
    setConnecting(true);
    setAuthError("");
    try {
      const d = await api("/api/auth", {
        method: "POST",
        body: JSON.stringify({ token: tokenInput }),
      });
      setTokenInput("");
      setUser(d.user);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setConnecting(false);
    }
  }

  async function disconnect() {
    await api("/api/auth", { method: "DELETE" }).catch(() => {});
    setUser(null);
    setTeams([]);
    setProjects([]);
    setLinks([]);
    setScope("");
    setModal(null);
  }

  async function generate(project) {
    setModal({ project, phase: "loading" });
    try {
      const d = await api("/api/transfer", {
        method: "POST",
        body: JSON.stringify({ projectId: project.id, teamId: scope || null }),
      });
      const link = { key: `${project.id}-${d.expiresAt}`, name: project.name, ...d };
      setLinks((prev) => [link, ...prev]);
      receipts.add(project, user.username || user.name);
      setModal((m) => (m && m.project.id === project.id ? { project, phase: "done", link } : m));
    } catch (err) {
      if (err.status === 401) return handleError(err);
      setModal((m) =>
        m && m.project.id === project.id ? { project, phase: "error", error: err.message } : m
      );
    }
  }

  async function copy(text, label) {
    const ok = await copyText(text);
    setToast(ok ? label : "Copy failed — select and copy manually");
  }

  function toggleSort(key) {
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }
    );
  }

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? projects.filter((p) => p.name.toLowerCase().includes(q)) : projects;
    const sorted = [...list].sort((a, b) => {
      const av = sort.key === "name" ? a.name.toLowerCase() : a.updatedAt || 0;
      const bv = sort.key === "name" ? b.name.toLowerCase() : b.updatedAt || 0;
      return av < bv ? -1 : av > bv ? 1 : 0;
    });
    return sort.dir === "asc" ? sorted : sorted.reverse();
  }, [projects, query, sort]);

  const activeLinks = links.filter((l) => l.expiresAt > now);
  const scopeLabel = scope
    ? teams.find((t) => t.id === scope)?.name || "Team"
    : user?.username || user?.name || "Personal";

  /* ───────── boot ───────── */
  if (booting) {
    return (
      <main className="flex min-h-screen items-center justify-center text-zinc-500">
        <Spinner className="h-6 w-6" />
      </main>
    );
  }

  /* ───────── connect screen ───────── */
  if (!user) {
    return (
      <main className="relative min-h-screen">
        <Background />
        <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-14 px-6 py-14 lg:grid-cols-[1.1fr_1fr]">
          <section>
            <Brand />
            <div className="mt-14 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-[#e8ff47]" />
              Secure project handoff for agencies &amp; freelancers
            </div>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl">
              Transfer Vercel projects to clients with{" "}
              <span className="bg-[linear-gradient(90deg,#e8ff47,#47d4ff)] bg-clip-text text-transparent">
                a single link.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-zinc-400">
              Connect your Vercel account, choose a project, and generate a one-time claim link.
              Your client signs in, picks their team, and ownership moves over — no exports, no
              manual re-deploys.
            </p>

            <ol className="mt-10 space-y-5">
              {[
                ["Connect", "Authorize with a Vercel access token. Nothing is stored on our side."],
                ["Choose", "Select the project from your personal account or any team."],
                ["Share", "Copy the claim link and send it to your client. It expires in 24 hours."],
              ].map(([title, text], i) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#47d4ff]/30 bg-[#47d4ff]/10 text-sm font-semibold text-[#47d4ff]">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{title}</p>
                    <p className="mt-0.5 text-sm text-zinc-400">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <form
              onSubmit={connect}
              className="rounded-2xl border border-white/10 bg-[#0d0f13]/90 p-7 shadow-2xl shadow-black/50 backdrop-blur"
            >
              <h2 className="text-lg font-semibold tracking-tight text-white">Connect your Vercel account</h2>
              <p className="mt-1.5 text-sm text-zinc-400">
                Paste an access token to list the projects you can transfer.
              </p>

              <label htmlFor="token" className="mt-6 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                Vercel access token
              </label>
              <div className="relative mt-2">
                <input
                  id="token"
                  type={showToken ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Paste your token"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  className={`${inputCls} pr-16 font-mono`}
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-zinc-400 transition hover:bg-white/10 hover:text-white"
                >
                  {showToken ? "Hide" : "Show"}
                </button>
              </div>

              {authError && (
                <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200">
                  <Icon name="warn" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button className={`${btnPrimary} mt-5 w-full`} disabled={connecting || !tokenInput.trim()}>
                {connecting ? (
                  <>
                    <Spinner /> Verifying token…
                  </>
                ) : (
                  <>
                    Connect Vercel <Icon name="arrow" />
                  </>
                )}
              </button>

              <a
                href="https://vercel.com/account/tokens"
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-sm text-[#47d4ff] transition hover:text-[#7ae0ff]"
              >
                Create a token on Vercel <Icon name="external" className="h-3.5 w-3.5" />
              </a>

              <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
                {[
                  "Token is kept in an httpOnly cookie for 8 hours.",
                  "No database. We never persist your token or projects.",
                  "Scope the token to the account or team that owns the project.",
                ].map((t) => (
                  <div key={t} className="flex items-start gap-2.5 text-[13px] text-zinc-400">
                    <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-[#e8ff47]" />
                    {t}
                  </div>
                ))}
              </div>
            </form>
          </section>
        </div>
      </main>
    );
  }

  /* ───────── dashboard ───────── */
  const initials = (user.username || user.name || "?").slice(0, 2).toUpperCase();

  const SortHead = ({ k, children, className = "" }) => (
    <button
      type="button"
      onClick={() => toggleSort(k)}
      className={`inline-flex items-center gap-1 text-left transition hover:text-white ${className}`}
    >
      {children}
      <Icon name="sort" className={`h-3 w-3 ${sort.key === k ? "text-[#e8ff47]" : "text-zinc-600"}`} />
    </button>
  );

  return (
    <main className="relative min-h-screen">
      <Background />

      {/* header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#07080a]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Brand />
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300 sm:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Vercel connected
            </span>
            <div className="flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] py-1 pl-1 pr-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[linear-gradient(135deg,#e8ff47,#47d4ff)] text-[11px] font-bold text-black">
                {initials}
              </span>
              <span className="max-w-[140px] truncate text-sm text-zinc-200">
                {user.username || user.name}
              </span>
            </div>
            <button onClick={disconnect} className={btnGhost} aria-label="Disconnect">
              <Icon name="logout" />
              <span className="hidden sm:inline">Disconnect</span>
            </button>
          </div>
        </div>
      </header>

      <div className="relative mx-auto max-w-6xl px-6 pb-24 pt-10">
        {/* title */}
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Project transfers</h1>
          <p className="text-sm text-zinc-400">
            Select a project and generate a claim link for your client.
          </p>
        </div>

        {/* stats */}
        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          {[
            ["Projects in scope", loadingProjects ? "…" : projects.length, "box"],
            ["Active claim links", activeLinks.length, "link"],
            ["Current scope", scopeLabel, "globe"],
          ].map(([label, value, icon]) => (
            <div key={label} className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
              <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-zinc-500">
                {label}
                <Icon name={icon} className="h-4 w-4 text-zinc-600" />
              </div>
              <div className="mt-2 truncate text-2xl font-semibold tracking-tight text-white">{value}</div>
            </div>
          ))}
        </div>

        {/* session links */}
        {links.length > 0 && (
          <section className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Claim links this session</h2>
              <span className="text-xs text-zinc-500">Cleared on refresh or disconnect</span>
            </div>
            <div className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-white/[0.025]">
              {links.map((l) => {
                const left = timeLeft(l.expiresAt, now);
                return (
                  <div key={l.key} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{l.name}</p>
                      <p className={`mt-0.5 flex items-center gap-1.5 text-xs ${left ? "text-[#47d4ff]" : "text-rose-300"}`}>
                        <Icon name="clock" className="h-3.5 w-3.5" />
                        {left ? `Expires in ${left}` : "Expired"}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        className={btnGhost}
                        disabled={!left}
                        onClick={() => copy(clientMessage(l.name, l.claimUrl), "Client message copied")}
                      >
                        <Icon name="mail" /> Message
                      </button>
                      <button
                        className={btnCyan}
                        disabled={!left}
                        onClick={() => copy(l.claimUrl, "Claim link copied")}
                      >
                        <Icon name="copy" /> Copy link
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <HandoffReceipts {...receipts} />

        {/* projects */}
        <section className="mt-8">
          <div className="mb-3 grid gap-3 sm:grid-cols-[260px_1fr_auto]">
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              aria-label="Account or team"
              className={inputCls}
            >
              <option value="">Personal — {user.username || user.name}</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  Team — {t.name}
                </option>
              ))}
            </select>
            <div className="relative">
              <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                placeholder="Search projects…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={`${inputCls} pl-10`}
              />
            </div>
            <button onClick={loadProjects} className={btnGhost} disabled={loadingProjects}>
              {loadingProjects ? <Spinner /> : "Refresh"}
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-3 flex items-start gap-2.5 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200">
              <Icon name="warn" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.025]">
            <div className="hidden grid-cols-[minmax(0,2fr)_1fr_minmax(0,1.4fr)_130px_170px] gap-4 border-b border-white/10 bg-white/[0.03] px-5 py-3 text-xs font-medium uppercase tracking-wider text-zinc-500 md:grid">
              <SortHead k="name">Project</SortHead>
              <span>Framework</span>
              <span>Repository</span>
              <SortHead k="updated">Updated</SortHead>
              <span className="text-right">Action</span>
            </div>

            {loadingProjects ? (
              <div className="divide-y divide-white/10">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex animate-pulse items-center gap-4 px-5 py-4">
                    <div className="h-4 w-1/4 rounded bg-white/10" />
                    <div className="h-4 w-16 rounded bg-white/5" />
                    <div className="hidden h-4 w-1/5 rounded bg-white/5 md:block" />
                    <div className="ml-auto h-8 w-28 rounded-lg bg-white/10" />
                  </div>
                ))}
              </div>
            ) : rows.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-16 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-zinc-500">
                  <Icon name="box" className="h-6 w-6" />
                </div>
                <p className="text-sm font-medium text-white">
                  {query ? "No projects match your search" : "No projects in this scope"}
                </p>
                <p className="mt-1 max-w-sm text-sm text-zinc-500">
                  {query
                    ? "Try a different name or clear the search."
                    : "Switch to another team above, or check that your token is scoped to the right account."}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {rows.map((p) => (
                  <li
                    key={p.id}
                    className="grid items-center gap-x-4 gap-y-2 px-5 py-4 transition hover:bg-white/[0.03] md:grid-cols-[minmax(0,2fr)_1fr_minmax(0,1.4fr)_130px_170px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{p.name}</p>
                      {p.domain && (
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-zinc-500">
                          <Icon name="globe" className="h-3 w-3 shrink-0" />
                          {p.domain}
                        </p>
                      )}
                    </div>
                    <div>
                      {p.framework ? (
                        <span className="inline-flex rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-xs text-zinc-300">
                          {p.framework}
                        </span>
                      ) : (
                        <span className="text-xs text-zinc-600">—</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      {p.repo ? (
                        <span className="flex items-center gap-1.5 truncate text-xs text-zinc-400">
                          <Icon name="git" className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                          <span className="truncate">{p.repo}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-zinc-600">—</span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-400">{fmtDate(p.updatedAt)}</div>
                    <div className="md:text-right">
                      <button className={`${btnPrimary} !px-3.5 !py-2`} onClick={() => setModal({ project: p, phase: "confirm" })}>
                        <Icon name="link" /> Create claim link
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="mt-6 text-xs leading-relaxed text-zinc-500">
            Your client needs a Vercel account. Transferring requires owner-level permission on your
            side, and plan limits on the receiving team can apply (for example Hobby vs Pro
            features).
          </p>
        </section>
      </div>

      {/* modal */}
      {modal && (
        <Modal onClose={() => setModal(null)} labelledBy="modal-title">
          <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {modal.phase === "done" ? "Claim link ready" : "Transfer project"}
              </p>
              <h3 id="modal-title" className="mt-1 truncate text-lg font-semibold tracking-tight text-white">
                {modal.project.name}
              </h3>
            </div>
            <button
              onClick={() => setModal(null)}
              aria-label="Close"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              <Icon name="x" className="h-5 w-5" />
            </button>
          </div>

          <div className="px-6 py-5">
            {modal.phase === "confirm" && (
              <>
                <ul className="space-y-3 text-sm text-zinc-300">
                  {[
                    "A one-time claim link will be generated for this project.",
                    "Anyone who opens the link can take ownership, so send it only to your client.",
                    "The link is valid for 24 hours.",
                  ].map((t) => (
                    <li key={t} className="flex gap-3">
                      <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-[#e8ff47]" />
                      {t}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex justify-end gap-2.5">
                  <button className={btnGhost} onClick={() => setModal(null)}>
                    Cancel
                  </button>
                  <button className={btnPrimary} onClick={() => generate(modal.project)}>
                    Generate link
                  </button>
                </div>
              </>
            )}

            {modal.phase === "loading" && (
              <div className="flex flex-col items-center gap-3 py-8 text-sm text-zinc-400">
                <Spinner className="h-7 w-7 text-[#47d4ff]" />
                Creating transfer request…
              </div>
            )}

            {modal.phase === "error" && (
              <>
                <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200">
                  <Icon name="warn" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{modal.error}</span>
                </div>
                <div className="mt-6 flex justify-end gap-2.5">
                  <button className={btnGhost} onClick={() => setModal(null)}>
                    Close
                  </button>
                  <button className={btnPrimary} onClick={() => generate(modal.project)}>
                    Try again
                  </button>
                </div>
              </>
            )}

            {modal.phase === "done" && (
              <>
                <label htmlFor="claim-url" className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Claim link
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="claim-url"
                    readOnly
                    value={modal.link.claimUrl}
                    onFocus={(e) => e.target.select()}
                    className={`${inputCls} font-mono text-xs`}
                  />
                  <button className={btnCyan} onClick={() => copy(modal.link.claimUrl, "Claim link copied")}>
                    <Icon name="copy" /> Copy
                  </button>
                </div>

                <div className="mt-3 flex items-center gap-1.5 text-xs text-[#47d4ff]">
                  <Icon name="clock" className="h-3.5 w-3.5" />
                  Expires in {timeLeft(modal.link.expiresAt, now) || "—"}
                </div>

                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-300/20 bg-amber-300/5 px-3.5 py-3 text-[13px] leading-relaxed text-amber-100/80">
                  <Icon name="warn" className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  Whoever opens this link first can claim the project. Share it only with your client.
                </div>

                <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                  <button
                    className={btnGhost}
                    onClick={() => copy(clientMessage(modal.project.name, modal.link.claimUrl), "Client message copied")}
                  >
                    <Icon name="mail" /> Copy client message
                  </button>
                  <button className={btnPrimary} onClick={() => setModal(null)}>
                    Done
                  </button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}

      {/* toast */}
      <div
        aria-live="polite"
        className={`pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 transition-all duration-200 ${
          toast ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#161a1f] px-4 py-2 text-sm text-white shadow-xl shadow-black/50">
          <Icon name="check" className="h-4 w-4 text-[#e8ff47]" />
          {toast || "Done"}
        </div>
      </div>
    </main>
  );
}