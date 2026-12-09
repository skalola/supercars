const audiences = [
  { label: "Parts retailers", benefit: "Find the right parts.", mark: "□" },
  { label: "Repair shops", benefit: "Receive better-prepared jobs.", mark: "⚙" },
  { label: "Dealerships", benefit: "Connect service and parts demand.", mark: "▥" },
  { label: "Automotive platforms", benefit: "Integrate the vehicle lifecycle.", mark: "‹/›" },
];

export function EnterpriseSolutions() {
  return <ul className="lifecycle-audiences">{audiences.map(({ label, benefit, mark }) =>
    <li key={label}><span className="lifecycle-mark" aria-hidden="true">{mark}</span><strong>{label}</strong><span>{benefit}</span></li>
  )}</ul>;
}
