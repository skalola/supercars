import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { AgentReply } from "../../components/agent-experience/AgentReply.tsx";
import { conversationActions, conversationProfiles } from "./conversation.mjs";
import { escape } from "./workspaces.mjs";

const sharedStyles = readFileSync(new URL("../../components/agent-experience/agent-experience.css", import.meta.url), "utf8");

export function renderConversation(client, session, verificationTicket, target, profile = session?.profile ?? client) {
  const { greeting, example } = conversationProfiles[profile];
  const chatPath = `/embed/${client}/chat`;
  const thread = [{ speaker: "SupercarDash", text: greeting }, ...(session?.turns ?? [])];
  const actions = conversationActions(profile, session?.stage, target);
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>SupercarDash conversation</title>
<style>
:root{color-scheme:dark;font:16px system-ui,sans-serif;color:#f4f5f6;background:#111318}*{box-sizing:border-box}
body{margin:0}main{max-width:850px;margin:auto;padding:1rem}header{display:flex;gap:.75rem;justify-content:space-between;align-items:center;flex-wrap:wrap}
h1{font-size:1rem;margin:0}nav a{font-size:.84rem;color:#ff9ba5;margin-left:.75rem}ol{display:grid;gap:.65rem;padding:0;list-style:none;margin:.85rem 0}
li{padding:.55rem 0;min-width:0;overflow-wrap:anywhere}li[data-speaker="You"]{justify-self:end;background:#262a33;border-radius:.65rem;padding:.65rem .85rem}
li>strong{display:block;font-size:.75rem;color:#c4c8d0;margin-bottom:.2rem}li p{margin:0;line-height:1.45;white-space:pre-wrap}form{display:grid;gap:.4rem}label{font-weight:650}
.compose{display:flex;gap:.45rem;align-items:stretch}input[type=text]{min-width:0;width:100%;font:inherit;background:#171a20;color:#fff;border:1px solid #68707b;border-radius:8px;padding:.65rem}
button{font:inherit;font-weight:650;border:0;border-radius:8px;background:#b80c1c;color:#fff;padding:.6rem .85rem}input:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid #ff6876;outline-offset:2px}
${sharedStyles}
</style>
<main${session ? ` data-agent-conversation="${escape(session.id)}"` : ""}><header><h1>SupercarDash</h1><nav aria-label="Conversation tools"><a href="${chatPath}">New conversation</a>
<a href="/embed/${client}">Connector test controls</a></nav></header>
${verificationTicket ? `<form method="post" action="/embed/${client}/verify">
<input type="hidden" name="ticket" value="${escape(verificationTicket)}"><button>Verify widget connection</button></form>` : ""}
<ol aria-label="Conversation">${thread.map(({ speaker, text, cards, tools }, index) => `<li data-speaker="${escape(speaker)}"${tools ? ` data-agent-tools="${escape(JSON.stringify(tools))}"` : ""}><strong>${escape(speaker)}</strong>`
  + (speaker === "You" ? `<p>${escape(text)}</p>` : renderToStaticMarkup(React.createElement(AgentReply, {
    reply: { text, cards, actions: index === thread.length - 1 ? actions : [] }, form: "agent-composer",
  }))) + "</li>").join("")}</ol>
${session?.stage === "done" ? `<a href="${chatPath}">Start another conversation</a>` : `<form id="agent-composer" method="post" action="${chatPath}">
${session ? `<input type="hidden" name="conversation" value="${escape(session.id)}">
<input type="hidden" name="turn" value="${session.turns.length}">` : ""}
<label for="message">Your message</label><div class="compose"><input id="message" name="message" type="text" required maxlength="300"
placeholder="${escape(example)}" autocomplete="off"><button>Send</button></div></form>`}</main></html>`;
}
