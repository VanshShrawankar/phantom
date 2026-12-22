/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // PHANTOM cyber command-center palette
        bg: { DEFAULT: "#0a0e14", panel: "#0d1117", elevate: "#11161f" },
        cyan: { neon: "#22d3ee" },
        green: { neon: "#00ff9c" },
        danger: "#ff3b4e",
        sev: {
          critical: "#ff3b4e",
          high: "#ff7849",
          medium: "#f5a623",
          low: "#22d3ee",
          info: "#8b949e",
        },
        ink: { DEFAULT: "#e6edf3", muted: "#8b949e" },
        line: "rgba(139,148,163,0.16)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glow: "0 0 24px rgba(34,211,238,0.18)",
        "glow-green": "0 0 24px rgba(0,255,156,0.22)",
        "glow-danger": "0 0 24px rgba(255,59,78,0.22)",
      },
      keyframes: {
        pulseNode: {
          "0%,100%": { boxShadow: "0 0 0 0 rgba(0,255,156,0.5)" },
          "50%": { boxShadow: "0 0 0 10px rgba(0,255,156,0)" },
        },
        scan: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100%)" },
        },
      },
      animation: {
        pulseNode: "pulseNode 1.8s ease-in-out infinite",
        scan: "scan 6s linear infinite",
      },
    },
  },
  plugins: [],
};
