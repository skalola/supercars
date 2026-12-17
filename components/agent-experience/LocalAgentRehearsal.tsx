import { headers } from "next/headers";

type Scenario = "automaker" | "supplier" | "retailer" | "shop";

function isScenario(value: unknown): value is Scenario {
  return value === "automaker" || value === "supplier" || value === "retailer" || value === "shop";
}

export async function getLocalAgentScenario(requested: unknown) {
  const configured = process.env.SCD_LOCAL_AGENT_RUNTIME_ORIGIN;
  if (!configured || !isScenario(requested)) return undefined;
  const host = (await headers()).get("host");
  if (!/^127\.0\.0\.1:\d{1,5}$/.test(host ?? "")) return undefined;
  try {
    const runtime = new URL(configured);
    if (runtime.protocol === "http:" && runtime.hostname === "127.0.0.1" && runtime.port && runtime.origin === configured) {
      return new URL(`/embed/${requested}/chat`, runtime).href;
    }
  } catch {
    return undefined;
  }
}

export function LocalAgentRehearsal({ src }: { src: string }) {
  return <section className="scd-agent-rehearsal" aria-label="SupercarDash agent sandbox">
    <iframe title="SupercarDash agent" src={src} />
  </section>;
}
