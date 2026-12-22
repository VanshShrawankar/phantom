export interface ToolGuide {
  slug: string;
  name: string;
  category: string;
  short: string;
  attack: string[];
  what: string;
  when: string;
  how: string;
  example: string;
  passive: boolean;
  available_phase: string;
  tags: string[];
}

export interface LaunchResult {
  slug: string;
  target: string;
  allowed: boolean;
  classification: string;
  reason: string;
  note: string;
}

export interface Cve {
  id: string;
  cvss: number | null;
  severity: string | null;
  summary: string;
}

export const arsenalApi = {
  list: () => fetch("/api/arsenal").then((r) => r.json() as Promise<{ tools: ToolGuide[] }>),
  launch: (slug: string, target: string) =>
    fetch("/api/arsenal/launch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug, target }),
    }).then((r) => r.json() as Promise<LaunchResult>),
  cve: (product: string) =>
    fetch(`/api/kb/cve?product=${encodeURIComponent(product)}`).then(
      (r) => r.json() as Promise<{ product: string; source: string; cves: Cve[] }>
    ),
};

export const SEV_COLOR: Record<string, string> = {
  CRITICAL: "#ff3b4e",
  HIGH: "#ff7849",
  MEDIUM: "#f5a623",
  LOW: "#22d3ee",
};
