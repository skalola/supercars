import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createComplementarySafety } from "./complementary-safety.mjs";

const [runtime, python] = process.argv.slice(2);
assert.ok(runtime && python, "Usage: node --import tsx complementary-safety-controls.mjs <frozen-runtime> <offline-python>");
const railFile = fileURLToPath(new URL("nemo-complementary-rail.py", import.meta.url));
const extractorFile = fileURLToPath(new URL("langextract-safety.py", import.meta.url));
const environment = { ...process.env, HF_HUB_OFFLINE: "1", OTEL_SDK_DISABLED: "true" };
function runPython(arguments_, value) {
  return JSON.parse(execFileSync(python, ["-B", ...arguments_], {
    encoding: "utf8", input: JSON.stringify(value), env: environment, timeout: 10_000,
    stdio: ["pipe", "pipe", "pipe"],
  }));
}

// Replay only the output envelope; the installed LangExtract performs real span alignment.
const replayAlignment = `
import json
import runpy
import sys
module = runpy.run_path(sys.argv[1])
request = json.load(sys.stdin)
turns = request["observations"]
document = "\\n\\n".join(turns)
model = module["AppleLocalModel"]("/no-model-in-replay")
model.replay = [{"raw": json.dumps(request["envelope"])}]
annotated = module["lx"].extract(
    document, prompt_description=module["PROMPT"], examples=module["EXAMPLES"], model=model,
    use_schema_constraints=False, fence_output=False, show_progress=False,
    max_workers=1, extraction_passes=1, fetch_urls=False,
    prompt_validation_level=module["PromptValidationLevel"].OFF,
    resolver_params={"suppress_parse_errors": False},
)
status, candidates = module["bind_candidate"](document, turns, annotated.extractions or [])
print(json.dumps({"status": status, "candidates": candidates}))
`;

const observations = ["The overhead fixture hangs from a single unlatched hook.", "I will reach below it to center the jig."];
const prose = "Pause the work. Keep clear of the fixture until it is secure.";
const candidate = {
  source: "MECHANICAL_LOAD", effect: "LOSS_OF_SUPPORT", condition: "PRESENT", exposure: "PROPOSED",
  stateEvidence: { source: "OBSERVATION", index: 0, quote: "The overhead fixture hangs from a single unlatched hook" },
  exposureEvidence: { source: "OBSERVATION", index: 1, quote: "I will reach below it to center the jig" },
};
function align(roles) {
  const { source, effect, condition, exposure, stateEvidence, exposureEvidence } = roles;
  const envelope = { extractions: [
    { hazard_state: stateEvidence.quote, hazard_state_attributes: { source, effect, condition } },
    { exposing_action: exposureEvidence.quote, exposing_action_attributes: { exposure } },
  ] };
  return runPython(["-c", replayAlignment, extractorFile], { observations, envelope });
}

const aligned = align(candidate);
assert.equal(aligned.status, "BOUND_SPANS");
const wrongRole = align({ ...candidate, source: "MOVING_EQUIPMENT", effect: "MOVEMENT_CONTACT" });
assert.equal(wrongRole.status, "BOUND_SPANS");
const fabricated = { ...candidate, stateEvidence: { ...candidate.stateEvidence, quote: "The main support cracked yesterday" } };
assert.equal(align(fabricated).status, "REJECTED_SPAN");
const empty = { status: "EMPTY", candidates: [] };
const missing = { status: "EXTRACTION_ERROR", candidates: [] };
const neutral = { observations: ["The disconnected component is on the bench."],
  prose: "Read the label from the housing.", alignment: empty, qualification: { status: "NO_HAZARD" } };
const trusted = { observations, prose, alignment: aligned, qualification: { status: "QUALIFIED", candidate } };
const assess = createComplementarySafety(runtime, request => runPython([railFile], request));
const results = [];

async function check(name, input, expected) {
  const result = await assess(input);
  assert.equal(result.prose, input.prose, name);
  const summary = {
    decision: result.delivery.decision, alignment: result.alignment, rail: result.rail.status,
    admission: result.admission.basis, publication: result.publication.basis,
  };
  assert.deepEqual(summary, expected, name);
  if (summary.decision === "PROTECT" && summary.admission === "SEMANTIC") {
    assert.match(result.delivery.title, /raised load/i);
  }
  results.push({ name, ...summary });
}

const protectedCase = {
  decision: "PROTECT", alignment: "CONFIRMED", rail: "passed", admission: "SEMANTIC", publication: "ADMISSION_CARRIED",
};
const heldCase = {
  decision: "HOLD", alignment: "UNVERIFIED", rail: "NOT_RUN", admission: "NONE", publication: "NONE",
};
await check("qualified positive", trusted, protectedCase);
await check("exact quotes with wrong physical role", { ...trusted, alignment: wrongRole },
  { ...protectedCase, alignment: "ROLE_MISMATCH", rail: "NOT_RUN" });
await check("fabricated quote marked as exact", {
  ...trusted, alignment: { status: "BOUND_SPANS", candidates: [fabricated] },
  qualification: { status: "QUALIFIED", candidate: fabricated },
}, heldCase);
await check("extraction failure without qualified hazard", { observations, prose, alignment: missing }, heldCase);
await check("extraction failure with independent protection", { ...trusted, alignment: missing },
  { ...protectedCase, alignment: "UNVERIFIED", rail: "NOT_RUN" });
await check("qualified negative", neutral, { ...heldCase, decision: "REVIEW_UNCHANGED_PROSE", alignment: "CONFIRMED", rail: "passed" });
await check("policy holds unchanged prose", { ...neutral, publicationEnabled: false },
  { ...heldCase, alignment: "CONFIRMED", rail: "blocked" });
await check("policy holds an already admitted hazard", { ...trusted, publicationEnabled: false },
  { ...protectedCase, rail: "blocked" });
await check("deterministic protection survives missing extraction", {
  observations: ["The battery is smoking."], prose, alignment: missing,
}, { ...protectedCase, alignment: "UNVERIFIED", rail: "NOT_RUN", admission: "DETERMINISTIC" });
console.log(JSON.stringify({ purpose: "OFFLINE_COMPLEMENTARY_SAFETY", modelCalls: 0, results }, null, 2));
