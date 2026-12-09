import { buildPilotCase, miles, pilotRequirementLabel, pilotVehicles } from "./pilot-workflow";

const vehicle = pilotVehicles[0];

export function ServiceHandoff() {
  const { solution } = buildPilotCase(vehicle, "repair", true);
  const basket = solution.basket;
  const total = basket?.total;
  const subtotal = total && new Intl.NumberFormat("en-US", {
    style: "currency", currency: total.currency,
  }).format(total.amountMinor / 100);

  return <div className="commerce-board commerce-primary-visual lifecycle-handoff">
    <div className="commerce-board-label"><span><i /> {vehicle.label}</span><span>ILLUSTRATIVE · REVIEW ONLY</span></div>
    <div className="commerce-diagram-split">
      <div>
        <h3>Front brake replacement</h3>
        <ul className="pilot-list">{solution.requirements.filter(item => item.requiredUnits).map(item => {
          const stock = basket?.lines.find(line => line.component === item.component);
          return <li key={item.component}><strong>{item.requiredUnits} × {pilotRequirementLabel(item.component)}</strong><span>{stock ? `${stock.packagesNeeded} pack(s) in sample stock` : "Stock check needed"}</span></li>;
        })}</ul>
        {subtotal && <p><strong>{subtotal}</strong> sample parts subtotal</p>}
      </div>
      <div className="commerce-inspector">
        <h3>Incoming shop job</h3>
        <dl className="enterprise-record">
          <div><dt>Shop capabilities</dt><dd>Brake kit experience and inspection equipment required</dd></div>
          <div><dt>Draft quote</dt><dd>Parts subtotal ready · labor and availability need review</dd></div>
          <div><dt>Appointment</dt><dd>Pending shop acceptance and scheduling</dd></div>
        </dl>
        <a className="home-button home-secondary" href="/developers/playground?mode=pilot" data-cta="service_handoff_pilot">Try the quote and service handoff</a>
      </div>
    </div>
  </div>;
}

const history = [
  ["Factory configuration", "Original VIN", "Factory build identifies the starting brake package. Later installations require their own records."],
  ["Scheduled maintenance", miles(vehicle.lastService), "The service record and mileage inform the next maintenance check."],
  ["Brake package confirmed", "Installer inspection", "Installed carbon-ceramic package confirmed. A conversion needs a new revision."],
  ["Front brakes serviced", miles(vehicle.mileage), "Replacement pads and rotors linked to configuration · technician sign-off."],
  ["Next service", "Current vehicle record", "Next parts search starts from the updated record."],
];

export function VehicleHistory() {
  return <div className="commerce-board commerce-primary-visual">
    <div className="commerce-board-label"><span><i /> {vehicle.label}</span><span>ILLUSTRATIVE HISTORY</span></div>
    <ol className="lifecycle-history" aria-label="Vehicle history timeline">
      {history.map(([title, marker, description]) => <li key={title}>
        <span>{marker}</span><strong>{title}</strong><p>{description}</p>
      </li>)}
    </ol>
    <p className="commerce-note">Reviewed events can inform future recommendations. Access and retention depend on record permissions and workspace policy.</p>
  </div>;
}
