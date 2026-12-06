import type { ConsumerGuidance } from "./consumer-guidance";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { mechanic100Sources } from "./mechanic-100-sources";

type Scan = {
  missing: Set<string>;
  peersOnline: boolean;
  allOnline: boolean;
  historical: boolean;
  segment?: "same" | "different";
};

const names = new Map(Object.entries({
  "transmission controller": "TCM", "transmission control module": "TCM", "gearbox computer": "TCM",
  "engine computer": "ECM", "engine control module": "ECM", "abs module": "ABS",
}));
const moduleName = `(?:tcm|tecu|ecm|pcm|bcm|abs|gateway|radio|${[...names.keys()].join("|")})`;
const moduleList = `((?:the )?${moduleName}(?:(?:, (?:and )?| and )(?:the )?${moduleName})*)`;
const missing = new RegExp(`^(?:only )?${moduleList} (?:is |are |was |were )?(?:offline|unreachable|not responding|won't respond|won’t respond|won't talk to (?:my|the) scanner)$`, "i");
const unreachable = new RegExp(`^(?:(?:my|the) (?:scanner|scan tool)|i) (?:can't|can’t|cannot|couldn't|couldn’t) (?:reach|see|communicate with|talk to) ${moduleList}$`, "i");
const reports = new RegExp(`^${moduleList} (?:stored|logged|had stored) U0101$`, "i");
const sameScan = /^(?:on |during |in )?(?:that |the |this )?same (?:scan|snapshot)[:,]?\s*/i;
const location = /^(?:the (?:wiring |network )?diagram (?:puts|shows) (?:both|them|these modules)(?: modules)? on |(?:they(?:'re| are)|both (?:modules )?are) on )(?:the |a )?(same (?:bus|segment|network)|different (?:buses|networks|segments))$/i;
const peerStatus = /^(?:(?:all|every) (?:the )?other|the rest of the) (?:modules?|controllers?) on (?:that(?: same)?|the same) (?:bus|segment|network) (?:respond(?:s|ed)?|(?:is|are|were) (?:online|reachable))$/i;
const differentBusPeer = new RegExp(`^(?:the )?${moduleName} (?:responds|responded|is online) on a different (?:bus|network|segment)$`, "i");
const question = /^(?:where (?:should|do) (?:i|we) start|what (?:should|do) (?:i|we) check(?: next)?|is (?:the|my) (?:tcm|transmission controller|network|bus) (?:bad|dead|down|at fault)|does (?:it|the tcm) need (?:replacing|replacement))\?$/i;

function observe(clause: string, scan: Scan): boolean {
  const text = clause.replace(/^(?:on|during) (?:the |a )?(?:full|current) scan[:,]?\s*/i, "").replace(sameScan, "");
  const absent = missing.exec(text) ?? unreachable.exec(text);
  if (absent) {
    for (const word of absent[1].toLowerCase().split(/, (?:and )?| and /)) {
      const key = word.replace(/^the /, "");
      scan.missing.add(names.get(key) ?? key.toUpperCase());
    }
    return true;
  }
  if (peerStatus.test(text)) { scan.peersOnline = true; return true; }
  if (/^all (?:installed )?modules (?:respond(?:ed)?|are online)(?: now)?$/i.test(text)) { scan.allOnline = true; return true; }
  if (reports.test(text)) { scan.historical = true; return true; }
  const segment = location.exec(text);
  if (segment) {
    const next = segment[1].startsWith("same") ? "same" : "different";
    if (scan.segment && scan.segment !== next) return false;
    scan.segment = next;
    return true;
  }
  // A reply from another bus gives no direct evidence about the missing node’s peers.
  return differentBusPeer.test(text);
}


function interpret(scan: Scan): Pick<ConsumerGuidance, "title" | "detail" | "question"> | undefined {
  const nodes = [...scan.missing].join(" and ");
  if (scan.allOnline && scan.missing.size) return { title: "Confirm the scan timing", detail: "The report lists a missing module and also says every module responded.", question: "Which modules were reachable while the fault was present?" };
  if (scan.historical && scan.allOnline) return {
    title: "Communication is back on the current scan",
    detail: "U0101 records a loss of communication with the transmission controller. Save the reporting modules, code status and event conditions. Compare another full scan during the symptom before assigning a cause.",
  };
  if (scan.missing.size === 1 && scan.peersOnline) return {
    title: `Start at the ${nodes} and its network branch`,
    detail: `The other modules on this bus responded while the ${nodes} was unreachable. Verify the module’s loaded power and ground, wake-up supply if fitted, connector and branch wiring using the vehicle diagram. This narrows the search without establishing a failed module.`,
  };
  if (scan.missing.size > 1 && scan.segment === "same") return {
    title: "Check what the missing modules share",
    detail: `${nodes} were unreachable on the same bus. Compare their common power, grounds and communication wiring on the fitted diagram. A branch or single device can also disrupt peers. Check which other nodes on this segment still respond before localizing the fault.`,
  };
  if (scan.missing.size > 1 && scan.segment === "different") return {
    title: "Trace the paths across both networks",
    detail: `${nodes} were unreachable on different buses. Check the scanner’s access to each network and the diagram for a common gateway, wake-up or supply path. Compare working peers on each bus before assigning a fault to either branch.`,
  };
  if (!scan.missing.size && !scan.historical) return;
  return {
    title: "Compare module responses during the fault",
    detail: scan.missing.size ? `The scan could not reach ${nodes}. Check that the scanner supports the installed modules and that they should be awake.` : "The modules that stored U0101 reported the loss. Their codes alone cannot identify which modules are reachable now.",
    question: !scan.missing.size ? "During a current full scan, can the scanner reach the transmission controller and its peers?" : scan.missing.size > 1 ? "Does the vehicle diagram place the missing modules on the same bus or on different buses?" : `During that same scan, did the other modules on the ${nodes} bus respond?`,
  };
}

export function networkIsolationInquiry(inquiry: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  // Limit the entry point to inquiries about transmission controller communication.
  if (!/\b(?:tcm|tecu|transmission (?:controller|control module)|gearbox computer|U0101)\b/i.test(inquiry)) return;
  const scan: Scan = { missing: new Set(), peersOnline: false, allOnline: false, historical: false };
  let separateScan = false;
  for (const [index, turn] of [inquiry, ...updates].entries()) {
    const fields = turn.trim().toLowerCase().replace(/[.!]$/, "").split(/[.!]\s+|;\s*|,?\s+but\s+/i);
    if (index && fields.length === 1 && /^(?:yesterday|on (?:my |the )?(?:other car|previous scan)),? /i.test(fields[0])
      && peerStatus.test(fields[0].replace(/^(?:yesterday|on (?:my |the )?(?:other car|previous scan)),? /i, ""))) {
      separateScan = true;
      continue;
    }
    if (index && !sameScan.test(fields[0]) && !(fields.length === 1 && location.test(fields[0]))) return;
    if (fields.at(-1)?.endsWith("?") && !question.test(fields.pop()!)) return;
    if (!fields.length || !fields.every(field => observe(field, scan))) return;
  }
  const result = interpret(scan);
  if (!result) return;
  if (separateScan && result.question) result.detail += " The other scan cannot establish which modules responded during this fault.";
  return { ...result, urgency: "UNDETERMINED", topic: "DIAGNOSTIC_CODE",
    sources: [{ label: "GM intermittent high-speed LAN communication diagnosis", href: transmissionServiceEvidence.controllerNetwork.source.url },
      { label: mechanic100Sources.subaruNetworkCodes.title, href: mechanic100Sources.subaruNetworkCodes.href }] };
}
