export interface RunRow {
  run_id: string;
  target: string;
  mode: string;
  status: string;
  model: string;
  driver?: string;
  findings: number;
  created_at: string;
}

export async function listRuns(): Promise<RunRow[]> {
  const res = await fetch("/api/runs");
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return (await res.json()).runs ?? [];
}

/** The API sends UTC timestamps without a zone suffix. */
export function formatWhen(iso: string): string {
  const d = new Date(/(Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : iso + "Z");
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
