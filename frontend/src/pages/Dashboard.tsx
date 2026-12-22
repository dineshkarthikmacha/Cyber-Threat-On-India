import { useCallback, useEffect, useMemo, useRef, useState, Suspense, lazy } from "react";
import { FaExpand, FaGlobeAsia, FaSyncAlt } from "react-icons/fa";
import { Link } from "react-router-dom";
import { useLiveThreatFeed } from "../hooks/useLiveThreatFeed";
import { getOverviewStats, type OverviewStats } from "../services/threatApi";
import "./Dashboard.css";

const WorldMap = lazy(() => import("../components/dashboard/WorldMap"));
const LiveFeed = lazy(() => import("../components/dashboard/LiveFeed"));

type MapRegion = "worldwide" | "asia" | "india";
type Timeframe = "24h" | "7d" | "30d";
type SortOrder = "released" | "severity";

const timeframeMs: Record<Timeframe, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000
};

const severityRank: Record<string, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1
};

const initialOverview: OverviewStats = {
  total_events: 0,
  critical_events: 0,
  active_campaigns: 0,
  targeted_regions: 0
};

export default function Dashboard() {
  const { threats, isRefreshing, isUnavailable, isDemo, lastUpdated, refresh } = useLiveThreatFeed();
  const [overview, setOverview] = useState(initialOverview);
  const [region, setRegion] = useState<MapRegion>("worldwide");
  const [timeframe, setTimeframe] = useState<Timeframe>("24h");
  const [sortOrder, setSortOrder] = useState<SortOrder>("released");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const mapDashboardRef = useRef<HTMLDivElement>(null);

  const fetchOverview = useCallback(async () => {
    try {
      setOverview(await getOverviewStats());
    } catch (error) {
      console.error("Error loading dashboard metrics:", error);
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
    const interval = window.setInterval(() => void fetchOverview(), 10000);
    return () => window.clearInterval(interval);
  }, [fetchOverview]);

  useEffect(() => {
    const updateFullscreen = () => setIsFullscreen(document.fullscreenElement === mapDashboardRef.current);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  const visibleThreats = useMemo(() => {
    const cutoff = Date.now() - timeframeMs[timeframe];
    return threats
      .filter((threat) => new Date(threat.timestamp).getTime() >= cutoff)
      .sort((a, b) => {
        if (sortOrder === "severity") {
          return (severityRank[b.severity] ?? 0) - (severityRank[a.severity] ?? 0);
        }
        return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      });
  }, [threats, timeframe, sortOrder]);

  const handleRefresh = async () => {
    await refresh();
    await fetchOverview();
  };

  const toggleFullscreen = async () => {
    const container = mapDashboardRef.current;
    if (!container) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    try {
      await container.requestFullscreen();
    } catch (error) {
      console.error("Failed to enter fullscreen mode:", error);
    }
  };

  const statusLabel = isUnavailable ? "Feed offline" : isDemo ? "Simulation" : "Live stream";
  const statusClass = isUnavailable ? "offline" : isDemo ? "simulation" : "online";
  const updatedLabel = lastUpdated
    ? `${Math.max(0, Math.round((Date.now() - lastUpdated.getTime()) / 1000))}s ago`
    : "—";

  return (
    <div className="threat-map-dashboard" ref={mapDashboardRef}>
      <header className="threat-map-topbar">
        <Link className="threat-map-brand" to="/dashboard" aria-label="ICTIP dashboard">
          <span className="threat-map-brand-mark"><FaGlobeAsia /></span>
          <span>
            <strong>ICTIP</strong>
            <small>THREAT MAP</small>
          </span>
        </Link>
        <div className="threat-map-heading">
          <span>GLOBAL THREAT ACTIVITY</span>
          <strong>Live attack map</strong>
        </div>
        <div className="threat-map-topbar-actions">
          <span className={`threat-map-status ${statusClass}`}><i />{statusLabel}</span>
          <span className="threat-map-updated">Updated {updatedLabel}</span>
          <button type="button" className="threat-map-icon-button" onClick={handleRefresh} disabled={isRefreshing} aria-label="Refresh threat feed" title="Refresh feed">
            <FaSyncAlt className={isRefreshing ? "is-spinning" : ""} />
          </button>
          <button type="button" className="threat-map-icon-button" onClick={toggleFullscreen} aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"} title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}>
            <FaExpand />
          </button>
        </div>
      </header>

      <main className="threat-map-stage">
        <div className="threat-map-canvas">
          <Suspense fallback={<div className="threat-map-loading">Connecting to the live threat map…</div>}>
            <WorldMap threats={visibleThreats} isDemo={isDemo} region={region} showMapOverlays={false} />
          </Suspense>
        </div>

        <aside className="threat-map-controls" aria-label="Map controls">
          <div className="map-panel-heading">
            <div>
              <span className="map-panel-kicker">OUTBREAK</span>
              <h1>Threat activity</h1>
            </div>
            <span className={`threat-map-status compact ${statusClass}`}><i />{isUnavailable ? "OFFLINE" : isDemo ? "DEMO" : "LIVE"}</span>
          </div>

          <label className="map-control-label" htmlFor="threat-sort">Sort</label>
          <select id="threat-sort" className="map-select" value={sortOrder} onChange={(event) => setSortOrder(event.target.value as SortOrder)}>
            <option value="released">Latest activity</option>
            <option value="severity">Highest severity</option>
          </select>

          <label className="map-control-label" htmlFor="threat-timeframe">Timeframe</label>
          <select id="threat-timeframe" className="map-select" value={timeframe} onChange={(event) => setTimeframe(event.target.value as Timeframe)}>
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>

          <div className="map-control-label">Region</div>
          <div className="map-region-options" role="group" aria-label="Map region">
            {(["worldwide", "asia", "india"] as const).map((value) => (
              <button key={value} type="button" className={region === value ? "selected" : ""} aria-pressed={region === value} onClick={() => setRegion(value)}>
                {value === "worldwide" ? "Worldwide" : value === "asia" ? "Asia" : "India"}
              </button>
            ))}
          </div>

          <div className="map-panel-divider" />
          <div className="map-summary-grid">
            <div><span>Events tracked</span><strong>{overview.total_events.toLocaleString()}</strong></div>
            <div><span>Critical alerts</span><strong className="critical-value">{overview.critical_events.toLocaleString()}</strong></div>
          </div>

          <div className="map-panel-divider" />
          <div className="map-activity-window">
            <span className="map-control-label">Activity window</span>
            <strong>{visibleThreats.length.toLocaleString()} events <i /> {timeframe}</strong>
          </div>
          <p className="map-panel-footnote">Attack paths show reported activity targeting Indian infrastructure.</p>
        </aside>

        <section className="threat-map-live-panel" aria-label="Real-time attacks">
          <div className="live-panel-heading">
            <div>
              <span className="map-panel-kicker">LIVE TELEMETRY</span>
              <h2>Real-time attacks</h2>
            </div>
            <span className="live-event-count">{visibleThreats.length}</span>
          </div>
          <div className="live-panel-feed">
            <Suspense fallback={<div className="threat-map-loading">Loading events…</div>}>
              <LiveFeed threats={visibleThreats} />
            </Suspense>
          </div>
          {visibleThreats.length === 0 && (
            <p className="empty-threat-message">No events match the selected timeframe.</p>
          )}
        </section>

        <nav className="threat-map-dock" aria-label="Threat intelligence sections">
          <Link className="active" to="/dashboard">Attacks</Link>
          <Link to="/threat-feed">Threats</Link>
          <Link to="/india">Countries</Link>
          <Link to="/analytics">Industries</Link>
          <Link to="/ioc-search">IOC Search</Link>
          <span className="dock-divider" />
          <span className="dock-event-summary"><i /> {visibleThreats.length} events in view</span>
        </nav>
      </main>
    </div>
  );
}
