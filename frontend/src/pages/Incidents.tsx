import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { investigationService, type Investigation } from "../services/investigationService";
import { NEXT, STAGES } from "../services/workflow";

const LEGACY: Record<string, string> = { TRIAGE: "TRIAGED", MONITORING: "CONTAINMENT", "FALSE POSITIVE": "RESOLVED" };

export default function Incidents() {
  const [items, setItems] = useState<Investigation[]>([]);
  const [message, setMessage] = useState("Loading cases…");

  const load = useCallback(() =>
    investigationService.list()
      .then((d) => { setItems(d); setMessage(d.length ? "" : "No cases yet. Open an event in the Live Threat Feed and choose Investigate."); })
      .catch(() => setMessage("Could not load cases.")), []);

  useEffect(() => { void load(); }, [load]);

  const move = async (id: number, status: string) => {
    try { await investigationService.updateStatus(id, status); await load(); }
    catch { setMessage("Status change was rejected. Reload and try again."); }
  };

  return (
    <div className="page page-enter">
      <div className="eyebrow">Security Operations</div>
      <h1>Incident Board</h1>
      {message && <p className="muted">{message}</p>}
      <div className="matrix">
        {STAGES.map((stage) => {
          const cases = items.filter((i) => (LEGACY[i.status] ?? i.status) === stage);
          return (
            <div key={stage} className="panel" style={{ padding: 10, minWidth: 190 }}>
              <div className="eyebrow">{stage} · {cases.length}</div>
              {cases.map((c) => (
                <div key={c.id} className={`case sev-${c.attack?.severity?.toLowerCase()}`}>
                  <Link to={`/investigation/${c.attack_id}`}>INV-{c.id}</Link>
                  <div>{c.attack?.attack_type}</div>
                  <div className="muted">{c.attack?.severity} · {c.attack?.target_state}{c.attack?.source_type === "SIMULATOR" && " · SIMULATED"}</div>
                  {(NEXT[c.status] ?? []).map((n) => (
                    <button key={n} className="tech" onClick={() => void move(c.id, n)}>→ {n}</button>
                  ))}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
