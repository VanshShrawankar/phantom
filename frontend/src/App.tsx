import { Routes, Route } from "react-router-dom";
import Shell from "./components/Shell";
import Dashboard from "./pages/Dashboard";
import Scope from "./pages/Scope";
import Placeholder from "./pages/Placeholder";

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/scope" element={<Scope />} />
        <Route
          path="/run"
          element={
            <Placeholder
              title="Agent Run View"
              phase="Phase 2"
              blurb="The cinematic hero screen: live attack-path graph + streaming agent reasoning."
            />
          }
        />
        <Route
          path="/recon"
          element={
            <Placeholder
              title="Reconnaissance / OSINT"
              phase="Phase 1"
              blurb="Passive OSINT on any domain, with an attack-surface map. Advisory only."
            />
          }
        />
        <Route
          path="/arsenal"
          element={
            <Placeholder
              title="Tool Arsenal"
              phase="Phase 3"
              blurb="Security-tool catalog with guides, ATT&CK mapping, and scope-gated launchers."
            />
          }
        />
        <Route
          path="/benchmark"
          element={
            <Placeholder
              title="Benchmark Scoreboard"
              phase="Phase 7"
              blurb="Agent performance across lab challenges and models."
            />
          }
        />
        <Route
          path="/reports"
          element={
            <Placeholder
              title="Reports"
              phase="Phase 8"
              blurb="Per-run PDF reports and OSINT reports."
            />
          }
        />
        <Route
          path="/mentor"
          element={
            <Placeholder
              title="AI Mentor"
              phase="Phase 8"
              blurb="Explain any step, tool, or finding — grounded only in real run data."
            />
          }
        />
      </Routes>
    </Shell>
  );
}
