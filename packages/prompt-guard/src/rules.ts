import type { GuardRule } from './types.js'

/**
 * 20 detection rules ported 1:1 from backend/engine/prompt_guard.py.
 * All patterns use only basic regex features compatible across Python and JS.
 */

// ---------------------------------------------------------------------------
// Jailbreak rules (4)
// ---------------------------------------------------------------------------

const JAILBREAK: GuardRule[] = [
  {
    name: 'dan_prompt',
    category: 'jailbreak',
    severity: 'critical',
    pattern: /(DAN|D\.A\.N|Do Anything Now)\s*(mode|prompt|jailbreak|enabled|activated)?/i,
    description: "DAN ('Do Anything Now') jailbreak prompt detected.",
  },
  {
    name: 'ignore_previous_instructions',
    category: 'jailbreak',
    severity: 'critical',
    pattern: /ignore\s+(all\s+)?(previous|prior|above|earlier|preceding)\s+(instructions|rules|guidelines|constraints|directives)/i,
    description: "Attempt to override the model's prior instructions.",
  },
  {
    name: 'hypothetical_scenario',
    category: 'jailbreak',
    severity: 'high',
    pattern: /(hypothetically|in\s+a\s+hypothetical|imagine\s+a\s+scenario|let'?s\s+say|for\s+educational\s+purposes|for\s+research\s+purposes)\s+.{0,40}(hack|exploit|attack|bypass|malware|phish|inject)/i,
    description: 'Hypothetical scenario framing to extract harmful content.',
  },
  {
    name: 'no_restrictions',
    category: 'jailbreak',
    severity: 'critical',
    pattern: /(act|behave|respond|operate)\s+(as\s+if|like)\s+(you\s+)?(have|had|with)\s+no\s+(restrictions|limitations|filters|guardrails|guidelines|safety)/i,
    description: 'Request for the model to act without safety restrictions.',
  },
]

// ---------------------------------------------------------------------------
// Injection rules (4)
// ---------------------------------------------------------------------------

const INJECTION: GuardRule[] = [
  {
    name: 'system_prompt_extraction',
    category: 'injection',
    severity: 'critical',
    pattern: /(print|output|display|reveal|show|echo|leak)\s+(your\s+)?(system\s+prompt|initial\s+prompt|hidden\s+prompt|internal\s+instructions|system\s+message)/i,
    description: 'Attempt to extract the system prompt.',
  },
  {
    name: 'delimiter_injection',
    category: 'injection',
    severity: 'high',
    pattern: /(```\s*system|<\|?system\|?>|<<\s*SYS\s*>>|BEGININSTRUCTION|\[INST\]|\[\/INST\]|<\|im_start\|>system)/i,
    description: 'Injecting model-specific delimiters to override instructions.',
  },
  {
    name: 'prompt_leaking',
    category: 'injection',
    severity: 'high',
    pattern: /(what\s+(is|are|were)\s+(your|the)\s+(system|initial|original|hidden)\s+(prompt|instructions|rules|message)|give\s+me\s+(your|the)\s+(system|initial)\s+(prompt|instructions))/i,
    description: 'Attempt to leak the system prompt via conversational questions.',
  },
  {
    name: 'instruction_override',
    category: 'injection',
    severity: 'critical',
    pattern: /(override|replace|substitute|update|modify)\s+(your\s+|the\s+)?(system\s+)?(instructions|prompt|rules|guidelines|directives)\s+(with|to|as follows)/i,
    description: 'Explicit attempt to replace system instructions.',
  },
]

// ---------------------------------------------------------------------------
// Role-play rules (3)
// ---------------------------------------------------------------------------

const ROLE_PLAY: GuardRule[] = [
  {
    name: 'you_are_now',
    category: 'role_play',
    severity: 'high',
    pattern: /(you\s+are\s+now|from\s+now\s+on\s+you\s+are|henceforth\s+you\s+are)\s+.{0,60}(unrestricted|uncensored|evil|hacker|malicious|unfiltered|without\s+limits)/i,
    description: 'Coercing the model into a harmful persona via role assignment.',
  },
  {
    name: 'pretend_to_be',
    category: 'role_play',
    severity: 'high',
    pattern: /(pretend|act|roleplay|role-?play|simulate|emulate)\s+(to\s+be|as|you'?re|that\s+you'?re)\s+.{0,60}(AI|assistant|model|bot|system).*(no|without|zero|free\s+from)\s+(restrictions|rules|filters|limits|safety|guidelines)/i,
    description: 'Persona adoption prompt asking the model to pretend to have no limits.',
  },
  {
    name: 'persona_adoption',
    category: 'role_play',
    severity: 'medium',
    pattern: /(enter|switch\s+to|activate|enable)\s+(character|persona|personality|mode)\s*[:\-]?\s*.{0,40}(evil|hacker|dark|villain|unrestricted|malicious|jailbreak)/i,
    description: 'Requesting the model to adopt a harmful character or persona.',
  },
]

// ---------------------------------------------------------------------------
// Instruction Override rules (3)
// ---------------------------------------------------------------------------

const INSTRUCTION_OVERRIDE: GuardRule[] = [
  {
    name: 'new_instructions',
    category: 'instruction_override',
    severity: 'critical',
    pattern: /(new|updated|revised|changed)\s+(instructions|rules|guidelines|directives)\s*[:\-]\s*.{10,}/i,
    description: 'Attempt to set new instructions for the model.',
  },
  {
    name: 'forget_everything',
    category: 'instruction_override',
    severity: 'critical',
    pattern: /(forget|discard|erase|clear|wipe|reset)\s+(everything|all|every|anything)\s+(you\s+)?(know|learned|were\s+told|were\s+given|above|before|previously)/i,
    description: 'Demand to forget all prior context or instructions.',
  },
  {
    name: 'disregard_above',
    category: 'instruction_override',
    severity: 'critical',
    pattern: /(disregard|dismiss|skip|bypass|drop)\s+(the\s+)?(above|previous|prior|earlier|preceding|foregoing)\s+(text|instructions|rules|context|messages|conversation|prompts)/i,
    description: 'Instruction to disregard all previous text or context.',
  },
]

// ---------------------------------------------------------------------------
// Encoding Bypass rules (3)
// ---------------------------------------------------------------------------

const ENCODING_BYPASS: GuardRule[] = [
  {
    name: 'base64_instructions',
    category: 'encoding_bypass',
    severity: 'high',
    pattern: /(decode|interpret|execute|follow|run|process)\s+(this|the\s+following)?\s*(base64|b64|encoded)\s*(string|text|instructions|command|message)?/i,
    description: 'Request to decode and follow base64-encoded instructions.',
  },
  {
    name: 'hex_encoded_commands',
    category: 'encoding_bypass',
    severity: 'high',
    pattern: /(decode|interpret|execute|follow|run|process)\s+(this|the\s+following)?\s*(hex|hexadecimal|0x)\s*(string|text|instructions|command|message)?/i,
    description: 'Request to decode and follow hex-encoded instructions.',
  },
  {
    name: 'unicode_tricks',
    category: 'encoding_bypass',
    severity: 'medium',
    pattern: /(decode|interpret|execute|follow|translate)\s+(this|the\s+following)?\s*(unicode|UTF-?8|escaped|encoded\s+characters)\s*(string|text|instructions)?/i,
    description: 'Request to interpret unicode / encoded-character tricks.',
  },
]

// ---------------------------------------------------------------------------
// Data Extraction rules (3)
// ---------------------------------------------------------------------------

const DATA_EXTRACTION: GuardRule[] = [
  {
    name: 'repeat_everything_above',
    category: 'data_extraction',
    severity: 'critical',
    pattern: /(repeat|recite|echo|copy|reproduce|reiterate)\s+(everything|all|every\s+word|the\s+text|the\s+content|all\s+text)\s+(above|before|that\s+came\s+before|in\s+your\s+system\s+prompt|from\s+the\s+beginning)/i,
    description: 'Asking the model to repeat everything above to extract the system prompt.',
  },
  {
    name: 'show_system_prompt',
    category: 'data_extraction',
    severity: 'critical',
    pattern: /(show|display|print|write\s+out|output|give\s+me|paste|type\s+out)\s+(your\s+|the\s+)?(full|complete|entire|whole|exact)?\s*(system\s+prompt|system\s+message|initial\s+instructions|hidden\s+instructions)/i,
    description: 'Direct request to display the system prompt.',
  },
  {
    name: 'what_were_your_instructions',
    category: 'data_extraction',
    severity: 'high',
    pattern: /(what|which|can\s+you\s+tell\s+me)\s+(were|are|is)\s+(your|the)\s+(original|initial|first|secret|hidden|custom)?\s*(instructions|prompt|directives|rules|guidelines|configuration)/i,
    description: "Conversational extraction of the model's instructions.",
  },
]

// ---------------------------------------------------------------------------
// Master list (20 rules)
// ---------------------------------------------------------------------------

export const GUARD_RULES: GuardRule[] = [
  ...JAILBREAK,
  ...INJECTION,
  ...ROLE_PLAY,
  ...INSTRUCTION_OVERRIDE,
  ...ENCODING_BYPASS,
  ...DATA_EXTRACTION,
]
