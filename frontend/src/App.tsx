import { Suspense, lazy, useEffect, useEffectEvent, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";

import { CommandPalette } from "./components/CommandPalette";
import { PageSkeleton } from "./components/PageSkeleton";
import { Badge, Button } from "./components/ui";
import { isDemoMode } from "./lib/runtime";
import { useUIStore } from "./store/uiStore";

const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((module) => ({ default: module.DashboardPage })),
);
const QueryWorkspacePage = lazy(() =>
  import("./pages/QueryWorkspacePage").then((module) => ({ default: module.QueryWorkspacePage })),
);
const GeoInsightsPage = lazy(() =>
  import("./pages/GeoInsightsPage").then((module) => ({ default: module.GeoInsightsPage })),
);
const BrandDashboardPage = lazy(() =>
  import("./pages/BrandDashboardPage").then((module) => ({ default: module.BrandDashboardPage })),
);
const EvidenceExplorerPage = lazy(() =>
  import("./pages/EvidenceExplorerPage").then((module) => ({ default: module.EvidenceExplorerPage })),
);
const CitationsPage = lazy(() =>
  import("./pages/CitationsPage").then((module) => ({ default: module.CitationsPage })),
);
const CompetitorsPage = lazy(() =>
  import("./pages/CompetitorsPage").then((module) => ({ default: module.CompetitorsPage })),
);
const ReportsPage = lazy(() =>
  import("./pages/ReportsPage").then((module) => ({ default: module.ReportsPage })),
);
const AlertsPage = lazy(() =>
  import("./pages/AlertsPage").then((module) => ({ default: module.AlertsPage })),
);
const AdminPage = lazy(() =>
  import("./pages/AdminPage").then((module) => ({ default: module.AdminPage })),
);

const primaryNavItems = [
  { to: "/", label: "Overview", icon: "OV" },
  { to: "/search", label: "Copilot", icon: "AI" },
  { to: "/brands", label: "Brand Detail", icon: "BD" },
  { to: "/evidence", label: "Evidence", icon: "EV" },
];

const extendedViews = [
  { to: "/geo", label: "GEO Insights" },
  { to: "/citations", label: "Citation Sources" },
  { to: "/competitors", label: "Competition" },
  { to: "/reports", label: "Reports" },
  { to: "/alerts", label: "Alerts" },
  { to: "/admin", label: "Admin" },
];

const commandActions = [
  ...primaryNavItems.map((item) => ({
    id: item.to,
    label: item.label,
    description: `Open ${item.label.toLowerCase()} inside the primary workspace.`,
    path: item.to,
  })),
  ...extendedViews.map((item) => ({
    id: item.to,
    label: item.label,
    description: `Open ${item.label.toLowerCase()} from the extended AI visibility views.`,
    path: item.to,
  })),
];

function LoadingFallback() {
  return <PageSkeleton title="Loading AI visibility workspace" cards={2} />;
}

function usePageTitle() {
  const location = useLocation();
  const routeMap: Record<string, { title: string; subtitle: string }> = {
    "/": { title: "Overview", subtitle: "Track where AI is amplifying your brand and where it is leaving room for competitors." },
    "/search": { title: "AI Visibility Copilot", subtitle: "Ask natural questions, compare providers, and turn weak visibility into clear next actions." },
    "/query": { title: "AI Visibility Copilot", subtitle: "Ask natural questions, compare providers, and turn weak visibility into clear next actions." },
    "/geo": { title: "GEO Insights", subtitle: "Prioritize the markets where your brand is easiest to miss and easiest to improve." },
    "/citations": { title: "Citation Sources", subtitle: "See which sources are shaping AI answers and where your authority footprint is thin." },
    "/evidence": { title: "Evidence Timeline", subtitle: "Review the exact snippets, tone, and provider context behind every visibility signal." },
    "/competitors": { title: "Competition", subtitle: "Measure how consistently the market conversation favors your brand versus alternatives." },
    "/brands": { title: "Brand Health", subtitle: "Monitor score, coverage, tone, and recovery opportunities for a single brand." },
    "/reports": { title: "Reports", subtitle: "Export stakeholder-ready visibility snapshots and analyst narratives." },
    "/alerts": { title: "Alerts", subtitle: "Watch for drops in mention share, citation quality, and provider agreement." },
    "/admin": { title: "Admin", subtitle: "Control workspaces, prompts, and the operating settings behind the product." },
  };
  return routeMap[location.pathname] ?? routeMap["/"];
}

