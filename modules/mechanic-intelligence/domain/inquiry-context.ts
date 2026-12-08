import { readExamRequest } from "./exam-choice";

// The reference describes a method or criterion. It supplies no vehicle
// observations and carries no publisher authority.
export function readInquiryMessage(message: string) {
  const exam = readExamRequest(message);
  const body = exam?.stem ?? message;
  const references: string[] = [];
  let stem = body;
  while (/^Reference:/i.test(stem)) {
    const end = stem.indexOf("\n");
    const line = end < 0 ? stem : stem.slice(0, end);
    references.push(line.slice("Reference:".length).trim());
    stem = end < 0 ? "" : stem.slice(end + 1).trimStart();
  }
  return { stem, choices: exam?.choices, references };
}
