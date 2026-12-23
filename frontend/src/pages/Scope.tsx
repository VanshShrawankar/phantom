import { useEffect, useState } from "react";
import { Badge } from "../components/ui/Badge";
import Button from "../components/ui/Button";
import { Card, ErrorNote, Group, PageHeader } from "../components/ui/Card";
import Disclosure from "../components/ui/Disclosure";
import Icon from "../components/ui/Icon";
import Verdict from "../components/ui/Verdict";
import { api, type AuditEvent, type Decision } from "../lib/api";
import { useRun } from "../state/RunProvider";
import { palette } from "../theme/palette";

const PRESETS = [
  { action: "port_scan", target: "juice-shop", label: "Scan a lab target" },
  { action: "nmap", target: "example.com", label: "Scan an outside site" },
  { action: "whois", target: "example.com", label: "Look up public info" },
  { action: "sqlmap", target: "http://dvwa/login", label: "Attack a lab target" },
];

export default function Scope() {
  const { health } = useRun();
  const [action, setAction] = useState("port_scan");
  const [target, setTarget] = useState("example.com");
  const [decision, setDecision] = useState<Decision | null>(null);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const refresh = () => api.audit(12).then((r) => setEvents(r.events)).catch(() => {});
  useEffect(() => {
    refresh();
  }, []);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFailed(false);
    try {
      setDecision(await api.authorize(action, target || null));
      await refresh();
    } catch {
      setDecision(null);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Safety & scope"
        blurb="Every action is checked before it runs. Anything active is blocked unless the target is on your allowlist."
      />
      <Group className="space-y-5">
        <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
          <Card title="Try the scope lock" subtitle="Pick an example, or type your own. Nothing is launched.">
            <div className="mb-5 flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <Button
                  key={p.label}
                  className="!px-4 !py-2"
                  onClick={() => {
                    setAction(p.action);
                    setTarget(p.target);
                    setDecision(null);
                  }}
                >
                  {p.label}
                </Button>
              ))}
            </div>
            <form onSubmit={check}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-[15px] text-ink-soft">
                  Action
                  <input value={action} onChange={(e) => setAction(e.target.value)} className="field mt-1.5" />
                </label>
                <label className="text-[15px] text-ink-soft">
                  Target
                  <input value={target} onChange={(e) => setTarget(e.target.value)} className="field mt-1.5" />
                </label>
              </div>
              <Button type="submit" variant="primary" disabled={loading} className="mt-5">
                {loading ? "Checking…" : "Is this allowed?"}
              </Button>
            </form>
            {decision && (
              <Verdict
                key={decision.reason}
                allowed={decision.allowed}
                reason={decision.reason}
                note={`Type of action: ${decision.classification}`}
              />
            )}
            {failed && <ErrorNote>The check didn't go through. Try again.</ErrorNote>}
          </Card>

          <Card title="Allowlist" subtitle="Active tests run only on these.">
            {health === undefined ? (
              <ul className="space-y-2.5" aria-label="Loading the allowlist">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="shimmer h-11 rounded-xl bg-white/[0.05]" />
                ))}
              </ul>
            ) : health === null ? (
              <p className="text-[15px] text-ink-soft">
                Can't load the allowlist — the backend isn't responding.
              </p>
            ) : health.allowlist.length === 0 ? (
              <p className="text-[15px] text-ink-soft">
                No targets are allowlisted, so every active test is blocked.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {health.allowlist.map((h) => (
                  <li key={h} className="flex items-center gap-3 rounded-xl border border-line bg-white/[0.03] px-4 py-2.5 font-mono text-[14px]">
                    <Icon name="check" className="h-4 w-4 shrink-0 text-ok" />
                    <span className="min-w-0 break-all">{h}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="!py-2">
          <Disclosure title="Activity log" hint={events.length ? `Last ${events.length} checks` : "Nothing yet"}>
            {events.length === 0 && (
              <p className="text-[15px] text-ink-soft">No checks have run yet. Try one above and it appears here.</p>
            )}
            <ul>
              {events.map((e, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-3 text-[15px] last:border-0">
                  <span>{e.action.replace(/_/g, " ")}</span>
                  <span className="font-mono text-[13px] text-ink-soft">{e.target ?? "–"}</span>
                  <span className="ml-auto text-ink-soft">{e.classification}</span>
                  <Badge color={e.decision === "allowed" ? palette.ok : palette.crit}>
                    {e.decision === "allowed" ? "Allowed" : "Blocked"}
                  </Badge>
                </li>
              ))}
            </ul>
          </Disclosure>
        </Card>
      </Group>
    </>
  );
}
