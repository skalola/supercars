import type { MaintenanceHealth } from "@/modules/maintenance/domain/maintenance-health";

type MaintenancePanelProps = {
  serviceName: string;
  description: string;
  dueAt: string;
  orBy: string;
  health: MaintenanceHealth;
};

export function MaintenancePanel({ serviceName, description, dueAt, orBy, health }: MaintenancePanelProps) {
  return (
    <section id="vehicle-maintenance" className="vehicle-intelligence-card vehicle-intelligence-maintenance-card">
      <div className="vehicle-intelligence-card-heading"><span>Maintenance Intelligence</span></div>
      <div className={`vehicle-intelligence-health-row ${health.tone === "pending" ? "is-pending-data" : ""}`}>
        <div>
          <span>Next Recommended Service</span>
          <strong>{serviceName}</strong>
          <p>{description}</p>
          <div className="vehicle-intelligence-due-row">
            <article><span>Due At</span><strong>{dueAt}</strong></article>
            <article><span>Or By</span><strong>{orBy}</strong></article>
          </div>
        </div>
        <div className="vehicle-intelligence-health-score">
          <div className={`vehicle-intelligence-health-ring is-${health.tone}`}><strong>{health.score}</strong><span>/100</span></div>
          <small>{health.label}</small>
        </div>
        {health.tone === "pending" ? (
          <div className="vehicle-intelligence-checklist vehicle-intelligence-pending-state">
            <strong>Awaiting records</strong>
            <span><i aria-hidden="true">•</i><b>Add mileage</b><em>Needed</em></span>
            <span><i aria-hidden="true">•</i><b>Log service</b><em>Pending</em></span>
            <span><i aria-hidden="true">•</i><b>Upload docs</b><em>Optional</em></span>
          </div>
        ) : (
          <div className="vehicle-intelligence-checklist">
            {health.items.map((item) => (
              <span key={item.label} className={item.status === "Good" ? "is-complete" : item.status === "Due" ? "is-due" : ""}>
                <i aria-hidden="true">{item.status === "Good" ? "✓" : item.status === "Due" ? "!" : "•"}</i>
                <b>{item.label}</b><em>{item.status}</em>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
