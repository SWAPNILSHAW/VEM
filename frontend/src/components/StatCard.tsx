// StatCard — now rendered inline in BrandDashboardPage as kpi-card divs
export function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="kpi-card">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {hint && <div className="kpi-sublabel">{hint}</div>}
    </div>
  );
}