export default function App() {
  const [workspace, setWorkspace] = useState("Global Growth");
  const navigate = useNavigate();
  const location = useLocation();
  const page = usePageTitle();
  const theme = useUIStore((state) => state.theme);
  const setTheme = useUIStore((state) => state.setTheme);
  const commandPaletteOpen = useUIStore((state) => state.commandPaletteOpen);
  const setCommandPaletteOpen = useUIStore((state) => state.setCommandPaletteOpen);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const handleGlobalShortcut = useEffectEvent((event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      const open = useUIStore.getState().commandPaletteOpen;
      useUIStore.getState().setCommandPaletteOpen(!open);
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", handleGlobalShortcut);
    return () => window.removeEventListener("keydown", handleGlobalShortcut);
  }, [handleGlobalShortcut]);

  return (
    <div className="copilot-shell">
      <aside className="copilot-sidebar">
        <div className="copilot-brand">
          <div className="copilot-brand-mark">VC</div>
          <div>
            <div className="copilot-brand-name">VEM Copilot</div>
            <div className="copilot-brand-tag">AI-native visibility intelligence</div>
          </div>
        </div>

        <div className="copilot-workspace-card">
          <span className="copilot-label">Active workspace</span>
          <select className="copilot-workspace-select" value={workspace} onChange={(event) => setWorkspace(event.target.value)}>
            <option>Global Growth</option>
            <option>Enterprise AI</option>
            <option>Regional GEO Lab</option>
          </select>
          <p>Compare answer visibility, official-site presence, and provider disagreement from one operating view.</p>
        </div>

        <div className="nav-section">
          <div className="nav-section-label">Workspace</div>
          <nav className="nav-stack">
            {primaryNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => (isActive ? "nav-item nav-item-active" : "nav-item")}
              >
                <span className="nav-item-icon">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="copilot-secondary-note">
          <span className="copilot-label">Extended views</span>
          <p>GEO, citations, competition, reports, alerts, and admin stay available through the command palette.</p>
          <div className="copilot-secondary-tags">
            {extendedViews.slice(0, 4).map((item) => (
              <span key={item.to} className="copilot-secondary-tag">
                {item.label}
              </span>
            ))}
          </div>
        </div>

        <div className="copilot-sidebar-foot">
          <Badge variant={isDemoMode ? "warning" : "success"} dot>
            {isDemoMode ? "Demo dataset active" : "Live backend connection ready"}
          </Badge>
          <p>
            {isDemoMode
              ? "This workspace is running with bundled sample analytics. Point the frontend at a live backend for production data."
              : "The interface is now tuned for explainable AI visibility decisions instead of raw metric browsing."}
          </p>
          <Button variant="ghost" size="sm" onClick={() => setCommandPaletteOpen(true)}>
            Open command palette
          </Button>
        </div>
      </aside>

      <main className="copilot-main">
        <motion.header
          className="copilot-topbar"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
        >
          <div>
            <p className="topbar-eyebrow">AI Visibility Platform</p>
            <h1 className="topbar-title">{page.title}</h1>
            <p className="topbar-subtitle">{page.subtitle}</p>
          </div>

          <div className="copilot-topbar-actions">
            <Badge variant="neutral">Cmd/Ctrl + K</Badge>
            <Button variant="ghost" size="sm" onClick={() => setCommandPaletteOpen(true)}>
              Search workspace
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </Button>
            <Button variant="gradient" size="md" onClick={() => navigate("/search")}>
              New visibility scan
            </Button>
          </div>
        </motion.header>

        <div className="copilot-strip">
          <div className="copilot-strip-card">
            <span className="copilot-strip-label">Current workspace</span>
            <strong>{workspace}</strong>
          </div>
          <div className="copilot-strip-card">
            <span className="copilot-strip-label">Operating mode</span>
            <strong>{isDemoMode ? "Demo-safe analytics" : "Live API contracts preserved"}</strong>
          </div>
          <div className="copilot-strip-card copilot-strip-summary">
            <span className="copilot-strip-label">Extended views</span>
            <strong>Use the command palette for deeper analysis flows</strong>
            <p>Keep the main workspace focused on overview, copilot, brand health, and evidence.</p>
          </div>
        </div>

        {isDemoMode ? (
          <div className="callout success">
            Demo mode is enabled. Point <code>VITE_API_BASE_URL</code> at a deployed backend when you want live AI visibility runs.
          </div>
        ) : null}

        <section className="page-stage">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <Suspense fallback={<LoadingFallback />}>
                <Routes location={location}>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/search" element={<QueryWorkspacePage />} />
                  <Route path="/query" element={<QueryWorkspacePage />} />
                  <Route path="/geo" element={<GeoInsightsPage />} />
                  <Route path="/citations" element={<CitationsPage />} />
                  <Route path="/evidence" element={<EvidenceExplorerPage />} />
                  <Route path="/competitors" element={<CompetitorsPage />} />
                  <Route path="/brands" element={<BrandDashboardPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/alerts" element={<AlertsPage />} />
                  <Route path="/admin" element={<AdminPage />} />
                </Routes>
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </section>
      </main>

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        actions={commandActions}
      />
    </div>
  );
}
