export function AlertsPage() {
  return (
    <div className="page-stack">
      <section className="panel panel-hero">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Alerts</p>
            <h2 className="panel-title">Get notified when visibility drops, sources change, or competitors move ahead</h2>
          </div>
        </div>

        <div className="dashboard-grid dashboard-grid-secondary">
          {[
            "Visibility score drops below threshold",
            "Competitor share-of-answer rises above target brand",
            "First-party citation count drops by 20%",
            "Regional sentiment drift turns negative",
          ].map((rule) => (
            <section key={rule} className="panel">
              <div className="panel-head compact">
                <div>
                  <p className="eyebrow">Alert Type</p>
                  <h3 className="section-title">{rule}</h3>
                </div>
                <span className="pill tone-warning">Draft</span>
              </div>
              <p className="panel-copy">Configure delivery to Slack, email, or an analyst workflow queue for investigation and remediation.</p>
              <button type="button" className="icon-button">
                Create rule
              </button>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
