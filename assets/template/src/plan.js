// The talk's plan. main.js warns and scripts/check.mjs fails when the slides
// stop matching it. When you add, remove or retime a slide, change it here and
// nowhere else, and update the handout's totals to match.
export const PLAN = {
  mainSlides: 4,
  seconds: 300,
  minBuilds: 1,
  maxBuilds: 5,
};

// Patterns that must never appear in the built file: identifiers of people
// and records in the formats your data use (participant, patient, customer or
// account IDs), and remote URLs (the deck must work offline). sub-… is the
// BIDS subject format, as an example; replace it with, or add, every ID format
// of every dataset you present.
export const FORBIDDEN = [/sub-[A-Za-z0-9]+/, /https?:\/\/(?!www\.w3\.org)/];
