import { palette as p } from "./src/theme/palette.ts";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: p.canvas,
        surface: p.surface,
        raised: p.raised,
        accent: { DEFAULT: p.accent, soft: p.accentSoft },
        iris: p.iris,
        aqua: p.aqua,
        pink: p.pink,
        ok: p.ok,
        warn: p.warn,
        high: p.high,
        crit: p.crit,
        ink: { DEFAULT: p.ink, soft: p.inkSoft },
        idle: p.idle,
        line: "rgba(255,255,255,0.07)",
      },
      borderRadius: { card: "18px", control: "14px" },
      boxShadow: {
        card: "0 1px 0 0 rgba(255,255,255,0.05) inset, 0 24px 48px -32px rgba(0,0,0,0.8)",
        pop: "0 1px 0 0 rgba(255,255,255,0.06) inset, 0 32px 80px -24px rgba(0,0,0,0.85)",
        aura: "0 0 32px -6px rgba(139,92,246,0.65)",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          "Inter",
          "system-ui",
          "sans-serif",
        ],
        // Only for terminal output, IP addresses, CVE / ATT&CK IDs and payloads.
        mono: ['"SF Mono"', '"JetBrains Mono"', "monospace"],
      },
      fontSize: {
        display: ["clamp(2.25rem, 4.2vw, 3.6rem)", { lineHeight: "1.04", letterSpacing: "-0.04em", fontWeight: "600" }],
        title: ["clamp(1.9rem, 3.2vw, 2.6rem)", { lineHeight: "1.08", letterSpacing: "-0.035em", fontWeight: "600" }],
        heading: ["1.1875rem", { lineHeight: "1.35", letterSpacing: "-0.018em", fontWeight: "600" }],
      },
    },
  },
  plugins: [],
};
