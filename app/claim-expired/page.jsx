export default function ClaimExpired() {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-5">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(800px_400px_at_50%_-10%,rgba(255,93,108,0.08),transparent_60%)]" />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0f13] p-8 text-center shadow-2xl shadow-black/50">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-rose-400/30 bg-rose-400/10 text-rose-300">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-white">
          This claim link is invalid or has expired
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-400">
          Claim links are valid for 24 hours and can only be used once. Please ask the sender to
          generate a fresh link for you.
        </p>
      </div>
    </main>
  );
}