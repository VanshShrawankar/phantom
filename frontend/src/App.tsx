import { Routes, Route } from "react-router-dom";
import Shell from "./components/Shell";
import Dashboard from "./pages/Dashboard";
import Scope from "./pages/Scope";
import Recon from "./pages/Recon";
import Run from "./pages/Run";
import Arsenal from "./pages/Arsenal";
import Benchmark from "./pages/Benchmark";
import Reports from "./pages/Reports";
import Mentor from "./pages/Mentor";

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/scope" element={<Scope />} />
        <Route path="/run" element={<Run />} />
        <Route path="/recon" element={<Recon />} />
        <Route path="/arsenal" element={<Arsenal />} />
        <Route path="/benchmark" element={<Benchmark />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/mentor" element={<Mentor />} />
      </Routes>
    </Shell>
  );
}
