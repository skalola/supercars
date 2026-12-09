const audiences = [
  { label: "Parts retailers", benefit: "Turn conversations into parts baskets.", mark: "□" },
  { label: "Repair shops", benefit: "Turn service needs into prepared jobs.", mark: "⚙" },
  { label: "Dealerships", benefit: "Connect vehicle history with service opportunities.", mark: "▥" },
  { label: "Automotive platforms", benefit: "Add intelligence to existing products.", mark: "‹/›" },
];

export function EnterpriseSolutions() {
  return <ul className="lifecycle-audiences">{audiences.map(({ label, benefit, mark }) =>
    <li key={label}><span className="lifecycle-mark" aria-hidden="true">{mark}</span><strong>{label}</strong><span>{benefit}</span></li>
  )}</ul>;
}
