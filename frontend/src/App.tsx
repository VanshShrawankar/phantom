import { Navigate, Route, Routes } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import Shell from "./components/Shell";
import AuthorizedUseGate from "./components/AuthorizedUseGate";
import FindingDrawer from "./components/findings/FindingDrawer";
import { RunProvider } from "./state/RunProvider";
import Overview from "./pages/Overview";
import AttackPath from "./pages/AttackPath";
import Findings from "./pages/Findings";
import Arsenal from "./pages/Arsenal";
import Mentor from "./pages/Mentor";
import Reports from "./pages/Reports";
import Benchmark from "./pages/Benchmark";
import Scope from "./pages/Scope";

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <RunProvider>
        <Shell>
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/attack" element={<AttackPath />} />
              <Route path="/findings" element={<Findings />} />
              <Route path="/arsenal" element={<Arsenal />} />
              <Route path="/mentor" element={<Mentor />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/benchmark" element={<Benchmark />} />
              <Route path="/scope" element={<Scope />} />
              {/* Old addresses keep working. */}
              <Route path="/run" element={<Navigate to="/attack" replace />} />
              <Route path="/recon" element={<Navigate to="/attack?view=domain" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </Shell>
        <FindingDrawer />
        <AuthorizedUseGate />
      </RunProvider>
    </MotionConfig>
  );
}
