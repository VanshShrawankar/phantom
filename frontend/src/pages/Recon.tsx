import { useState } from "react";
import { motion } from "framer-motion";
import { Panel, Stat } from "../components/Panel";
import SurfaceMap from "../components/SurfaceMap";
import { runRecon, type ReconResult } from "../lib/recon";

const EXPO_COLOR = { low: "green", medium: "cyan", high: "danger" } as const;

function KV({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line/50 py-1 text-xs">
      <span className="text-ink-muted">{k}</span>
      <span className="text-right font-mono text-ink">{v || "—"}</span>
    </div>
  );
}

export default function Recon() {
  const [target, setTarget] = useState("example.com");
  const [result, setResult] = useState<ReconResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = async () => {
    setLoading(true);
    setErr(null);
    try {
      const r = await runRecon(target);
      if (r.error) setErr(r.error);
      setResult(r.error ? null : r);
    } catch (e) {
      setErr(String(e));
    } finally {
      setLoading(false);
    }
  };

  const s = result?.surface.summary;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reconnaissance · OSINT</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Passive intelligence on any domain — public sources only, rate-limited,
          robots-aware. <span className="text-cyan-neon">Advisory, not an attack.</span>
        </p>
      </div>

      <Panel index={0}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && run()}
            placeholder="example.com"
            className="flex-1 rounded-lg border border-line bg-black/30 px-4 py-2.5 font-mono text-sm outline-none focus:border-cyan-neon"
          />
          <button
            onClick={run}
            disabled={loading}
            className="rounded-lg border border-cyan-neon/40 bg-cyan-neon/10 px-6 py-2.5 font-mono text-sm text-cyan-neon shadow-glow hover:bg-cyan-neon/20 disabled:opacity-50"
          >
            {loading ? "scanning passively…" : "run recon →"}
          </button>
        </div>
        {err && <p className="mt-3 font-mono text-xs text-danger">✗ {err}</p>}
      </Panel>

      {result && s && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Subdomains" value={String(s.subdomains)} accent="cyan" />
            <Stat label="Hosts" value={String(s.hosts)} accent="cyan" />
            <Stat label="Technologies" value={String(s.technologies)} accent="cyan" />
            <Stat
              label="Exposure"
              value={s.exposure.toUpperCase()}
              accent={EXPO_COLOR[s.exposure]}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Panel title="Attack-Surface Map" subtitle="Advisory exposure graph" index={1} className="lg:col-span-3">
              <SurfaceMap nodes={result.surface.nodes} edges={result.surface.edges} />
            </Panel>

            <div className="space-y-6 lg:col-span-2">
              <Panel title="Exposure Indicators" subtitle={result.breach.note} index={2}>
                {result.breach.indicators.length === 0 ? (
                  <p className="text-xs text-green-neon">No advisory signals found.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {result.breach.indicators.map((x, i) => (
                      <motion.li
                        key={i}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="flex gap-2 text-xs text-ink-muted"
                      >
                        <span className="text-sev-medium">▲</span> {x}
                      </motion.li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="DNS & Email Auth" index={3}>
                <KV k="A records" v={(result.dns.records.A || []).join(", ")} />
                <KV k="MX" v={(result.dns.records.MX || []).length} />
                <KV k="Name servers" v={(result.dns.records.NS || []).length} />
                <KV
                  k="SPF"
                  v={
                    <span className={result.dns.email_auth.spf ? "text-green-neon" : "text-danger"}>
                      {result.dns.email_auth.spf ? "present" : "missing"}
                    </span>
                  }
                />
                <KV
                  k="DMARC"
                  v={
                    <span className={result.dns.email_auth.dmarc ? "text-green-neon" : "text-danger"}>
                      {result.dns.email_auth.dmarc ? "present" : "missing"}
                    </span>
                  }
                />
              </Panel>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Panel title="Hosting / ASN" index={4}>
              <KV k="IP" v={String(result.asn.ip ?? "—")} />
              <KV k="ASN" v={String(result.asn.asn ?? "—")} />
              <KV k="Network" v={String(result.asn.asn_name ?? "—")} />
              <KV k="Country" v={String(result.asn.country ?? "—")} />
            </Panel>

            <Panel title="Tech & Security Headers" index={5}>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {(result.tech.technologies || []).map((t, i) => (
                  <span key={i} className="rounded border border-sev-high/30 bg-sev-high/10 px-2 py-0.5 font-mono text-[11px] text-sev-high">
                    {t.value}
                  </span>
                ))}
              </div>
              {(result.tech.missing_security_headers || []).map((h) => (
                <KV key={h} k={h} v={<span className="text-danger">missing</span>} />
              ))}
            </Panel>

            <Panel title="Archive & Subdomains" index={6}>
              <KV k="Wayback snapshots" v={String(result.archive.snapshot_count ?? 0)} />
              <KV k="First seen" v={String(result.archive.first_seen ?? "—")} />
              <KV k="Subdomains (crt.sh)" v={String(result.subdomains.count ?? 0)} />
              <div className="mt-2 max-h-28 overflow-auto font-mono text-[11px] text-ink-muted">
                {(result.subdomains.subdomains || []).slice(0, 30).map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
