import { numeral } from "./measurement-quantity";
import { expressesServiceDecision, type ServiceDecision } from "./service-decision";

// Choices are presentation inputs. The diagnostic solver receives only the stem.
export const choiceLabels = ["A", "B", "C", "D"] as const;
export type ExamChoice = (typeof choiceLabels)[number];

export function readExamRequest(message: string) {
  if (!message.includes("\n")) return;
  const lines = message.trim().split(/\r?\n/).map(line => line.trim());
  const instruction = lines.pop();
  if (!/^(?:give your choice on its own line as A, B, C or D|(?:answer|respond) with A, B, C or D|(?:choose|select) one (?:answer|option))[.!]?$/i.test(instruction ?? "") || lines.length < 5) return;
  const alternatives = lines.splice(-4);
  if (!alternatives.every((line, i) => line[0] === choiceLabels[i] && /^[A-D][.)] /.test(line))) return;
  const choices = alternatives.map(line => line.slice(3).trim());
  const stem = lines.join("\n").trim();
  if (stem && choices.every(Boolean)) return { stem, choices };
}

function normalize(text: string) {
  const value = text.trim().replace(/[.!]$/, "");
  return /\d/.test(value) ? value : value.toLowerCase();
}

const scalar = new RegExp(String.raw`^(${numeral})(?: (mm|in|rpm|events/min|percentage points|V|A|N|Ω|L/min|degrees C|degrees))?$`);
// Compare normalized ratio notation independently of dimensional scalars.
const ratioToOne = new RegExp(String.raw`^(${numeral})\s*:\s*1(?:\.0+)?$`);
const delta = new RegExp(String.raw`^(${numeral}) (mm|in) (above|below) (?:the )?(maximum|minimum)$`);
const rangePosition = /^(above|below|within) (?:the )?(?:(?:permitted|specified|supplied) )?range$/i;
const magnitude = (value: string) => Number(value.replaceAll(",", ""));

function equivalentOption(choice: string, conclusion: string, stem: string) {
  if (normalize(choice) === normalize(conclusion)) return true;
  const result = scalar.exec(conclusion), option = scalar.exec(choice);
  if (result && option) {
    const inheritedUnit = !option[2] && result[2] && stem.trimEnd().endsWith(" in " + result[2] + "?");
    return (result[2] === option[2] || Boolean(inheritedUnit)) && magnitude(result[1]) === magnitude(option[1]);
  }
  const ratio = ratioToOne.exec(conclusion), proposedRatio = ratioToOne.exec(choice);
  if (ratio && proposedRatio) return magnitude(ratio[1]) === magnitude(proposedRatio[1]);
  const distance = delta.exec(conclusion), proposedDistance = delta.exec(choice);
  if (distance && proposedDistance) return distance[2] === proposedDistance[2] && distance[3] === proposedDistance[3]
    && distance[4] === proposedDistance[4] && magnitude(distance[1]) === magnitude(proposedDistance[1]);
  const position = rangePosition.exec(conclusion);
  return Boolean(position && rangePosition.exec(choice)?.[1].toLowerCase() === position[1].toLowerCase());
}

// Only compare complete conclusions supplied by the solver. Explanatory text
// can include operands, service limits and intermediate results.
export function chooseExamAnswer(stem: string, choices: readonly string[], title: string, equivalents: readonly string[] = [], decision?: ServiceDecision): ExamChoice | undefined {
  const conclusions = [title, ...equivalents];
  const matches = choiceLabels.filter((_, i) => conclusions.some(answer => equivalentOption(choices[i], answer, stem))
    || (decision && expressesServiceDecision(choices[i], decision)));
  return matches.length === 1 ? matches[0] : undefined;
}
