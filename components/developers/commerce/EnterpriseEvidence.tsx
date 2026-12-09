export function EnterpriseEvidence() {
  return <div className="enterprise-evidence">
    <dl className="enterprise-record enterprise-proof-panels">
      <div><dt>Synthetic controls</dt><dd><strong>2 of 2 withheld</strong> Live enquiries against a synthetic Ferrari catalog withheld recommendations where reviewed applications were missing. Provider-path times were 533 ms and 511 ms.</dd></div>
      <div><dt>Historical diagnostic research</dt><dd><strong>2 of 10 credited</strong> Independent semantic grading of the full adaptive system on a ten-question diagnostic panel. <a href="/developers/docs#orchestration">Technical evaluation documentation</a>.</dd></div>
      <div><dt>Real-world outcomes and coverage</dt><dd><strong>Outcomes unavailable</strong> Customer fitment accuracy, review time, and throughput remain pilot measures. Coverage depends on the approved catalog and its application evidence.</dd></div>
    </dl>
    <div className="enterprise-method"><h3>Evaluation methodology</h3>
      <p>Compare the same held-out cases against reviewer-established outcomes. Record supported matches, unsupported matches, clarification, and end-to-end review time separately.</p>
    </div>
  </div>;
}

const controls = [
  ["Authentication and isolation", "Account sessions and organization-scoped keys. Tenant records are isolated from other workspaces."],
  ["API permissions", "Credentials are scoped by environment, operation, and manufacturer. Production entitlements require qualification."],
  ["Evidence and revisions", "Responses preserve source references and unresolved attributes. Company catalogs and vehicle configurations carry revisions."],
  ["Usage metering", "Request limits are tracked per organization window. Eligible workspace token usage is metered separately."],
  ["Data withdrawal", "Withdrawing source access excludes that evidence from subsequent authorized reads."],
  ["Human approval", "People review missing or conflicting evidence, approve safety-sensitive work, and approve final orders."],
];

export function EnterpriseTrust() {
  return <>
    <dl className="enterprise-trust enterprise-record">{controls.map(([title, body]) => <div key={title}><dt>{title}</dt><dd>{body}</dd></div>)}</dl>
    <p className="enterprise-scope">Coverage begins with manufacturer-reported VIN identity and authorized application, stock, and service records. A VIN describes factory data. Installed equipment, conversions, and gaps in catalog coverage require additional evidence.</p>
  </>;
}
