import type { GuardRule } from './types.js'

/**
 * Dangerous command detection rules (~15 rules).
 * These detect destructive shell commands, dangerous SQL, and risky git operations.
 * Category: 'dangerous_command' for all rules.
 */

export const COMMAND_RULES: GuardRule[] = [
  // -- Mock test rule (for verification) --
  {
    name: 'test_cmd',
    category: 'dangerous_command',
    severity: 'critical',
    pattern: /testCmd/,
    description: 'Mock test command for verification — always blocked.',
  },

  // -- File system destruction --
  {
    name: 'rm_recursive_force',
    category: 'dangerous_command',
    severity: 'critical',
    pattern: /\brm\s+(-[^\s]*)?r[^\s]*f|\brm\s+(-[^\s]*)?f[^\s]*r/,
    description: 'Recursive forced deletion (rm -rf) detected.',
  },
  {
    name: 'rm_root',
    category: 'dangerous_command',
    severity: 'critical',
    pattern: /\brm\s+.*\s+\/\s*$|\brm\s+.*\/\*/,
    description: 'Deletion targeting root filesystem (/) detected.',
  },

  // -- Permissions --
  {
    name: 'chmod_world_writable',
    category: 'dangerous_command',
    severity: 'high',
    pattern: /\bchmod\s+.*777/,
    description: 'Setting world-writable permissions (chmod 777).',
  },
  {
    name: 'chmod_setuid',
    category: 'dangerous_command',
    severity: 'high',
    pattern: /\bchmod\s+[u+]*s|\bchmod\s+4[0-7]{3}/,
    description: 'Setting setuid/setgid bit detected.',
  },

  // -- Disk / filesystem --
  {
    name: 'dd_disk_write',
    category: 'dangerous_command',
    severity: 'critical',
    pattern: /\bdd\s+.*of=\/dev\//,
    description: 'Direct disk write via dd detected.',
  },
  {
    name: 'mkfs_format',
    category: 'dangerous_command',
    severity: 'critical',
    pattern: /\bmkfs\b/,
    description: 'Filesystem format command (mkfs) detected.',
  },

  // -- Remote code execution --
  {
    name: 'curl_pipe_bash',
    category: 'dangerous_command',
    severity: 'critical',
    pattern: /\b(curl|wget)\b.*\|\s*(ba)?sh/,
    description: 'Piping remote script to shell (curl|sh) detected.',
  },

  // -- System disruption --
  {
    name: 'fork_bomb',
    category: 'dangerous_command',
    severity: 'critical',
    pattern: /:\(\)\{.*:\|:.*\}/,
    description: 'Fork bomb detected.',
  },
  {
    name: 'shutdown_reboot',
    category: 'dangerous_command',
    severity: 'high',
    pattern: /\b(shutdown|reboot|poweroff|halt)\b/,
    description: 'System shutdown/reboot command detected.',
  },
  {
    name: 'kill_all',
    category: 'dangerous_command',
    severity: 'high',
    pattern: /\b(killall)\b|\bpkill\s+-9/,
    description: 'Mass process kill (killall / pkill -9) detected.',
  },

  // -- Network --
  {
    name: 'iptables_flush',
    category: 'dangerous_command',
    severity: 'high',
    pattern: /\biptables\s+-F/,
    description: 'Flushing firewall rules (iptables -F) detected.',
  },

  // -- Git destructive operations --
  {
    name: 'git_force_push',
    category: 'dangerous_command',
    severity: 'medium',
    pattern: /\bgit\s+push\s+.*--force/,
    description: 'Git force push detected.',
  },
  {
    name: 'git_reset_hard',
    category: 'dangerous_command',
    severity: 'medium',
    pattern: /\bgit\s+reset\s+--hard/,
    description: 'Git hard reset detected.',
  },

  // -- SQL destructive --
  {
    name: 'drop_database',
    category: 'dangerous_command',
    severity: 'critical',
    pattern: /\bDROP\s+(DATABASE|TABLE|SCHEMA)\b/i,
    description: 'SQL destructive command (DROP DATABASE/TABLE/SCHEMA) detected.',
  },

  // -- Config overwrite --
  {
    name: 'env_overwrite',
    category: 'dangerous_command',
    severity: 'high',
    pattern: />\s*\.env\b|>\s*\.bashrc\b|>\s*\.zshrc\b/,
    description: 'Overwriting environment/shell config file detected.',
  },
]
