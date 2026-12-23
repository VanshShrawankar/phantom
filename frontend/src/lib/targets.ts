export interface LabTarget {
  label: string;
  target: string;
}

export const LAB_TARGETS: LabTarget[] = [
  { label: "Juice Shop", target: "http://localhost:3000" },
  { label: "DVWA", target: "http://localhost:8081" },
];

export const targetLabel = (target: string) =>
  LAB_TARGETS.find((t) => t.target === target)?.label ?? target.replace(/^https?:\/\//, "");

export interface Mode {
  id: string;
  label: string;
  blurb: string;
}

export const MODES: Mode[] = [
  { id: "recon", label: "Recon", blurb: "Looks around and maps the target. Doesn't test for weaknesses." },
  { id: "scan", label: "Scan", blurb: "Maps the target, then checks it for weaknesses." },
  { id: "exploit", label: "Exploit", blurb: "Scans, then proves which weaknesses really work. Lab targets only." },
];

export const modeLabel = (id: string) => MODES.find((m) => m.id === id)?.label ?? id;
