/** Demo mode only: which made-up call to play. */
export const SCENARIOS = {
  ok: "Saaf jawab",
  vague: "Gol-mol jawab",
  problem: "Problem",
  emergency: "Chot lagi",
  noanswer: "Nahi uthaya",
  voicemail: "Voicemail",
} as const;
export type Scenario = keyof typeof SCENARIOS;
