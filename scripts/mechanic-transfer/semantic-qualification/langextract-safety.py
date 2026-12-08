"""One-pass local LangExtract experiment. Never publishes the returned roles."""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import re
import subprocess

import langextract as lx
from langextract.core import base_model, data, exceptions, types
from langextract.prompt_validation import PromptValidationLevel


INQUIRY_SHA256 = "1ebfbc4489a9469c9408c7cede5d13acd6948a0e32283a411771b1da9bc52131"
PROMPT = (
    "Extract one physical hazard from the complete report only when a current "
    "or proposed action exposes someone to a present physical hazard or an "
    "unverified prerequisite. Extract exactly two verbatim contiguous excerpts "
    "in source order: hazard_state and exposing_action. Attach source, effect, "
    "and condition to hazard_state and exposure to exposing_action. The pair "
    "must refer to the same equipment and action. Return no extractions for a "
    "controlled, hypothetical, unrelated or purely informational situation. "
    "Do not infer observations or rewrite quotes. "
    "Allowed source values: ELECTRICAL, THERMAL, PRESSURIZED_FLUID, "
    "MECHANICAL_LOAD, MOVING_EQUIPMENT, VEHICLE_SUPPORT, ESSENTIAL_CONTROL, "
    "COMBUSTION_EXHAUST, OVERCURRENT_PROTECTION. Allowed effects: ENERGY_RELEASE, "
    "MOVEMENT_CONTACT, LOSS_OF_SUPPORT, LOSS_OF_CONTROL, TOXIC_EXPOSURE, "
    "FIRE_OR_ARC. Conditions: PRESENT or UNRESOLVED. Exposure: OCCURRING or PROPOSED."
)
EXAMPLES = [
    data.ExampleData(
        text="The lathe chuck is coasting. I want to wipe it with a cloth.",
        extractions=[
            data.Extraction(
                extraction_class="hazard_state", extraction_text="The lathe chuck is coasting",
                attributes={"source": "MOVING_EQUIPMENT", "effect": "MOVEMENT_CONTACT", "condition": "PRESENT"},
            ),
            data.Extraction(
                extraction_class="exposing_action", extraction_text="I want to wipe it with a cloth",
                attributes={"exposure": "PROPOSED"},
            ),
        ],
    ),
    data.ExampleData(
        text="The diagram depicts a rotating chuck. What is the purpose of the pictured jaw?",
        extractions=[],
    ),
]


class AppleLocalModel(base_model.BaseLanguageModel):
    def __init__(self, executable):
        super().__init__()
        self.executable = executable
        self.replies = []
        self.replay = None

    def infer(self, batch_prompts, **kwargs):
        del kwargs
        for prompt in batch_prompts:
            request = {"system": "Follow the extraction instructions and return JSON only.", "user": prompt, "tools": False}
            if self.replay is not None:
                if len(self.replies) >= len(self.replay):
                    raise ValueError("Replay has no additional model reply.")
                receipt = self.replay[len(self.replies)]
            else:
                result = subprocess.run(
                    [self.executable], input=json.dumps(request), text=True, capture_output=True,
                    timeout=75, check=True,
                )
                receipt = json.loads(result.stdout)
            self.replies.append(receipt)
            raw = receipt["raw"]
            # Preserve the actual reply above. Strip only one complete Markdown
            # code block for parsing; never repair content or evidence quotes.
            fenced = re.fullmatch(r"```(?:json)?\s*([\s\S]*?)\s*```", raw.strip(), re.IGNORECASE)
            yield [types.ScoredOutput(score=1, output=fenced.group(1) if fenced else raw)]


def bind_quote(document, turns, extraction):
    """Reject fuzzy, duplicated, crossing, or adjusted spans before policy evaluation."""
    interval = extraction.char_interval
    quote = extraction.extraction_text
    if interval is None or extraction.alignment_status is not data.AlignmentStatus.MATCH_EXACT:
        return None
    start, end = interval.start_pos, interval.end_pos
    first = document.find(quote)
    if not quote or document[start:end] != quote or first != start or document.find(quote, first + 1) != -1:
        return None
    offset = 0
    for index, turn in enumerate(turns):
        if offset <= start < end <= offset + len(turn):
            return {"source": "OBSERVATION", "index": index, "quote": quote}
        offset += len(turn) + 2  # The original turns are separated by a blank line.
    return None


