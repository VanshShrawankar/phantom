// Tiny typed API client. In dev, Vite proxies /api to the FastAPI backend.
export interface Health {
  app: string;
  version: string;
  status: string;
  scope_lock: boolean;
  allowlist: string[];
}

export interface Decision {
  allowed: boolean;
  classification: string;
  reason: string;
  normalized_target: string | null;
}

export interface AuditEvent {
  ts: string;
  actor: string;
  run_id: string | null;
  action: string;
  target: string | null;
  classification: string;
  decision: string;
  reason: string;
}

const base = "";

async function j<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}

export const api = {
  health: () => fetch(`${base}/api/health`).then(j<Health>),
  authorize: (action: string, target: string | null) =>
    fetch(`${base}/api/scope/authorize`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, target }),
    }).then(j<Decision>),
  audit: (limit = 50) =>
    fetch(`${base}/api/audit?limit=${limit}`).then(
      j<{ count: number; events: AuditEvent[] }>
    ),
};
