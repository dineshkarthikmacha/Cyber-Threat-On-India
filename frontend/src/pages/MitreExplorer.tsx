import { useState } from "react";
import { useLiveThreatFeed } from "../hooks/useLiveThreatFeed";
import { useThreatDetails } from "../contexts/ThreatDetailsContext";

const TACTICS = ["Reconnaissance", "Resource Development", "Initial Access", "Execution", "Persistence",
  "Privilege Escalation", "Defense Evasion", "Credential Access", "Discovery", "Lateral Movement",
  "Collection", "Command and Control", "Exfiltration", "Impact"];

// Only techniques this platform is known to assign. Others are listed as unmapped.
const TECHNIQUES: Record<string, [string, string]> = {
  T1595: ["Active Scanning", "Reconnaissance"],
  T1190: ["Exploit Public-Facing Application", "Initial Access"],
  T1566: ["Phishing", "Initial Access"],
  T1110: ["Brute Force", "Credential Access"],
  T1046: ["Network Service Discovery", "Discovery"],
  T1071: ["Application Layer Protocol", "Command and Control"],
  T1498: ["Network Denial of Service", "Impact"],
  T1486: ["Data Encrypted for Impact", "Impact"],
};

export default function MitreExplorer() {
  const { threats } = useLiveThreatFeed();
  const { openDrawer } = useThreatDetails();
  const [selected, setSelected] = useState<string | null>(null);

  const counts = new Map<string, number>();
  threats.forEach((t) => counts.set(t.mitre, (counts.get(t.mitre) ?? 0) + 1));
  const unmapped = [...counts.keys()].filter((id) => !TECHNIQUES[id]);
  const events = threats.filter((t) => t.mitre === selected);

  return (
    <div className="page page-enter">
      <div className="eyebrow">Intelligence</div>
      <h1 style={{ color: "var(--text-primary)", margin: "6px 0", fontSize: 26, fontWeight: 800 }}>MITRE ATT&CK Explorer</h1>
      <p className="muted">Latest {threats.length} events. Mappings are assigned automatically and are not analyst-confirmed.</p>

      <div className="matrix">
        {TACTICS.map((tactic) => (
          <div key={tactic} className="panel" style={{ padding: 8 }}>
            <div className="eyebrow" style={{ minHeight: 30 }}>{tactic}</div>
            {Object.entries(TECHNIQUES).filter(([id, v]) => v[1] === tactic && counts.has(id)).map(([id, v]) => (
              <button key={id} className="tech" aria-pressed={selected === id} onClick={() => setSelected(id)}>
                <b>{id}</b> · {counts.get(id)}<br />{v[0]}
              </button>
            ))}
          </div>
        ))}
      </div>
      {unmapped.length > 0 && <p className="muted">Unmapped values in events: {unmapped.join(", ")}</p>}

      {selected && (
        <div className="panel" style={{ padding: 16, marginTop: 12 }}>
          <h2 className="section-title">{selected} evidence</h2>
          {events.map((t) => (
            <button key={t.id} className="tech" onClick={() => openDrawer(t)}>
              {new Date(t.timestamp).toLocaleString()} · {t.severity} · {t.attackType} · {t.sourceIp} → {t.targetState}
              {t.sourceType === "SIMULATOR" && " · SIMULATED"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
