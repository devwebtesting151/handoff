const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

export function printReceipt(r, owners, checks) {
  const client = r.client || "Client";
  const sender = r.sender || "Sender";
  const moved = r.checks.moved;

  const html = `<!doctype html><html><head><meta charset="utf-8">
<title>Handoff receipt - ${esc(r.project)}</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { background: #07080a; color: #f4f4f5; font: 12px/1.5 system-ui, "Segoe UI", Arial, sans-serif; }
  .page { width: 100%; border-collapse: collapse; }
  .space { height: 14mm; }
  .body { padding: 0 14mm; }
  .bar { height: 4px; border-radius: 4px; background: linear-gradient(90deg, #e8ff47, #47d4ff); }
  .brand { margin-top: 14px; font-weight: 600; color: #47d4ff; }
  h1 { font-size: 26px; margin-top: 4px; overflow-wrap: anywhere; }
  h2 { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: #a1a1aa; margin: 22px 0 8px; }
  .muted { color: #a1a1aa; }
  .status { display: inline-block; margin-top: 10px; padding: 4px 12px; border-radius: 99px;
    border: 1px solid ${moved ? "#e8ff47" : "#fcd34d"}; color: ${moved ? "#e8ff47" : "#fcd34d"}; }
  .card { background: #0d0f13; border: 1px solid #24272e; border-radius: 10px; padding: 4px 14px; }
  .row { display: flex; justify-content: space-between; gap: 16px; padding: 8px 0;
    border-bottom: 1px solid #1d2026; break-inside: avoid; overflow-wrap: anywhere; }
  .row:last-child { border: 0; }
  .unknown { color: #fcd34d; font-weight: 600; }
  .done { color: #e8ff47; }
</style></head><body>
<table class="page"><thead><tr><td class="space"></td></tr></thead>
<tfoot><tr><td class="space"></td></tr></tfoot><tbody><tr><td class="body">
  <div class="bar"></div>
    <div class="brand" style="display:flex;align-items:center;gap:8px">
    <img src="${window.location.origin}/logo.JPG" alt=""
      style="width:32px;height:32px;object-fit:contain;border-radius:8px">
    <span>Handoff</span>
  </div>
  <h1>${esc(r.project)}</h1>
  <p class="muted">From ${esc(sender)} to ${esc(client)} &middot; ${esc(new Date().toLocaleDateString())}</p>
  <p class="status">${moved ? "Marked as moved by sender" : "Transfer not yet confirmed"}</p>

  <h2>Project</h2>
  <div class="card">
    <div class="row"><span class="muted">Domain</span><span>${esc(r.domain || "Not listed")}</span></div>
    <div class="row"><span class="muted">Repository</span><span>${esc(r.repo || "Not listed")}</span></div>
  </div>

  <h2>Who owns or pays</h2>
  <div class="card">${owners
    .map(
      ([label, value]) =>
        `<div class="row"><span>${esc(label)}</span><span class="${value === "UNKNOWN" ? "unknown" : ""}">${esc(value)}</span></div>`
    )
    .join("")}</div>

  <h2>Checklist</h2>
  <div class="card">${checks
    .map(
      ([label, done]) =>
        `<div class="row"><span>${esc(label)}</span><span class="${done ? "done" : "unknown"}">${done ? "Done" : "Pending"}</span></div>`
    )
    .join("")}</div>

  ${r.notes ? `<h2>Notes</h2><div class="card"><p style="padding:8px 0;white-space:pre-wrap;overflow-wrap:anywhere">${esc(r.notes)}</p></div>` : ""}

  <p class="muted" style="margin-top:22px">Ownership and checklist entries were entered by hand and are not verified with Vercel.</p>
</td></tr></tbody></table></body></html>`;

  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  frame.onload = () => {
    const oldTitle = document.title;
    document.title = `handoff-${r.project}`; // suggested PDF file name
    frame.contentWindow.onafterprint = () => {
      document.title = oldTitle;
      frame.remove();
    };
    frame.contentWindow.focus();
    frame.contentWindow.print();
  };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}