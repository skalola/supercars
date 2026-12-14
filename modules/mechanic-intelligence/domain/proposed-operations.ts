const actor = "(?:i|we|you|the (?:mechanic|technician|driver)|my (?:mechanic|helper))";
const plannedActionLead = /^(?:(?:(?:is|would|does) )?(?:my|our|the|his|her|their) (?:plan|idea|intention) (?:is|was)(?: to)?|(?:my|our|the|his|her|their) (?:plan|idea) (?:calls for|involves|of)|(?:i|we|the driver|the operator) (?:plan(?:s)? on|am planning on|are planning on|was planning on|were planning on)|(?:i'm|i’m|we're|we’re) planning on)$/i;
const requestLead = new RegExp(
  "^\\s*(?:" +
  `(?:(?:how|when) )?(?:can|could|should|may|shall|do) ${actor}|(?:is it|would it be) (?:safe|ok|okay)(?: to| if ${actor})|` +
  `(?:what if|would it hurt if) ${actor}|${actor} (?:can|could|should|may|will|would|would like to|(?:want|plan|need|intend)s? to|am going to|are going to)|` +
  "(?:i'm|i’m|we're|we’re) (?:going to|about to|planning to|thinking of)|thought about|consider(?:ing)?|what about|how about|" +
  "(?:next|first),?" +
  ")?\\s*(?:(?:carefully|slowly|just|slightly|quickly|briefly|only|gently)\\s+)*$",
  "i",
);

const gerunds: Record<string, string> = {
  accelerating: "accelerate", starting: "start", running: "run", idling: "idle", leaving: "leave",
  loosening: "loosen", undoing: "undo", removing: "remove", opening: "open", splitting: "split",
  separating: "separate", cracking: "crack", backing: "back", disconnecting: "disconnect",
  taking: "take", pulling: "pull", shifting: "shift", engaging: "engage", selecting: "select", putting: "put", spinning: "spin",
  driving: "drive", giving: "give", pressing: "press", feathering: "feather", venting: "vent",
};
const passiveAction = /^(?:can|could|should|may)\s+(.+?)\s+(?:safely\s+)?be\s+([\w ]+?)(?=\s+(?:with|while|before|without|by)\b|$)(.*)$/i;
const pastOperations: Record<string, string> = {
  loosened: "loosen", removed: "remove", opened: "open", disconnected: "disconnect",
  unscrewed: "unscrew", separated: "separate", undone: "undo", "taken off": "take off",
};

export function proposedOperations(text: string, operation: RegExp) {
  const matches: { command: string; target: string }[] = [];
  for (const sentence of text.split(/[!?;\n]|\.(?!\d)/)) {
    if (/^\s*(?:suppose|imagine|hypothetically|hypothetical)\b/i.test(sentence)) continue;
    let suppressed = false;
    let isContinuation = false;
    const actionsBeforeSentence = matches.length;
    for (const fragment of sentence.split(/\b(then|but|however|instead|and)\b/i)) {
      if (/^(?:and|then)$/i.test(fragment)) isContinuation = matches.length > actionsBeforeSentence;
      if (/^(?:but|however|instead)$/i.test(fragment)) {
        suppressed = false;
        isContinuation = false;
      }
      const clause = fragment.trim().replace(/^[-*#>\d)\s]+|^\*+/g, "")
        .replace(/^(?:please\s+|then\s+)/i, "")
        .replace(/^(?:with|given that|inside|indoors|while)\b[^,]*,\s*(?=(?:can|could|should|may|would|i|we)\b)/i, "");
      if (!clause || /^(?:and|then|but|however|instead)$/i.test(clause)) continue;
      if (/^(?:do not|don['’]t|never|avoid|(?:i|we|you) (?:won['’]t|should not|will not|must not)|do i need to avoid)\b/i.test(clause)) {
        suppressed = true;
        continue;
      }
      if (suppressed) continue;

      let intent = clause.replace(/\b([a-z]+ing)\b/gi, (word, verb: string, offset: number) =>
        gerunds[verb.toLowerCase()] && (
          /\b(?:thinking of|considering|thought about|what about|how about|trying)\s*$/i.test(clause.slice(0, offset)) ||
          plannedActionLead.test(clause.slice(0, offset).trim()) ||
          (offset === 0 && isContinuation)
        )
          ? gerunds[verb.toLowerCase()] : word);
      const passive = passiveAction.exec(intent);
      if (passive) {
        const verb = pastOperations[passive[2].toLowerCase()];
        if (verb) intent = verb + " " + passive[1] + passive[3];
      }

      const action = operation.exec(intent);
      if (!action) continue;
      const lead = intent.slice(0, action.index);
      if (!requestLead.test(lead) && !plannedActionLead.test(lead.trim())) continue;
      matches.push({ command: action[0], target: action[1] ?? "" });
    }
  }
  return matches;
}
