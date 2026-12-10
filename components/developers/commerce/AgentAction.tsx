import type { ComponentProps } from "react";

type ActionKind = "suggestion" | "product" | "cart" | "date" | "time" | "document" | "confirm";

export function AgentAction({ kind, ...props }: ComponentProps<"button"> & { kind: ActionKind }) {
  return <button type="button" className="agent-action" data-action={kind} {...props} />;
}
