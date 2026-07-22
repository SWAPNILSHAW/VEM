// SentimentChart — legacy component, now rendered inline using ECharts in BrandDashboardPage
export function SentimentChart({ breakdown }: { breakdown: Record<string, number> }) {
  const total = Object.values(breakdown).reduce((a, b) => a + b, 0);
  if (total === 0) return <p style={{ color: "var(--text-tertiary)", fontSize: 13 }}>No sentiment data yet.</p>;

  const colorMap: Record<string, string> = {
    positive: "var(--green)",
    neutral: "var(--accent)",
    negative: "var(--red)",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
      {Object.entries(breakdown).map(([key, count]) => {
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return (
          <div key={key}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)", textTransform: "capitalize" }}>{key}</span>
              <span style={{ color: "var(--text-primary)", fontWeight: 700 }}>{pct}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${pct}%`, background: colorMap[key] ?? "var(--accent)" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
