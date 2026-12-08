// A controller request and an independent observation answer different questions.
export function commandResponseInquiry(inquiry: string) {
  const [report, ...questions] = inquiry.toLowerCase().trim().split(/\.\s+(?=(?:does|is|has|can|what|did|how)\b)/);
  const question = questions.join(" ");
  if (!question) return;
  const interfaceMotion = /\b(?:shaft|arm|lever|output) (?:rotates|moves|turns|completes (?:its )?travel) but (?:the )?(?:driven )?(?:flap|door|linkage)(?: it drives)? (?:never moves|stays (?:still|fixed)|remains (?:stationary|fixed))\b/.test(report);
  if (interfaceMotion && /\b(?:motor|actuator)\b/.test(question)) {
    return { title: "The motion stops between the actuator and its driven part",
      detail: "Output movement with a stationary driven part does not prove motor failure. Inspect the attachment and linkage for lost motion or binding before selecting a replacement." };
  }
  if (!/\b(?:prove|establish|confirm|verify|enough|failed|defective|actually held)\b/.test(question)) return;
  if (!/\b(?:commands?|commanded|requests?|requested|energizes)\b/.test(report)) return;
  if (/\b(?:automatic transmission|transmission controller|shift solenoid|loaded shift|gearbox computer)\b/.test(report)
      && /\b(?:clutch|engagement|apply|applied)\b/.test(report + " " + question)
      && !/\b(?:measured|actual|feedback|slip|shaft speeds?|pressure reading)\b/.test(report)) {
    return { title: "The command alone does not establish clutch engagement",
      detail: "Electrical drive alone does not demonstrate mechanical torque transfer. Compare the requested apply event with independent feedback at the same operating point. Check measured clutch slip or input and output shaft speeds against the expected engaged ratio. Apply pressure can help distinguish hydraulic delivery from mechanical holding." };
  }
  if (/\b(?:blend|air(?:[- ]mix)?)[- ]door\b/.test(report)
      && /\b(?:door|mark)\b[^.]{0,45}\b(?:(?:stays|remains|stayed) (?:still|stationary|closed|open|unmoved)|did not move)\b/.test(report)
      && /\b(?:motor|actuator)\b/.test(question)) {
    return { title: "The door response does not isolate the motor",
      detail: "Compare actual door travel with the requested position. Verify actuator drive during the command and compare actuator output movement with door movement to distinguish a drive fault, disconnected linkage or binding door." };
  }
}
