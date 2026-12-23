const PATHS = {
  play: "M8 5.5v13l10.5-6.5z",
  pause: "M8.5 5.5v13M15.5 5.5v13",
  chevron: "M6 9l6 6 6-6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  arrow: "M5 12h14M13 6l6 6-6 6",
  menu: "M4 7h16M4 12h16M4 17h10",
  download: "M12 4v11M7 10.5l5 5 5-5M5 20h14",
  shield: "M12 3l7.5 3v5.5c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V6z",
  alert: "M12 8v5M12 16.5v.01M12 3.5l9.5 16.5h-19z",
  target: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z",
  home: "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z",
  path: "M6 8.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM18 20.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM8.500 6H15a3 3 0 010 6H9a3 3 0 000 6h6.500",
  bug: "M8 9a4 4 0 018 0M7 10.500h10v4a5 5 0 01-10 0zM12 10.500v9M3.500 13H7M17 13h3.500M4.500 6.500L7.500 10M19.500 6.500L16.500 10M5 19.500l3-2.500M19 19.500L16 17",
  tools: "M4 6h9M17 6h3M4 12h3M11 12h9M4 18h9M17 18h3M15 4v4M9 10v4M15 16v4",
  chat: "M4 5.500h16v11H11l-4.500 3.500v-3.500H4zM8 9.500h8M8 12.500h5",
  report: "M6 3.500h8l4.500 4.500v12.500H6zM14 3.500V8h4.500M9 13h6M9 16.500h4",
  chart: "M5 20V11M12 20V4M19 20v-6",
  search: "M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L20.500 20.500",
  bolt: "M13 3L5 13.500h6L10.500 21 19 10.500h-6z",
  key: "M8 11a4 4 0 100 8 4 4 0 000-8zM11 12.500L20 3.500M16.500 7l3 3",
  globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c5 5.500 5 12.500 0 18M12 3c-5 5.500-5 12.500 0 18",
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "pause" ? 3 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
