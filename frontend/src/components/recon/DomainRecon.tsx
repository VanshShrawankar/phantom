import type { useRecon } from "../../lib/useRecon";
import type { ReconResult } from "../../lib/recon";
import { Badge } from "../ui/Badge";
import Button from "../ui/Button";
import { Card, ErrorNote, Group, Metric, Row } from "../ui/Card";
import Disclosure from "../ui/Disclosure";
import Icon from "../ui/Icon";
import { palette } from "../../theme/palette";
import SurfaceMap from "./SurfaceMap";

const EXPOSURE = {
  low: ["Low", palette.ok],
  medium: ["Medium", palette.warn],
  high: ["High", palette.crit],
} as const;

export default function DomainRecon({ domain, setDomain, result, loading, error, run }: ReturnType<typeof useRecon>) {
  return (
    <div className="space-y-5">
      <div className="card p-6 sm:p-7">
        <form
          className="flex flex-col gap-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
        >
          <input
            aria-label="Domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="example.com"
            spellCheck={false}
            autoCapitalize="none"
            className="field flex-1"
          />
          <Button type="submit" variant="primary" disabled={loading}>
            {loading ? "Looking it up…" : "Look up domain"}
          </Button>
        </form>
        {loading && <p className="mt-4 text-[15px] text-ink-soft">Checking public sources. This can take a minute.</p>}
        {error && <ErrorNote>Couldn't look that up: {error}</ErrorNote>}
      </div>
      {result && <Results key={result.domain} r={result} />}
    </div>
  );
}

function Results({ r }: { r: ReconResult }) {
  const s = r.surface.summary;
  const [exposure, color] = EXPOSURE[s.exposure];
  const missing = r.tech.missing_security_headers ?? [];
  const tech = r.tech.technologies ?? [];
  const names = r.subdomains.subdomains ?? [];
  const { spf, dmarc } = r.dns.email_auth;

  return (
    <Group className="space-y-5">
      <Group className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        <Metric label="Exposure" value={exposure} color={color} />
        <Metric label="Subdomains" value={s.subdomains} />
        <Metric label="Hosts" value={s.hosts} />
        <Metric label="Technologies" value={s.technologies} />
      </Group>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Card title="What's connected">
          <SurfaceMap nodes={r.surface.nodes} edges={r.surface.edges} />
        </Card>
        <Card title="Worth a look" subtitle={r.breach.note}>
          {r.breach.indicators.length === 0 ? (
            <p className="flex items-center gap-2">
              <Icon name="check" className="h-5 w-5 text-ok" /> Nothing stood out.
            </p>
          ) : (
            <ul className="space-y-3">
              {r.breach.indicators.map((x) => (
                <li key={x} className="flex gap-3 text-[15px]">
                  <Icon name="alert" className="mt-0.5 h-5 w-5 text-warn" />
                  {x}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="!py-2">
        <Disclosure title="DNS and email protection" hint={spf && dmarc ? "Protected" : "Gaps found"}>
          <Row label="IP addresses">
            <span className="font-mono text-[13px]">{(r.dns.records.A ?? []).join(", ") || "–"}</span>
          </Row>
          <Row label="Mail servers">{(r.dns.records.MX ?? []).length}</Row>
          <Row label="Name servers">{(r.dns.records.NS ?? []).length}</Row>
          <Row label="SPF (who may send email)">
            <Present ok={spf} />
          </Row>
          <Row label="DMARC (blocks fake senders)">
            <Present ok={dmarc} />
          </Row>
        </Disclosure>
        <Disclosure title="Hosting" hint={r.asn.asn_name ? String(r.asn.asn_name) : undefined}>
          <Row label="IP address">
            <span className="font-mono text-[13px]">{String(r.asn.ip ?? "–")}</span>
          </Row>
          <Row label="Network number (ASN)">{String(r.asn.asn ?? "–")}</Row>
          <Row label="Network">{String(r.asn.asn_name ?? "–")}</Row>
          <Row label="Country">{String(r.asn.country ?? "–")}</Row>
        </Disclosure>
        <Disclosure
          title="Technology and security headers"
          hint={r.tech.error ? "Couldn't check" : missing.length ? `${missing.length} missing` : "All set"}
        >
          {r.tech.error && <p className="mb-3 text-[15px] text-ink-soft">{r.tech.error}</p>}
          {tech.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {tech.map((t, i) => (
                <Badge key={i} color={palette.aqua}>
                  {t.value}
                </Badge>
              ))}
            </div>
          )}
          {missing.map((h) => (
            <Row key={h} label={h}>
              <Present ok={false} />
            </Row>
          ))}
        </Disclosure>
        <Disclosure title="History and subdomains" hint={`${r.subdomains.count ?? 0} subdomains`}>
          <Row label="Archived snapshots">{r.archive.snapshot_count ?? 0}</Row>
          <Row label="First seen">{r.archive.first_seen ?? "–"}</Row>
          {names.length > 0 && (
            <div className="code mt-4 max-h-56 overflow-y-auto">
              {names.slice(0, 30).map((d) => (
                <div key={d}>{d}</div>
              ))}
              {names.length > 30 && <div className="text-ink-soft">and {names.length - 30} more</div>}
            </div>
          )}
        </Disclosure>
      </Card>
    </Group>
  );
}

const Present = ({ ok }: { ok: boolean }) => (
  <Badge color={ok ? palette.ok : palette.high}>{ok ? "Present" : "Missing"}</Badge>
);
