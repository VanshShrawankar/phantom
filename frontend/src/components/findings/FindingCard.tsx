import type { Finding } from "../../lib/run";
import { useRun } from "../../state/RunProvider";
import { SeverityBadge } from "../ui/Badge";
import { CardButton } from "../ui/Card";
import Icon from "../ui/Icon";

export default function FindingCard({ finding }: { finding: Finding }) {
  const { openFinding } = useRun();
  return (
    <CardButton onClick={() => openFinding(finding.id)} className="flex flex-col items-start">
      <SeverityBadge severity={finding.severity} />
      <h3 className="mt-4 text-[17px] font-semibold leading-snug tracking-tight">{finding.title}</h3>
      {finding.endpoint && (
        <span className="mt-2 max-w-full truncate font-mono text-[13px] text-ink-soft">{finding.endpoint}</span>
      )}
      <span className="mt-auto flex items-center gap-2 pt-6 text-[14px] font-medium text-accent-soft">
        See what it means
        <span className="transition-transform duration-200 group-hover:translate-x-1">
          <Icon name="arrow" />
        </span>
      </span>
    </CardButton>
  );
}
