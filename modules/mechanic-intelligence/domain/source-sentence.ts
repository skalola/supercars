// Candidate extraction may copy only a complete source sentence. Relationship
// validation and commercial publication remain separate downstream decisions.
const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

export function hasCompleteSourceSentence(passage: string, quotation: string) {
  return Array.from(sentences.segment(passage)).some(({ segment }) => segment.trim() === quotation);
}
