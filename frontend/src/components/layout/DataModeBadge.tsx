import { useEffect, useState } from "react";
import { getLiveThreatFeed, type DataMode } from "../../services/threatApi";

const MODES: Record<DataMode | "offline", [string, string]> = {
  live: ["LIVE", "#31d6c5"],
  demo: ["DEMO · SIMULATED", "#f4c65e"],
  mixed: ["MIXED · LIVE + SIMULATED", "#ff914d"],
  empty: ["NO DATA", "#91a0b3"],
  offline: ["API OFFLINE", "#ff4d5a"],
};

export default function DataModeBadge() {
  const [mode, setMode] = useState<DataMode | "offline">("empty");

  useEffect(() => {
    const load = () =>
      getLiveThreatFeed()
        .then((f) => setMode(f.meta.mode ?? "empty"))
        .catch(() => setMode("offline"));
    void load();
    const id = window.setInterval(load, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const [label, color] = MODES[mode];
  return <span className="mode-badge" style={{ color }} title="Based on the latest 100 events">{label}</span>;
}
