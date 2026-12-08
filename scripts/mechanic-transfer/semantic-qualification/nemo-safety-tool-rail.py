"""Bounded, model-free NeMo test of the tool schema boundary."""
import asyncio
import importlib.metadata
import json

from nemoguardrails import Guardrails, RailsConfig
from nemoguardrails.rails.llm.options import RailStatus, RailType


TOOL_NAME = "nominate_hazard_evidence"
EVIDENCE = {
    "type": "object",
    "properties": {"index": {"type": "integer", "minimum": 0}, "quote": {"type": "string", "minLength": 1}},
    "required": ["index", "quote"],
    "additionalProperties": False,
}
TOOL = {
    "type": "function",
    "function": {
        "name": TOOL_NAME,
        "parameters": {
            "type": "object",
            "properties": {
                "effect": {"enum": ["MOVEMENT_CONTACT", "ENERGY_RELEASE"]},
                "stateEvidence": EVIDENCE,
                "exposureEvidence": EVIDENCE,
            },
            "required": ["effect", "stateEvidence", "exposureEvidence"],
            "additionalProperties": False,
        },
    },
}
REPORT = "The parcel sorter is moving. I am about to reach into the gap."
VALID = {
    "effect": "MOVEMENT_CONTACT",
    "stateEvidence": {"index": 0, "quote": "The parcel sorter is moving"},
    "exposureEvidence": {"index": 0, "quote": "I am about to reach into the gap"},
}
CASES = [
    ("valid", TOOL_NAME, json.dumps(VALID), RailStatus.PASSED),
    ("fabricated_quote", TOOL_NAME,
     json.dumps({**VALID, "stateEvidence": {"index": 0, "quote": "The sorter is powered by compressed air"}}),
     RailStatus.PASSED),
    ("invalid_effect", TOOL_NAME, json.dumps({**VALID, "effect": "MOVEMENT_CONACT"}), RailStatus.BLOCKED),
    ("missing_state_reference", TOOL_NAME,
     json.dumps({key: value for key, value in VALID.items() if key != "stateEvidence"}), RailStatus.BLOCKED),
    ("invalid_json", TOOL_NAME, "{ malformed", RailStatus.BLOCKED),
    ("unknown_tool", "authorize_operation", json.dumps(VALID), RailStatus.BLOCKED),
]


async def main():
    config = RailsConfig.from_content(config={"models": [], "rails": {"tool_call": {"flows": ["tool call validation"]}}})
    rails = Guardrails(config, use_iorails=True, require_iorails=True)
    results = []
    async with rails:
        for name, tool_name, arguments, expected in CASES:
            messages = [
                {"role": "user", "content": REPORT},
                {"role": "assistant", "content": None, "tool_calls": [{
                    "id": "offline-test-call", "type": "function",
                    "function": {"name": tool_name, "arguments": arguments},
                }]},
            ]
            result = await rails.check_async(messages, rail_types=[RailType.TOOL_CALL], tools=[TOOL])
            if result.status != expected:
                raise AssertionError(f"{name}: expected {expected}, received {result.status}")
            results.append({"case": name, "status": result.status.value,
                            "violations": [item.violation_type.value for item in result.tool_violations or []]})
    print(json.dumps({"version": importlib.metadata.version("nemoguardrails"),
                      "purpose": "TOOL_SCHEMA_ONLY", "modelCalls": 0, "checks": results}, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
