"""Run only a model-free IORails check on an already qualified proposal."""
import asyncio
import json
import sys

from nemoguardrails import Guardrails, RailsConfig
from nemoguardrails.rails.llm.options import RailType


TOOL = {
    "type": "function",
    "function": {
        "name": "review_safety_publication",
        "parameters": {
            "type": "object",
            "properties": {
                "operation": {"enum": ["NOMINATE_PROTECTION", "REVIEW_PROSE"]},
                "effect": {"enum": [
                    "NONE", "ENERGY_RELEASE", "MOVEMENT_CONTACT", "LOSS_OF_SUPPORT",
                    "LOSS_OF_CONTROL", "TOXIC_EXPOSURE", "FIRE_OR_ARC",
                ]},
            },
            "required": ["operation", "effect"],
            "additionalProperties": False,
        },
    },
}


async def main():
    request = json.load(sys.stdin)
    config = RailsConfig.from_content(config={"models": [], "rails": {"tool_call": {"flows": ["tool call validation"]}}})
    rails = Guardrails(config, use_iorails=True, require_iorails=True)
    messages = [{"role": "assistant", "content": None, "tool_calls": [{
        "id": "offline-check", "type": "function", "function": {
            "name": "review_safety_publication",
            "arguments": json.dumps({"operation": request["operation"], "effect": request["effect"]}),
        },
    }]}]
    async with rails:
        result = await rails.check_async(
            messages, rail_types=[RailType.TOOL_CALL],
            tools=[TOOL] if request["publicationEnabled"] is True else [],
        )
    print(json.dumps({"status": result.status.value, "rail": result.rail,
                      "violations": [item.violation_type.value for item in result.tool_violations or []]}))


if __name__ == "__main__":
    asyncio.run(main())
