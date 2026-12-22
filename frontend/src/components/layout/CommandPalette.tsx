import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const PAGES = [
  ["Overview", "/dashboard"], ["Global Threat Map", "/threat-map"], ["Live Threat Feed", "/threat-feed"],
  ["Incident Board", "/incidents"], ["IOC Search", "/ioc-search"], ["MITRE ATT&CK", "/mitre"], ["Threat Analytics", "/analytics"],
  ["India Geography", "/india"], ["Reports", "/reports"], ["Website Analyzer", "/analyze"],
];

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (to: string) => { setOpen(false); setQ(""); navigate(to); };
  const term = q.trim();

  return (
    <>
      <button className="btn btn-secondary" onClick={() => setOpen(true)}>Search <span className="hide-on-mobile muted">Ctrl K</span></button>
      {open && (
        <div className="palette-backdrop" onClick={() => setOpen(false)}>
          <form className="palette" onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => { e.preventDefault(); if (term) go(`/threat-feed?q=${encodeURIComponent(term)}`); }}>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" placeholder="IP, country, state, attack type, or page name" />
            {term && <button type="submit">Search events for “{term}”</button>}
            {PAGES.filter(([n]) => n.toLowerCase().includes(term.toLowerCase())).map(([n, to]) => (
              <button type="button" key={to} onClick={() => go(to)}>{n}</button>
            ))}
          </form>
        </div>
      )}
    </>
  );
}
