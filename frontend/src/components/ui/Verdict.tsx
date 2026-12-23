import { motion } from "framer-motion";
import { rise } from "../../lib/motion";
import Icon from "./Icon";

/** Allowed / blocked answer from the safety engine. */
export default function Verdict({ allowed, reason, note }: { allowed: boolean; reason: string; note?: string }) {
  return (
    <motion.div
      variants={rise}
      initial="hidden"
      animate="show"
      role="status"
      className={`mt-4 flex gap-3 rounded-control border p-4 ${allowed ? "border-ok/25 bg-ok/10" : "border-crit/25 bg-crit/10"}`}
    >
      <Icon name={allowed ? "check" : "shield"} className={`mt-0.5 h-5 w-5 ${allowed ? "text-ok" : "text-crit"}`} />
      <div>
        <div className="font-medium">{allowed ? "Allowed" : "Blocked"}</div>
        <p className="mt-1 text-[15px] text-ink-soft">{reason}</p>
        {note && <p className="mt-1 text-[15px] text-ink-soft">{note}</p>}
      </div>
    </motion.div>
  );
}
