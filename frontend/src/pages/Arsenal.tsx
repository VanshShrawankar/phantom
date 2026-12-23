import { useEffect, useState } from "react";
import { Badge, SeverityBadge } from "../components/ui/Badge";
import Button from "../components/ui/Button";
import { Card, CardButton, ErrorNote, Group, IconTile, PageHeader } from "../components/ui/Card";
import Disclosure from "../components/ui/Disclosure";
import Drawer from "../components/ui/Drawer";
import type { IconName } from "../components/ui/Icon";
import Segmented from "../components/ui/Segmented";
import Verdict from "../components/ui/Verdict";
import { arsenalApi, type Cve, type LaunchResult, type ToolGuide } from "../lib/arsenal";
import { useRun } from "../state/RunProvider";
import { palette } from "../theme/palette";

const CATEGORY: Record<string, string> = {
  all: "All",
  osint: "Public info",
  recon: "Recon",
  web: "Web",
  scanning: "Scanning",
  exploitation: "Exploitation",
};

const ICON: Record<string, IconName> = {
  osint: "globe",
  recon: "search",
  web: "path",
  scanning: "target",
  exploitation: "bolt",
};

export default function Arsenal() {
  const [view, setView] = useState<"tools" | "cve">("tools");
  return (
    <>
      <PageHeader
        title="Tool Arsenal"
        blurb={
          view === "tools"
            ? "The tools security testers use, each with a short guide. Select one to learn how it works."
            : "Search a product to see its publicly known vulnerabilities."
        }
        action={
          <Segmented
            label="View"
            value={view}
            onChange={setView}
            options={[
              { id: "tools", label: "Tools" },
              { id: "cve", label: "Known vulnerabilities" },
            ]}
          />
        }
      />
      {view === "tools" ? <Tools /> : <CveSearch />}
    </>
  );
}

function Tools() {
  const [tools, setTools] = useState<ToolGuide[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState("all");
  const [active, setActive] = useState<ToolGuide | null>(null);

  useEffect(() => {
    arsenalApi.list().then((r) => setTools(r.tools)).catch(() => setFailed(true));
  }, []);

  if (failed) return <ErrorNote>Couldn't load the tools. Check that the backend is running.</ErrorNote>;
  if (tools === null) {
    // Loading: show placeholder cards so the layout doesn't jump when data lands.
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading tools">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="card shimmer h-[168px]" />
        ))}
      </div>
    );
  }

  const categories = ["all", ...new Set(tools.map((t) => t.category))];
  const shown = filter === "all" ? tools : tools.filter((t) => t.category === filter);

  return (
    <>
      <Segmented
        label="Category"
        value={filter}
        onChange={setFilter}
        options={categories.map((c) => ({ id: c, label: CATEGORY[c] ?? c }))}
      />
      <Group key={`${filter}-${tools.length}`} className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((t) => (
          <CardButton key={t.slug} onClick={() => setActive(t)}>
            <div className="flex items-center gap-4">
              <IconTile icon={ICON[t.category] ?? "tools"} />
              <div className="min-w-0">
                <h2 className="text-heading">{t.name}</h2>
                <span className="text-[14px] text-ink-soft">{CATEGORY[t.category] ?? t.category}</span>
              </div>
            </div>
            <p className="mt-5 text-[15px] leading-relaxed text-ink-soft">{t.short}</p>
          </CardButton>
        ))}
      </Group>
      <Drawer open={!!active} onClose={() => setActive(null)} label={active?.name ?? "Tool"}>
        {active && <Guide key={active.slug} tool={active} />}
      </Drawer>
    </>
  );
}