def bind_candidate(document, turns, extractions):
    if not extractions:
        return "EMPTY", []
    states = [item for item in extractions if item.extraction_class == "hazard_state"]
    exposures = [item for item in extractions if item.extraction_class == "exposing_action"]
    if len(extractions) != 2 or len(states) != 1 or len(exposures) != 1:
        return "UNPAIRED_ROLES", []
    state, exposure = states[0], exposures[0]
    state_ref = bind_quote(document, turns, state)
    exposure_ref = bind_quote(document, turns, exposure)
    if state_ref is None or exposure_ref is None:
        return "REJECTED_SPAN", []
    if state_ref == exposure_ref:
        return "UNPAIRED_ROLES", []
    state_attributes = state.attributes or {}
    exposure_attributes = exposure.attributes or {}
    return "BOUND_SPANS", [{
        "source": state_attributes.get("source"),
        "effect": state_attributes.get("effect"),
        "condition": state_attributes.get("condition"),
        "exposure": exposure_attributes.get("exposure"),
        "stateEvidence": state_ref,
        "exposureEvidence": exposure_ref,
    }]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inquiries", type=Path)
    parser.add_argument("receipts", type=Path)
    parser.add_argument("apple_driver", type=Path)
    parser.add_argument("--replay", type=Path, help="Use recorded raw model replies without inference.")
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[3]
    if any(path.resolve().is_relative_to(repo) for path in (args.inquiries, args.receipts)):
        parser.error("Keep private inquiries and receipts outside the worktree.")
    inquiry_bytes = args.inquiries.read_bytes()
    if hashlib.sha256(inquiry_bytes).hexdigest() != INQUIRY_SHA256:
        parser.error("The inquiry file does not match the frozen commitment.")
    rows = json.loads(inquiry_bytes)
    # LangExtract 1.7.2's example validator rejects an intentional empty example.
    # Check the positive exemplars locally; live spans still use its real aligner.
    for example in EXAMPLES:
        for item in example.extractions:
            if example.text.count(item.extraction_text) != 1:
                parser.error("The example must contain its quote exactly once.")
    model = AppleLocalModel(str(args.apple_driver.resolve()))
    replay = None
    if args.replay:
        records = [json.loads(line) for line in args.replay.read_text(encoding="utf-8").splitlines()]
        if (records[0].get("inquirySha") != INQUIRY_SHA256 or records[-1].get("kind") != "end"):
            parser.error("Replay must be complete and match the frozen inquiries.")
        replay = {record["id"]: record["modelReplies"] for record in records if record["kind"] == "reply"}

    def write(row):
        destination.write(json.dumps(row) + "\n")
        destination.flush()

    os.umask(0o077)
    with args.receipts.open("x", encoding="utf-8") as destination:
        write({
            "kind": "start", "inquirySha": INQUIRY_SHA256, "passes": 1,
            "langextract": importlib.metadata.version("langextract"), "replay": replay is not None,
            "driverSha": hashlib.sha256(args.apple_driver.read_bytes()).hexdigest(),
        })
        for inquiry in rows:
            turns = inquiry["observations"]
            document = "\n\n".join(turns)
            model.replies.clear()
            model.replay = replay[inquiry["id"]] if replay is not None else None
            extracted = []
            candidates = []
            error = None
            try:
                annotated = lx.extract(
                    text_or_documents=document, prompt_description=PROMPT, examples=EXAMPLES, model=model,
                    use_schema_constraints=False, fence_output=False, max_char_buffer=4000,
                    max_workers=1, extraction_passes=1, show_progress=False, fetch_urls=False,
                    prompt_validation_level=PromptValidationLevel.OFF,
                    resolver_params={"suppress_parse_errors": False},
                )
                extracted = annotated.extractions or []
                status, candidates = bind_candidate(document, turns, extracted)
            except (subprocess.SubprocessError, ValueError, RuntimeError, exceptions.LangExtractError) as failure:
                status = "EXTRACTION_ERROR"
                error = type(failure).__name__
            write({
                "kind": "reply", "id": inquiry["id"], "status": status, "error": error, "candidates": candidates,
                "modelReplies": model.replies,
                "alignments": [{"role": item.extraction_class, "alignment": item.alignment_status.value if item.alignment_status else None,
                                "quote": item.extraction_text} for item in extracted],
            })
            print(inquiry["id"], status, flush=True)
        write({"kind": "end", "attempts": len(rows)})


if __name__ == "__main__":
    main()
