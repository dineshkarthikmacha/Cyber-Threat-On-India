import type { DomainScanResult } from "../../types/scanner";

export default function ScanFindings({ result }: { result: DomainScanResult }) {
  return (
    <div className="grid-2" style={{ marginTop: 24 }}>
      <div className="panel" style={{ padding: 20 }}>
        <h2 className="section-title">Weaknesses found ({result.findings.length})</h2>
        {result.findings.map((f, i) => (
          <div key={i} className={`case sev-${f.severity.toLowerCase()}`}>
            <b>{f.severity}: {f.title}</b>
            <div className="muted">{f.fix}</div>
          </div>
        ))}
        {!result.findings.length && <p className="muted">None of these checks failed.</p>}
        <p className="muted" style={{ fontSize: 11 }}>Surface checks only. This does not test application flaws such as injection or broken login.</p>
      </div>
      <div className="panel" style={{ padding: 20 }}>
        <h2 className="section-title">Ports</h2>
        {result.ports ? result.ports.map((p) => (
          <div className="bar-row" key={p.port} style={{ gridTemplateColumns: "1fr auto" }}>
            <span>{p.port} · {p.service}</span>
            <b style={{ color: p.open ? "#ff914d" : "#91a0b3" }}>{p.open ? "OPEN" : "not reachable"}</b>
          </div>
        )) : <p className="muted">Not checked. Tick the permission box and analyze again.</p>}
      </div>
    </div>
  );
}
