import { useLiveThreatFeed } from "../hooks/useLiveThreatFeed";
import type { Threat } from "../types/threat";

const COLORS: Record<string, string> = { Critical: "#ff4d5a", High: "#ff914d", Medium: "#f4c65e", Low: "#55a7ff" };

function Breakdown({ title, rows, pick }: { title: string; rows: Threat[]; pick: (t: Threat) => string }) {
  const counts = new Map<string, number>();
  rows.forEach((t) => counts.set(pick(t), (counts.get(pick(t)) ?? 0) + 1));
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  return (
    <div className="panel" style={{ padding: 18 }}>
      <h2 className="section-title">{title}</h2>
      {top.map(([name, n]) => (
        <div className="bar-row" key={name}>
          <span>{name}</span>
          <span><i style={{ width: `${(n / top[0][1]) * 100}%`, background: COLORS[name] ?? "var(--accent)" }} /></span>
          <b>{n}</b>
        </div>
      ))}
      {!top.length && <p className="muted">No events.</p>}
    </div>
  );
}

export default function Analytics() {
  const { threats } = useLiveThreatFeed();
  return (
    <div className="page page-enter">
      <div className="eyebrow">Analytics</div>
      <h1 style={{ color: "var(--text-primary)", margin: "6px 0", fontSize: 26, fontWeight: 800 }}>Threat Analytics</h1>
      <p className="muted">Based on the latest {threats.length} events, including any simulated ones.</p>
      <div className="grid-2">
        <Breakdown title="Severity" rows={threats} pick={(t) => t.severity} />
        <Breakdown title="Attack categories" rows={threats} pick={(t) => t.attackType} />
        <Breakdown title="Geolocated source country" rows={threats} pick={(t) => t.sourceCountry} />
        <Breakdown title="Target state" rows={threats} pick={(t) => t.targetState} />
        <Breakdown title="Source feed" rows={threats} pick={(t) => t.source} />
        <Breakdown title="Data type" rows={threats} pick={(t) => t.sourceType ?? "Unknown"} />
      </div>
    </div>
  );
}
