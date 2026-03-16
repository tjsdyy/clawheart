export { computeHash, createBaseline, checkIntegrity } from './integrity.js'
export {
  calculateScore,
  scanScoreFromFindings,
  integrityScoreFromCounts,
  guardScoreFromCounts,
  budgetScoreFromSpend,
} from './score.js'
export { reportScore } from './reporter.js'
export type {
  IntegrityStatus,
  IntegrityEntry,
  BaselineResult,
  ScoreInput,
  SeverityDeductions,
} from './types.js'
