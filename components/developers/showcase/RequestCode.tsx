"use client";
import { useState } from "react";
import { Choices } from "./Choices";
export function RequestCode({
  message = "Does DEMO-458-PAD-A fit my vehicle?",
  vin,
}: {
  message?: string;
  vin?: string;
}) {
  const [lang, set] = useState(0),
    [notice, setNotice] = useState("");
  const url = "https://supercardash.com/api/v1/parts/enquiries";
  const body = JSON.stringify(
    {
      datasetRevisionId: "YOUR_AUTHORIZED_REVISION",
      solutionVersion: "1.0",
      message,
      ...(vin ? { vehicle: { mode: "VIN", vin } } : {}),
    },
    null,
    2,
  );
  const snippets = [
    `curl -X POST '${url}' \\\n  -H "Authorization: Bearer $SUPERCARDASH_API_KEY" \\\n  -H "Idempotency-Key: $INQUIRY_KEY" \\\n  -H 'Content-Type: application/json' \\\n  --data '${body.replaceAll("'", "'\\''")}'`,
    `const response = await fetch("${url}", {\n  method: "POST",\n  headers: {\n    Authorization: "Bearer " + process.env.SUPERCARDASH_API_KEY,\n    "Idempotency-Key": process.env.INQUIRY_KEY,\n    "Content-Type": "application/json"\n  },\n  body: JSON.stringify(${body})\n});\nconsole.log(await response.json());`,
    `import json, os, urllib.request\n\nbody = ${body}\nrequest = urllib.request.Request("${url}", data=json.dumps(body).encode(), headers={\n    "Authorization": "Bearer " + os.environ["SUPERCARDASH_API_KEY"],\n    "Idempotency-Key": os.environ["INQUIRY_KEY"],\n    "Content-Type": "application/json"\n})\nwith urllib.request.urlopen(request) as response:\n    print(json.load(response))`,
  ];
  return (
    <div className="request-code">
      <Choices
        name="Request language"
        labels={["cURL", "JavaScript", "Python"]}
        value={lang}
        change={(i) => {
          set(i);
          setNotice("");
        }}
      />
      <pre tabIndex={0}>
        <code>{snippets[lang]}</code>
      </pre>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(snippets[lang]);
            setNotice("Copied");
          } catch {
            setNotice("Select the example to copy it.");
          }
        }}
      >
        Copy code
      </button>
      <span role="status"> {notice}</span>
    </div>
  );
}
