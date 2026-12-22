import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Navbar from "../components/layout/Navbar";
import Sidebar from "../components/layout/Sidebar";


export default function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(window.innerWidth < 1200);
  const location = useLocation();
  const isMapDashboard = location.pathname === "/dashboard";


  return (
    <div className={`app-shell${isMapDashboard ? " map-dashboard-shell" : ""}`} style={{ display: "flex", minHeight: "100vh" }}>
      {!isMapDashboard && <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />}
      <main className={`main-content ${sidebarCollapsed ? "sidebar-collapsed" : ""}`} style={{ flex: 1, minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        {!isMapDashboard && <Navbar onMenuToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />}
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.2 }}
            style={{ flex: 1, display: "flex", flexDirection: "column" }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}