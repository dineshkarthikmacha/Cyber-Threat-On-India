import { useEffect, useState } from "react";
import WorldMap from "../dashboard/WorldMap";
import { connectDomain, getDomainAttacks } from "../../services/scannerService";
import type { Threat } from "../../types/threat";

const API = import.meta.env.VITE_API_BASE_URL ?? `${window.location.origin}/api/v1`;

export default function SiteAttacks({ domain }: { domain: string }) {
  const [events, setEvents] = useState<Threat[]>([]);
  const [token, setToken] = useState("");
  const [state, setState] = useState("Telangana");
  const [note, setNote] = useState("");

  useEffect(() => {
    const load = () => getDomainAttacks(domain).then(setEvents).catch(() => setNote("Could not load events."));
    void load();
    const id = window.setInterval(load, 10_000);
    return () => window.clearInterval(id);
  }, [domain]);

  const connect = () =>
    connectDomain(domain, state).then(setToken).catch((e) => setNote(e.response?.data?.detail ?? "Could not connect."));

  return (
    <div className="panel" style={{ padding: 20, marginTop: 24 }}>
      <h2 className="section-title">Attacks on {domain}</h2>
      {events.length ? (
        <>
          <div style={{ height: 420, margin: "12px 0" }}><WorldMap threats={events} isDemo={false} /></div>
          {events.slice(0, 20).map((t) => (
            <div key={t.id} className={`case sev-${t.severity.toLowerCase()}`}>
              {new Date(t.timestamp).toLocaleString()} · {t.attackType} · from {t.sourceIp} ({t.sourceCountry}) · port {t.destinationPort ?? "?"}
            </div>
          ))}
        </>
      ) : (
        <>
          <p className="muted">No events received. Attacks can only be seen if your own server or firewall reports them here.</p>
          <label className="muted">Server location (Indian state){" "}
            <input className="field" value={state} onChange={(e) => setState(e.target.value)} />
          </label>{" "}
          <button className="btn btn-secondary" onClick={() => void connect()}>Connect this website</button>
        </>
      )}
      {token && (
        <>
          <p className="muted">Copy this now; the token is shown only once. Have your server send each blocked or suspicious request like this:</p>
          <pre style={{ whiteSpace: "pre-wrap", fontSize: 11, color: "var(--accent)" }}>{`curl -X POST ${API}/sensors/events \\
  -H "Sensor-Token: ${token}" -H "Content-Type: application/json" \\
  -d '{"source_ip":"ATTACKER_IP","destination_port":443,"event_type":"web_attack"}'`}</pre>
        </>
      )}
      {note && <p className="muted">{note}</p>}
    </div>
  );
}
