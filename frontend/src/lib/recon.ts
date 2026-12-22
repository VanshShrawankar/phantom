// Recon types + client.
export interface SurfaceNode {
  id: string;
  label: string;
  kind: string;
  meta: Record<string, unknown>;
}
export interface SurfaceEdge {
  source: string;
  target: string;
  label: string;
}
export interface ReconResult {
  domain: string;
  error?: string;
  dns: { records: Record<string, string[]>; email_auth: { spf: boolean; dmarc: boolean } };
  whois: Record<string, unknown>;
  subdomains: { count?: number; subdomains?: string[]; error?: string };
  ssl: Record<string, unknown>;
  tech: {
    status?: number;
    server?: string;
    technologies?: { signal: string; header: string; value: string }[];
    missing_security_headers?: string[];
    security_headers?: Record<string, string | null>;
    error?: string;
  };
  asn: Record<string, unknown>;
  archive: { snapshot_count?: number; first_seen?: string; last_seen?: string };
  emails: { emails: string[]; note: string };
  breach: { advisory: boolean; note: string; indicators: string[] };
  surface: {
    nodes: SurfaceNode[];
    edges: SurfaceEdge[];
    summary: {
      subdomains: number;
      hosts: number;
      technologies: number;
      exposure: "low" | "medium" | "high";
      advisory_signals: number;
    };
  };
}

export async function runRecon(target: string): Promise<ReconResult> {
  const res = await fetch("/api/recon", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ target }),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}
