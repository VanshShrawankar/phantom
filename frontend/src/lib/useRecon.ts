import { useState } from "react";
import { runRecon, type ReconResult } from "./recon";

export function useRecon() {
  const [domain, setDomain] = useState("example.com");
  const [result, setResult] = useState<ReconResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    if (loading || !domain.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const r = await runRecon(domain);
      setError(r.error ?? null);
      setResult(r.error ? null : r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return { domain, setDomain, result, loading, error, run };
}
