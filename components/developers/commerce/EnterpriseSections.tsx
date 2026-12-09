const audiences = [
  { label: "Parts retailers", benefit: "Help customers find the right parts.", mark: "□" },
  { label: "Repair shops", benefit: "Receive better-prepared service jobs.", mark: "⚙" },
  { label: "Dealerships", benefit: "Connect vehicle history with service and parts.", mark: "▥" },
  { label: "Automotive platforms", benefit: "Add automotive intelligence to existing products.", mark: "‹/›" },
];

export function EnterpriseSolutions() {
  return <ul className="lifecycle-audiences">{audiences.map(({ label, benefit, mark }) =>
    <li key={label}><span className="lifecycle-mark" aria-hidden="true">{mark}</span><strong>{label}</strong><span>{benefit}</span></li>
  )}</ul>;
}
