export { createHook } from './hook.js'
export { PromptGuard } from './prompt-guard.js'
export { DashboardReporter } from './reporter.js'
export { GUARD_RULES } from './rules.js'
export { COMMAND_RULES } from './command-rules.js'
export type {
  Severity,
  Action,
  Category,
  GuardRule,
  RuleMatch,
  CheckResult,
  HookOptions,
  PromptGuardHook,
  PromptCheckRequest,
  PromptCheckResponse,
} from './types.js'
