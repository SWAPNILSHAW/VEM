import { useState } from "react";

const reportItems = [
  {
    title: "Boardroom Snapshot",
    description: "One-page premium summary with AI visibility, geo share, citation quality, and top risks.",
  },
  {
    title: "Analyst Report View",
    description: "Narrative report with evidence drawers, recommendations, and provider diagnostics.",
  },
  {
    title: "CSV Export Pack",
    description: "Raw geo metrics, evidence rows, citation sources, and competitor comparison data.",
  },
  {
    title: "Weekly Digest",
    description: "Auto-generated visibility change summary with provider trust-gap alerts.",
  },
];

export function ReportsPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const apiBase = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");

  async function handleExport(title: string) {
    const format = title === "CSV Export Pack" ? "csv" : "pdf";
    setLoading(title);
    try {
      const url = `${apiBase}/v1/reports/export?report_type=${encodeURIComponent(title)}&format=${format}`;
      const res = await fetch(url, { method: "GET" });
      if (!res.ok) {
        const text = await res.text();
        alert(`Export failed: ${res.status} ${res.statusText}\n${text}`);
        return;
      }
      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      const cd = res.headers.get("content-disposition");
      let filename = `${title.replace(/\s+/g, "_").toLowerCase()}.${format}`;
      if (cd) {
        const m = /filename\s*=\s*"?([^";]+)"?/.exec(cd);
        if (m) filename = m[1];
      }

      // Validate content-type (allow octet-stream as a fallback)
      const expected = format === "pdf" ? ["application/pdf"] : format === "csv" ? ["text/csv", "application/csv"] : ["application/json"];
      const allowed = ["application/octet-stream", ...expected];
      if (!allowed.some((t) => contentType.includes(t))) {
        const text = await res.text();
        alert(`Export failed: unexpected response content-type: ${contentType}\n${text.slice(0, 2000)}`);
        return;
      }

      const blob = await res.blob();

      // Extra validation for PDF files: check magic bytes
      if (format === "pdf") {
        if (blob.size < 5) {
          const txt = await blob.text();
          alert(`Export failed: empty or invalid PDF returned\n${txt.slice(0, 2000)}`);
          return;
        }
        const ab = await blob.arrayBuffer();
        const header = new TextDecoder("utf-8").decode(new Uint8Array(ab).slice(0, 5));
        if (!header.startsWith("%PDF")) {
          const txt = new TextDecoder("utf-8").decode(new Uint8Array(ab));
          alert(`Export failed: server did not return a valid PDF. Response starts with:\n${txt.slice(0, 2000)}`);
          return;
        }
      }

      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      URL.revokeObjectURL(link.href);
      link.remove();
    } catch (err: any) {
      alert("Export failed: " + (err?.message || String(err)));
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="page-stack">
      <section className="panel panel-hero">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Reports</p>
            <h2 className="panel-title">Export the data in formats that are easy to share and understand</h2>
          </div>
        </div>

        <div className="dashboard-grid dashboard-grid-secondary">
          {reportItems.map((item) => (
            <section key={item.title} className="panel">
              <div className="panel-head compact">
                <div>
                  <p className="eyebrow">Report Type</p>
                  <h3 className="section-title">{item.title}</h3>
                </div>
              </div>
              <p className="panel-copy">{item.description}</p>
              <button
                type="button"
                className="primary-button secondary-width"
                onClick={() => handleExport(item.title)}
                disabled={loading !== null}
              >
                {loading === item.title ? "Exporting…" : "Configure"}
              </button>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
