export function AdminPage() {
  return (
    <div className="page-stack">
      <section className="panel panel-hero">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Admin</p>
            <h2 className="panel-title">Manage providers, prompts, usage, and workspace settings in one place</h2>
          </div>
        </div>

        <div className="dashboard-grid dashboard-grid-secondary">
          {[
            ["Provider health", "OpenAI, Anthropic, and Gemini adapters with mock fallback enabled."],
            ["Prompt governance", "Control prompt sets, schedule defaults, and analyst-approved templates."],
            ["Usage quotas", "Track interactive scans, scheduled runs, and export volume by workspace."],
            ["Audit posture", "Review configuration changes, role updates, and operational activity."],
          ].map(([title, description]) => (
            <section key={title} className="panel">
              <div className="panel-head compact">
                <div>
                  <p className="eyebrow">Admin Area</p>
                  <h3 className="section-title">{title}</h3>
                </div>
              </div>
              <p className="panel-copy">{description}</p>
              <div className="leaderboard-list">
                <div className="leaderboard-item">
                  <div>
                    <strong>Status</strong>
                    <span>Ready for enterprise phase hardening</span>
                  </div>
                  <div>
                    <strong>Next</strong>
                    <span>RBAC, SSO, audit logs</span>
                  </div>
                </div>
              </div>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
