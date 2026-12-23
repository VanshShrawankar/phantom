import { useState } from "react";
import { Badge } from "../components/ui/Badge";
import Button from "../components/ui/Button";
import { Card, ErrorNote, Group, IconTile, PageHeader } from "../components/ui/Card";
import Icon from "../components/ui/Icon";
import { formatWhen } from "../lib/runs";
import { modeLabel, targetLabel } from "../lib/targets";
import { useRun } from "../state/RunProvider";
import { palette } from "../theme/palette";

export default function Reports() {
  const { history } = useRun();
  const [domain, setDomain] = useState("example.com");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);

  const download = async (id: string, url: string, filename: string, body?: object) => {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(url, {
        method: body ? "POST" : "GET",
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setError({ id, text: `Couldn't create the report: ${e instanceof Error ? e.message : e}` });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader title="Reports" blurb="Download a PDF of any run, or of what's publicly known about a domain." />
      <Group className="space-y-5">
        <Card title="Your runs">
          {history.length === 0 && <p className="text-ink-soft">No runs yet. Start one from the Overview.</p>}
          {error && error.id !== "domain" && <ErrorNote>{error.text}</ErrorNote>}
          <ul>
            {history.map((r) => (
              <li key={r.run_id} className="flex items-center gap-4 border-b border-line py-3.5 last:border-0">
                <IconTile icon="report" className="hidden h-11 w-11 sm:flex" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium">
                    {modeLabel(r.mode)} of {targetLabel(r.target)}
                  </div>
                  <div className="text-[15px] text-ink-soft">
                    {formatWhen(r.created_at)}, {r.findings} {r.findings === 1 ? "result" : "results"}
                  </div>
                </div>
                {r.driver === "ai" && <Badge color={palette.accent}>AI</Badge>}
                {r.status !== "completed" && <Badge color={r.status === "refused" ? palette.crit : palette.warn}>{r.status}</Badge>}
                <Button
                  disabled={busy !== null}
                  aria-label={`Download PDF: ${modeLabel(r.mode)} of ${targetLabel(r.target)}, ${formatWhen(r.created_at)}`}
                  onClick={() => download(r.run_id, `/api/runs/${r.run_id}/report`, `phantom-run-${r.run_id}.pdf`)}
                >
                  <Icon name="download" />
                  {busy === r.run_id ? "Preparing…" : "PDF"}
                </Button>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Domain report" subtitle="Uses public sources only, so any domain is fine.">
          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              download("domain", "/api/recon/report", `phantom-osint-${domain}.pdf`, { target: domain });
            }}
          >
            <input
              aria-label="Domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              spellCheck={false}
              className="field flex-1"
            />
            <Button type="submit" variant="primary" disabled={busy !== null || !domain.trim()}>
              {busy === "domain" ? "Preparing…" : "Download PDF"}
            </Button>
          </form>
          {error?.id === "domain" && <ErrorNote>{error.text}</ErrorNote>}
        </Card>
      </Group>
    </>
  );
}
