// "Phantom Glow": the single source of truth for colour.
// tailwind.config.js builds its classes from this file, and anything that needs
// a raw hex value (SVG, inline styles) imports it too, so the two can't drift.
export const palette = {
  // Elevation, back to front
  canvas: "#0B0B12",
  surface: "#0E0E16",
  raised: "#171722",
  // Signature: violet means "Phantom" or "happening right now"
  accent: "#8B5CF6",
  accentSoft: "#B9A3FB", // violet that stays readable as small text
  iris: "#6366F1",
  aqua: "#22D3EE",
  pink: "#F472B6", // only to tag "technology" nodes on the surface map
  // Status: these only ever describe a result
  ok: "#34D399",
  warn: "#FBBF24",
  high: "#FB7F36", // sits between amber and red; always shown with its label
  crit: "#F43F5E",
  // Text
  ink: "#F4F4F6",
  inkSoft: "#A0A0AB",
  idle: "#5C5C6B",
};
