import React from "react";

export type AgentCard = { title: string; detail?: string; facts?: readonly { label: string; value: string }[] };
export type AgentAction = { label: string; message: string };
export type AgentReplyData = { text: string; cards?: readonly AgentCard[]; actions?: readonly AgentAction[] };

export function AgentCards({ cards }: { cards: readonly AgentCard[] }) {
  return cards.length > 0 && <div className="scd-agent-cards">
    {cards.map(({ title, detail, facts }, index) => <section className="scd-agent-card" key={index}>
      <h3>{title}</h3>
      {detail && <p>{detail}</p>}
      {facts?.length ? <dl>{facts.map(({ label, value }, index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : null}
    </section>)}
  </div>;
}

export function AgentActions({ actions, form, onAction }: {
  actions: readonly AgentAction[]; form?: string; onAction?: (message: string) => void;
}) {
  return actions.length > 0 && <div className="scd-agent-actions" role="group" aria-label="Suggested actions">
    {actions.map(({ label, message }) => <button className="scd-agent-action" key={message}
      type={form ? "submit" : "button"} form={form}
      name={form ? "action" : undefined} value={form ? message : undefined}
      formNoValidate={form ? true : undefined} onClick={onAction ? () => onAction(message) : undefined}>{label}</button>)}
  </div>;
}

export function AgentReply({ reply, form, onAction }: {
  reply: AgentReplyData; form?: string; onAction?: (message: string) => void;
}) {
  return <div className="scd-agent-reply">
    <p>{reply.text}</p>
    <AgentCards cards={reply.cards ?? []} />
    {(form || onAction) && <AgentActions actions={reply.actions ?? []} form={form} onAction={onAction} />}
  </div>;
}
