const controls = [
  { label: "Source evidence", mark: "✓" },
  { label: "Vehicle-specific checks", mark: "◎" },
  { label: "Revision history", mark: "↳" },
  { label: "Scoped API keys", mark: "⌑" },
  { label: "Tenant isolation", mark: "◇" },
  { label: "Human approval", mark: "✓" },
];

export function EnterpriseTrust() {
  return <div className="lifecycle-trust">
    <ul>{controls.map(({ label, mark }) => <li key={label}><span className="lifecycle-mark" aria-hidden="true">{mark}</span>{label}</li>)}</ul>
    <p className="commerce-note">Synthetic controls withheld both unsupported matches. A separate diagnostic panel credited 2 of 10 answers. Real-world fitment outcomes are unavailable.</p>
    <p className="commerce-note">Coverage depends on authorized records. Missing or conflicting evidence requires review. Production access is scoped by workspace and operation.</p>
    <nav aria-label="Evidence and coverage">
      <a href="/developers/docs#orchestration" data-cta="trust_evaluation">Evaluation methodology</a>
      <a href="/developers/docs#fitment" data-cta="trust_coverage">Coverage and limitations</a>
      <a href="/developers/docs#authentication" data-cta="trust_api_controls">API controls</a>
    </nav>
  </div>;
}