function Guide({ tool }: { tool: ToolGuide }) {
  const run = useRun();
  const [target, setTarget] = useState(run.target);
  const [result, setResult] = useState<LaunchResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<"check" | "run" | null>(null);

  const go = async (execute: boolean) => {
    setFailed(false);
    setBusy(execute ? "run" : "check");
    try {
      setResult(await arsenalApi.launch(tool.slug, target, execute));
    } catch {
      setResult(null);
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    await go(false);
  };

  return (
    <>
      <Badge color={tool.passive ? palette.ok : palette.warn}>
        {tool.passive ? "Passive: only reads public info" : "Active: touches the target"}
      </Badge>
      <h2 className="clear-both pt-5 text-[1.75rem] font-semibold tracking-tight">{tool.name}</h2>
      <p className="mt-3 leading-relaxed">{tool.what}</p>

      <h3 className="mt-8 text-heading">When to use it</h3>
      <p className="mt-2 leading-relaxed text-ink-soft">{tool.when}</p>

      <div className="mt-8 border-t border-line">
        <Disclosure title="How it works">
          <p className="leading-relaxed text-ink-soft">{tool.how}</p>
        </Disclosure>
        <Disclosure title="Example command">
          <code className="code">{tool.example}</code>
        </Disclosure>
        <Disclosure title="MITRE ATT&CK techniques">
          <p className="font-mono text-[14px] text-ink-soft">{tool.attack.join(", ")}</p>
        </Disclosure>
      </div>

      <h3 className="mt-8 text-heading">Am I allowed to use it here?</h3>
      <p className="mt-2 text-[15px] text-ink-soft">
        Checks a target against your scope rules. “Check scope” never launches anything.
      </p>
      <form onSubmit={check} className="mt-4 flex flex-wrap gap-3">
        <input
          aria-label="Target"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          spellCheck={false}
          className="field min-w-[200px] flex-1"
        />
        <Button type="submit" variant="primary" disabled={busy !== null}>
          {busy === "check" ? "Checking…" : "Check scope"}
        </Button>
        {tool.slug === "nmap" && (
          <Button type="button" disabled={busy !== null} onClick={() => go(true)}>
            {busy === "run" ? "Running…" : "Run it (lab only)"}
          </Button>
        )}
      </form>
      {tool.slug === "nmap" && (
        <p className="mt-2 text-[14px] text-ink-soft">
          “Run it” really executes a port scan — but only if the scope check passes, so an
          off-limits target is refused, not scanned.
        </p>
      )}
      {result && <Verdict key={result.reason} allowed={result.allowed} reason={result.reason} />}
      {result?.executed && result.result && (
        <div className="mt-4">
          <div className="mb-2 text-[14px] text-ink-soft">
            Ran via <span className="font-mono text-ink">{result.result.engine}</span>
          </div>
          <pre className="code max-h-[320px] overflow-auto">
            <span className="text-aqua">{result.result.command}</span>
            {"\n\n" + (result.result.output ?? "")}
          </pre>
        </div>
      )}
      {result && !result.executed && result.runnable && result.allowed && (
        <p className="mt-3 text-[14px] text-ink-soft">{result.note}</p>
      )}
      {failed && <ErrorNote>The request didn't go through. Try again.</ErrorNote>}
    </>
  );
}

function CveSearch() {
  const [product, setProduct] = useState("OpenSSL");
  const [cves, setCves] = useState<Cve[] | null>(null);
  const [source, setSource] = useState("");
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !product.trim()) return;
    setLoading(true);
    setFailed(false);
    try {
      const r = await arsenalApi.cve(product);
      setCves(r.cves);
      setSource(r.source);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Group className="space-y-5">
      <Card>
        <form onSubmit={search} className="flex flex-col gap-3 sm:flex-row">
          <input
            aria-label="Product"
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            placeholder="Try Apache 2.4.49 or Log4j"
            className="field flex-1"
          />
          <Button type="submit" variant="primary" disabled={loading}>
            {loading ? "Searching…" : "Search"}
          </Button>
        </form>
        {failed && <ErrorNote>The search didn't go through. Try again.</ErrorNote>}
        {!cves && !loading && !failed && (
          <p className="mt-4 text-[15px] text-ink-soft">
            Enter a product and version to look up its publicly known vulnerabilities.
          </p>
        )}
        {cves && (
          <p className="mt-4 text-[15px] text-ink-soft">
            {cves.length === 0 ? "No known vulnerabilities found for that product." : `${cves.length} found.`} Source:{" "}
            {source}
          </p>
        )}
      </Card>
      {cves && cves.length > 0 && (
        <Group key={cves[0].id} className="grid gap-5 md:grid-cols-2">
          {cves.map((c) => (
            <Card key={c.id}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[15px]">{c.id}</span>
                {c.severity ? <SeverityBadge severity={c.severity} /> : <Badge>Not rated</Badge>}
              </div>
              <p className="mt-3 line-clamp-4 text-[15px] leading-relaxed text-ink-soft" title={c.summary}>
                {c.summary}
              </p>
              {c.cvss !== null && <p className="mt-3 text-[14px]">Score {c.cvss} out of 10</p>}
            </Card>
          ))}
        </Group>
      )}
    </Group>
  );
}
