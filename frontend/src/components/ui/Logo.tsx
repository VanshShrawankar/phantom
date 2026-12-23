import { useId } from "react";
import { palette } from "../../theme/palette";

/** Phantom's mark. The violet aura breathes while the agent is working. */
export default function Logo({ live = false, className = "h-8 w-8" }: { live?: boolean; className?: string }) {
  const id = useId();
  return (
    <span className={`relative inline-flex shrink-0 ${className}`} aria-hidden="true">
      <span
        className={`absolute -inset-3 rounded-full ${live ? "breathe" : "opacity-70"}`}
        style={{ background: `radial-gradient(closest-side, ${palette.accent}99, transparent)` }}
      />
      <svg viewBox="0 0 32 32" className="relative h-full w-full">
        <defs>
          <linearGradient id={id} x2="1" y2="1">
            <stop stopColor={palette.accent} />
            <stop offset="1" stopColor={palette.iris} />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill={`url(#${id})`} />
        <rect x=".5" y=".5" width="31" height="31" rx="8.5" fill="none" stroke="#fff" strokeOpacity=".22" />
        <path
          fill="#fff"
          fillRule="evenodd"
          d="M16 6.5c-4.7 0-8 3.4-8 8.1V25l4-2.6 4 2.6 4-2.6 4 2.6V14.6c0-4.700-3.300-8.100-8-8.100zM11.600 14l3.400 1.500-.5 1.800c-1.800 0-2.900-1.300-2.900-3.300zm8.800 0l-3.400 1.500.5 1.800c1.800 0 2.900-1.300 2.900-3.300z"
        />
      </svg>
    </span>
  );
}
