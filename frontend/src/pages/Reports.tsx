import { useEffect, useState } from "react";
import { Panel } from "../components/Panel";

interface RunRow {
  run_id: string;
  target: string;
  mode: string;
  status: string;
  findings: number;
  created_at: string;
}

export default function Reports() {
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [domain, setDomain] = useState("example.com");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/runs").then((r) => r.json()).then((d) => setRuns(d.runs ?? [])).catch(() => {});
  }, []);

  const download = (url: string, filename: string, body?: object) => async () => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: body ? "POST" : "GET",
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      alert("Report failed: " + e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Per-run pentest PDFs and passive OSINT PDFs. Each opens with a scope &
          authorization statement.
        </p>
      </div>

      <Panel title="OSINT Report" subtitle="Passive, advisory report for any domain" index={0}>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="flex-1 rounded-lg border border-line bg-black/30 px-4 py-2 font-mono text-sm outline-none focus:border-cyan-neon"
          />
          <button
            onClick={download("/api/recon/report", `phantom-osint-${domain}.pdf`, { target: domain })}
            disabled={busy}
            className="rounded-lg border border-cyan-neon/40 bg-cyan-neon/10 px-6 py-2 font-mono text-sm text-cyan-neon hover:bg-cyan-neon/20 disabled:opacity-50"
          >
            {busy ? "generating…" : "download PDF ↓"}
          </button>
        </div>
      </Panel>

      <Panel title="Run Reports" subtitle="Download a PDF for any completed agent run" index={1}>
        {runs.length === 0 ? (
          <p className="text-sm text-ink-muted">No runs yet — launch an agent run first.</p>
        ) : (
          <div className="space-y-1.5">
            {runs.map((r) => (
              <div key={r.run_id} className="flex items-center gap-3 border-b border-line/40 py-2 text-sm">
                <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase text-cyan-neon">
                  {r.mode}
                </span>
                <span className="font-mono text-xs text-ink">{r.target}</span>
                <span className={`font-mono text-[11px] ${r.status === "refused" ? "text-danger" : "text-green-neon"}`}>
                  {r.status}
                </span>
                <span className="font-mono text-[11px] text-ink-muted">{r.findings} findings</span>
                <button
                  onClick={download(`/api/runs/${r.run_id}/report`, `phantom-run-${r.run_id}.pdf`)}
                  disabled={busy}
                  className="ml-auto rounded-md border border-line px-3 py-1 font-mono text-[11px] text-ink-muted hover:border-cyan-neon hover:text-cyan-neon disabled:opacity-50"
                >
                  PDF ↓
                </button>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
