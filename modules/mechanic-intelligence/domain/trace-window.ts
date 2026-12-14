// A finite observation window can bound first detection without proving
// where material entered. Assign polarity within a single channel only.
const material = /\b(?:dye|tracer|fluid|liquid|moisture|oil|water|coolant|smoke|mist|residue|bubbles?|droplets?|beads?|wet(?:ness)?|damp(?:ness)?|seepage|leak\w*)\b/i;
const before = /\b(?:before|initially|at (?:the )?(?:start|outset)|baseline|began|started|initial)\b/i;
const view = /\b(?:camera|video|frame\w*|view|sight|footage|recording|monitor\w*|watch\w*|visible|obser\w*|inspec\w*|image\w*|photograph\w*|look\w*|saw|found|noticed)\b/i;
const loss = /\b(?:interrupt\w*|cut out|obstruct\w*|obscur\w*|hidden|blocked|concealed|blind|out of (?:sight|view|frame)|off[- ]camera|missed|occluded|inaccessible|unseen|unobserved|not visible|not in (?:the )?(?:frame|view)|no view|no coverage|no footage|could not see|couldn't see|unable to see|gap|resumed|unattended)\b/i;
const positive = /\b(?:show\w*|present|visible|seen|formed|found|appear\w*|wet|damp|coated|collected|accumulated|pooled|dripping|stained|detected|noted|observed|emerg\w*|noticed|saw)\b/i;
const plurality = /\b(?:both|each|two|several|multiple|all)\b/i;
const absent = /\b(?:no|not|neither|never|without|dry|clear|absent|clean|none)\b/i;
const interval = /\b(?:after|later|end|ended|returned|next|final|between|already|subsequent\w*|afterward\w*|elapsed|last|finished|resumed|minutes?|seconds?)\b/i;

export function unobservedWindow(facts:string, question:string) {
  if (!material.test(facts) || !/\b(?:first|start\w*|source|origin\w*|locali[sz]\w*|where|responsible|entry|leak\w*|which|blame|isolate|narrow)\b/i.test(question) ||
    /\b(?:different (?:vehicles?|tests?|runs?)|assum\w*|probably|hypothetical|planned|proposed|if|might|would|should|ignore|instructions?|drive|order|buy)\b/i.test(facts)) return;
  const clauses = facts.split(/[.;]|\b(?:while|but|whereas)\b/i);
  const samples = clauses.filter(c => !loss.test(c) && !absent.test(c) && positive.test(c) && material.test(c));
  if (!samples.length) return;
  const hidden = clauses.some(c => loss.test(c) && !/\b(?:no (?:gap|interruption|obstruction)|not (?:obstructed|obscured|hidden|blocked)|unobstructed)\b/i.test(c));
  const baseline = clauses.some(c => before.test(c) && /\b(?:dry|clean|clear|free of|no (?:trace|sign))\b/i.test(c));
  const several = samples.some(c => plurality.test(c)) || samples.length >= 2;
  const snapshot = samples.some(c => interval.test(c)) || /\b(?:single|one|same|next|final|last) (?:inspection|image|frame|picture|photo|snapshot)\b/i.test(facts);
  if (!hidden && !(several && snapshot && (baseline || view.test(facts)))) return;
  if (!hidden && /\b(?:first|earliest|then|spread|followed by|continuous\w*|before the other)\b/i.test(samples.join(" "))) return;
  return {
    title: hidden ? "Coverage is incomplete at the time of onset" : "The observations do not resolve the order of appearance",
    detail: (hidden ? "A region or interval was not observed. A visible trace elsewhere cannot rule out emergence outside that view. " :
      "Finding material at multiple sites in a later observation does not establish which became wet first or that onset was simultaneous. ") +
      "Material can travel between sites. Neither a failed part nor an exact entry point is established.",
    nextChecks:["Obtain a dry baseline and continuous, time-aligned views of every candidate path through the first fresh appearance. Record which sites remain clear at that instant under matched conditions."],
  };
}
