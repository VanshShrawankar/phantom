import { memo, useEffect, useRef } from "react";
import { useTyped } from "../../lib/pace";
import type { TermLine } from "../../lib/run";
import { Pulse } from "../ui/Badge";
import { palette } from "../../theme/palette";

const COLOR: Record<TermLine["kind"], string> = {
  thought: "text-ink-soft",
  command: "text-aqua",
  observation: "text-ok",
  system: "text-accent-soft",
};

const Line = memo(function Line({ line, text, cursor }: { line: TermLine; text: string; cursor: boolean }) {
  const color = line.kind === "observation" && line.ok === false ? "text-crit" : COLOR[line.kind];
  // Each new step gets breathing room above it, so the log reads in blocks.
  const step = line.kind === "system" && line.text.startsWith("▸");
  return (
    <div className={`whitespace-pre-wrap break-words ${color} ${step ? "pt-3 font-medium" : ""}`}>
      {text}
      {cursor && <span className="shimmer ml-1 inline-block h-[15px] w-2 rounded-[2px] bg-accent align-middle" />}
    </div>
  );
});

/** The agent's thoughts, commands and results, typed out as they arrive. */
export default function AgentTerminal({
  lines,
  live,
  paused = false,
  model,
}: {
  lines: TermLine[];
  live: boolean;
  paused?: boolean;
  model?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const total = lines.reduce((n, l) => n + l.text.length, 0);
  const typed = useTyped(total);

  // Keep up with new text, unless the reader has scrolled back.
  useEffect(() => {
    if (follow.current) ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [typed]);

  let left = typed;
  const visible: { line: TermLine; text: string }[] = [];
  for (const line of lines) {
    if (left <= 0) break;
    visible.push({ line, text: left >= line.text.length ? line.text : line.text.slice(0, left) });
    left -= line.text.length;
  }

  return (
    <div className="flex h-[440px] flex-col overflow-hidden rounded-control border border-line bg-[#07070C]">
      <div className="flex items-center gap-3 border-b border-line px-5 py-3 text-[13px] text-ink-soft">
        <Pulse color={live ? palette.accent : paused ? palette.warn : palette.idle} live={live} />
        {live ? "Thinking out loud" : paused ? "Paused" : "Idle"}
        {model && <span className="ml-auto truncate">{model}</span>}
      </div>
      <div
        ref={ref}
        tabIndex={0}
        role="log"
        aria-live="off"
        aria-label="Agent log"
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="flex-1 space-y-1.5 overflow-y-auto p-5 font-mono text-[13.5px] leading-relaxed focus-visible:outline-offset-[-2px]"
      >
        {lines.length === 0 && <div className="text-ink-soft">The log fills in once a scan starts.</div>}
        {visible.map((v, i) => (
          <Line key={i} {...v} cursor={(live || typed < total) && i === visible.length - 1} />
        ))}
      </div>
    </div>
  );
}
