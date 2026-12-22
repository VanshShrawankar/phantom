import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Panel } from "../components/Panel";
import { arsenalApi, SEV_COLOR, type ToolGuide, type LaunchResult, type Cve } from "../lib/arsenal";

const CAT_COLOR: Record<string, string> = {
  recon: "#22d3ee",
  osint: "#22d3ee",
  web: "#00ff9c",
  scanning: "#f5a623",
  exploitation: "#ff3b4e",
};

export default function Arsenal() {
  const [tools, setTools] = useState<ToolGuide[]>([]);
  const [active, setActive] = useState<ToolGuide | null>(null);
  const [target, setTarget] = useState("http://localhost:3000");
  const [launch, setLaunch] = useState<LaunchResult | null>(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    arsenalApi.list().then((r) => {
      setTools(r.tools);
      setActive(r.tools[0] ?? null);
    });
  }, []);

  const cats = ["all", ...Array.from(new Set(tools.map((t) => t.category)))];
  const shown = filter === "all" ? tools : tools.filter((t) => t.category === filter);

  const doLaunch = async () => {
    if (!active) return;
    setLaunch(await arsenalApi.launch(active.slug, target));
  };

  const [product, setProduct] = useState("OpenSSL");
  const [cves, setCves] = useState<Cve[] | null>(null);
  const [cveSrc, setCveSrc] = useState("");
  const [cveLoading, setCveLoading] = useState(false);
  const lookupCve = async () => {
    setCveLoading(true);
    try {
      const r = await arsenalApi.cve(product);
      setCves(r.cves);
      setCveSrc(r.source);
    } finally {
      setCveLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tool Arsenal · Learn to Hack</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Each tool comes with a full guide and an ATT&CK mapping. Launches are
          scope-gated — the agent and you play by the same rules.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {cats.map((c) => (
          <button
            key={c}
            onClick={() => setFilter(c)}
            className={`rounded-md border px-3 py-1 font-mono text-xs capitalize ${
              filter === c ? "border-cyan-neon text-cyan-neon" : "border-line text-ink-muted hover:text-ink"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Grid */}
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-3">
          {shown.map((t, i) => (
            <motion.button
              key={t.slug}
              onClick={() => {
                setActive(t);
                setLaunch(null);
              }}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className={`panel p-4 text-left transition ${
                active?.slug === t.slug ? "shadow-glow ring-1 ring-cyan-neon/50" : "hover:border-cyan-neon/40"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-ink">{t.name}</span>
                <span
                  className="rounded px-1.5 py-0.5 text-[9px] uppercase tracking-wide"
                  style={{ color: CAT_COLOR[t.category], background: `${CAT_COLOR[t.category]}1a` }}
                >
                  {t.category}
                </span>
              </div>
              <p className="mt-2 text-xs text-ink-muted">{t.short}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {t.attack.map((a) => (
                  <span key={a} className="rounded bg-white/5 px-1 py-0.5 font-mono text-[9px] text-ink-muted">
                    {a}
                  </span>
                ))}
                {t.passive && (
                  <span className="rounded bg-green-neon/10 px-1 py-0.5 font-mono text-[9px] text-green-neon">
                    passive
                  </span>
                )}
              </div>
            </motion.button>
          ))}
        </div>

        {/* Guide panel */}
        <div className="lg:col-span-2">
          <AnimatePresence mode="wait">
            {active && (
              <motion.div
                key={active.slug}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
              >
                <Panel title={active.name} subtitle={active.short}>
                  <Section label="What it is" text={active.what} />
                  <Section label="When to use" text={active.when} />
                  <Section label="How it works" text={active.how} />
                  <div className="mt-3">
                    <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      Example
                    </div>
                    <code className="block rounded-lg border border-line bg-black/40 p-3 font-mono text-xs text-cyan-neon">
                      {active.example}
                    </code>
                  </div>

                  <div className="mt-4 border-t border-line pt-4">
                    <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      Scope-gated launch (dry-run · live in {active.available_phase})
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={target}
                        onChange={(e) => setTarget(e.target.value)}
                        className="flex-1 rounded-lg border border-line bg-black/30 px-3 py-2 font-mono text-xs outline-none focus:border-cyan-neon"
                      />
                      <button
                        onClick={doLaunch}
                        className="rounded-lg border border-cyan-neon/40 bg-cyan-neon/10 px-4 font-mono text-xs text-cyan-neon hover:bg-cyan-neon/20"
                      >
                        check
                      </button>
                    </div>
                    {launch && (
                      <div
                        className={`mt-3 rounded-lg border p-3 text-xs ${
                          launch.allowed
                            ? "border-green-neon/40 bg-green-neon/5"
                            : "border-danger/40 bg-danger/5"
                        }`}
                      >
                        <div className={`font-mono font-semibold ${launch.allowed ? "text-green-neon" : "text-danger"}`}>
                          {launch.allowed ? "● AUTHORIZED" : "● BLOCKED"} · {launch.classification}
                        </div>
                        <p className="mt-1 text-ink-muted">{launch.reason}</p>
                        <p className="mt-1 text-[10px] text-ink-muted">{launch.note}</p>
                      </div>
                    )}
                  </div>
                </Panel>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Vulnerability Knowledge Base */}
      <Panel title="Vulnerability Knowledge Base" subtitle="Match a product/version to known CVEs (NVD, cached, offline fallback)">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && lookupCve()}
            placeholder="e.g. OpenSSL 1.0.1, Apache 2.4.49, Log4j"
            className="flex-1 rounded-lg border border-line bg-black/30 px-4 py-2 font-mono text-sm outline-none focus:border-cyan-neon"
          />
          <button
            onClick={lookupCve}
            disabled={cveLoading}
            className="rounded-lg border border-cyan-neon/40 bg-cyan-neon/10 px-6 py-2 font-mono text-sm text-cyan-neon hover:bg-cyan-neon/20 disabled:opacity-50"
          >
            {cveLoading ? "searching…" : "lookup CVEs →"}
          </button>
        </div>
        {cves && (
          <div className="mt-4 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              source: {cveSrc} · {cves.length} result(s)
            </div>
            {cves.length === 0 && <p className="text-xs text-ink-muted">No CVEs found for that product.</p>}
            {cves.map((c) => (
              <div key={c.id} className="flex items-start gap-3 rounded-lg border border-line bg-black/20 p-3">
                <span
                  className="shrink-0 rounded px-2 py-1 font-mono text-[11px] font-semibold"
                  style={{
                    color: SEV_COLOR[c.severity ?? ""] ?? "#8b949e",
                    background: `${SEV_COLOR[c.severity ?? ""] ?? "#8b949e"}1a`,
                  }}
                >
                  {c.cvss ?? "—"} {c.severity ?? ""}
                </span>
                <div>
                  <div className="font-mono text-xs text-cyan-neon">{c.id}</div>
                  <p className="mt-0.5 text-xs text-ink-muted">{c.summary}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function Section({ label, text }: { label: string; text: string }) {
  return (
    <div className="mb-3">
      <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-ink-muted">{label}</div>
      <p className="text-xs leading-relaxed text-ink">{text}</p>
    </div>
  );
}
