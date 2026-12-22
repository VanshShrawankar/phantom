import { Panel } from "../components/Panel";

export default function Placeholder({
  title,
  phase,
  blurb,
}: {
  title: string;
  phase: string;
  blurb: string;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-ink-muted">{blurb}</p>
      </div>
      <Panel>
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="font-mono text-4xl text-cyan-neon/40">◳</div>
          <div className="font-mono text-sm uppercase tracking-[0.2em] text-ink-muted">
            Lands in {phase}
          </div>
          <p className="max-w-md text-xs text-ink-muted">
            The UI shell and navigation are in place now. This screen fills in
            when {phase} is built — the backend and theme are already wired.
          </p>
        </div>
      </Panel>
    </div>
  );
}
