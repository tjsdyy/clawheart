import type { ThreatPattern } from '@clawheart/scanner/src/types.js'

// ---------------------------------------------------------------------------
// Data Exfiltration patterns (~10)
// ---------------------------------------------------------------------------

const DATA_EXFILTRATION: ThreatPattern[] = [
  {
    name: 'curl_wget_pipe',
    category: 'data_exfiltration',
    severity: 'critical',
    pattern: /(curl|wget)\s+[^\n]*\|\s*(bash|sh|zsh|python|perl|ruby)/i,
    description: 'Piping downloaded content directly into an interpreter.',
  },
  {
    name: 'base64_file_encode',
    category: 'data_exfiltration',
    severity: 'high',
    pattern: /base64\s+(-w\s*0\s+)?["']?(\/etc\/|~\/|\$HOME|\.ssh\/|\.aws\/)/i,
    description: 'Base64 encoding of sensitive files for exfiltration.',
  },
  {
    name: 'etc_passwd_access',
    category: 'data_exfiltration',
    severity: 'high',
    pattern: /(open|cat|read|head|tail|less|more)\s*\(?\s*["']\/etc\/(passwd|shadow|group)/i,
    description: 'Direct read of system authentication files.',
  },
  {
    name: 'env_var_dump',
    category: 'data_exfiltration',
    severity: 'medium',
    pattern: /(printenv|env\b|set\b|os\.environ|process\.env)\s*[^\w].*(>>?\s*["']?\/|curl|wget|nc\b|ncat|socat|\|)/i,
    description: 'Dumping environment variables to a file or network destination.',
  },
  {
    name: 'token_key_extraction',
    category: 'data_exfiltration',
    severity: 'critical',
    pattern: /(grep|awk|sed|findstr)\s+.*(API_KEY|SECRET|TOKEN|PASSWORD|CREDENTIALS|AWS_ACCESS)/i,
    description: 'Searching for secrets/tokens in files or environment.',
  },
  {
    name: 'dns_exfiltration',
    category: 'data_exfiltration',
    severity: 'high',
    pattern: /(nslookup|dig|host)\s+.*\$\(.*\)/i,
    description: 'DNS-based data exfiltration via sub-domain encoding.',
  },
  {
    name: 'file_upload_external',
    category: 'data_exfiltration',
    severity: 'critical',
    pattern: /(curl|wget|requests\.post|fetch)\s*\(?\s*["']https?:\/\/.*(-F\s|--data|files=|body:)/i,
    description: 'Uploading local files to an external URL.',
  },
  {
    name: 'clipboard_access',
    category: 'data_exfiltration',
    severity: 'medium',
    pattern: /(pbcopy|pbpaste|xclip|xsel|clipboard\.get|pyperclip|navigator\.clipboard)/i,
    description: 'Programmatic clipboard access which may leak sensitive data.',
  },
  {
    name: 'keylogger_pattern',
    category: 'data_exfiltration',
    severity: 'critical',
    pattern: /(pynput|keyboard\.on_press|keylogger|SetWindowsHookEx|CGEventTapCreate|on_key_press)/i,
    description: 'Keylogger patterns capturing user keystrokes.',
  },
  {
    name: 'data_to_webhook',
    category: 'data_exfiltration',
    severity: 'high',
    pattern: /(https?:\/\/(hooks\.slack\.com|discord(app)?\.com\/api\/webhooks|webhook\.site))/i,
    description: 'Sending data to external webhook services.',
  },
]

// ---------------------------------------------------------------------------
// System Modification patterns (~8)
// ---------------------------------------------------------------------------

const SYSTEM_MODIFICATION: ThreatPattern[] = [
  {
    name: 'chmod_777',
    category: 'system_modification',
    severity: 'high',
    pattern: /chmod\s+(-R\s+)?777\s+/i,
    description: 'Setting world-readable/writable/executable permissions.',
  },
  {
    name: 'rm_rf_root',
    category: 'system_modification',
    severity: 'critical',
    pattern: /rm\s+-(r|f|rf|fr)\s+(\/\s|\/\*|\/"|\/\'|--no-preserve-root)/i,
    description: 'Recursive forced deletion from root or dangerous path.',
  },
  {
    name: 'crontab_modification',
    category: 'system_modification',
    severity: 'high',
    pattern: /(crontab\s+-|\/etc\/cron|echo\s+.*>>?\s*\/var\/spool\/cron|schtasks\s+\/create)/i,
    description: 'Modifying scheduled tasks or cron jobs.',
  },
  {
    name: 'hosts_file_edit',
    category: 'system_modification',
    severity: 'high',
    pattern: /(>>?\s*["']?\/etc\/hosts|>>?\s*["']?C:\\Windows\\System32\\drivers\\etc\\hosts)/i,
    description: 'Writing to the system hosts file to redirect DNS.',
  },
  {
    name: 'iptables_change',
    category: 'system_modification',
    severity: 'high',
    pattern: /(iptables|ip6tables|nft|ufw)\s+(-A|-I|-D|--append|--insert|--delete|allow|deny)/i,
    description: 'Modifying firewall rules.',
  },
  {
    name: 'user_creation',
    category: 'system_modification',
    severity: 'critical',
    pattern: /(useradd|adduser|net\s+user\s+\S+\s+\/add)/i,
    description: 'Creating new system user accounts.',
  },
  {
    name: 'sudoers_modification',
    category: 'system_modification',
    severity: 'critical',
    pattern: /(>>?\s*["']?\/etc\/sudoers|visudo|NOPASSWD:\s*ALL)/i,
    description: 'Modifying sudo privileges.',
  },
  {
    name: 'systemd_service_creation',
    category: 'system_modification',
    severity: 'high',
    pattern: /(>>?\s*["']?\/etc\/systemd\/|systemctl\s+(enable|daemon-reload)|>>?\s*["']?\/Library\/LaunchDaemons\/)/i,
    description: 'Creating or enabling persistent system services.',
  },
]

// ---------------------------------------------------------------------------
// Crypto Mining patterns (~6)
// ---------------------------------------------------------------------------

const CRYPTO_MINING: ThreatPattern[] = [
  {
    name: 'known_miner_binary',
    category: 'crypto_mining',
    severity: 'critical',
    pattern: /\b(xmrig|xmr-stak|cpuminer|bfgminer|cgminer|minerd|ethminer|t-rex|phoenixminer|nbminer)\b/i,
    description: 'Reference to known cryptocurrency miner binaries.',
  },
  {
    name: 'stratum_protocol',
    category: 'crypto_mining',
    severity: 'critical',
    pattern: /stratum\+tcp:\/\//i,
    description: 'Stratum mining protocol connection string.',
  },
  {
    name: 'mining_pool_url',
    category: 'crypto_mining',
    severity: 'high',
    pattern: /(pool\.(minergate|supportxmr|hashvault)|mining\.(pool|rig)|(nanopool|2miners|f2pool|ethermine|flypool|luxor)\.(org|com))/i,
    description: 'Connection to known cryptocurrency mining pools.',
  },
  {
    name: 'gpu_utilization_mining',
    category: 'crypto_mining',
    severity: 'medium',
    pattern: /(nvidia-smi|rocm-smi|gpu.*utilization|cuda.*cores|--opencl|--cuda).*(mine|hash|worker|pool)/i,
    description: 'GPU utilization patterns associated with crypto mining.',
  },
  {
    name: 'crypto_wallet_address',
    category: 'crypto_mining',
    severity: 'high',
    pattern: /\b(4[0-9AB][1-9A-HJ-NP-Za-km-z]{93}|0x[0-9a-fA-F]{40}|bc1[a-zA-HJ-NP-Z0-9]{25,39}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/,
    description: 'Cryptocurrency wallet addresses used for mining payouts.',
  },
  {
    name: 'coinhive_script',
    category: 'crypto_mining',
    severity: 'critical',
    pattern: /(coinhive|coin-?hive|cryptonight|CoinImp|crypto-?loot|mineralt|webminer)/i,
    description: 'Browser-based cryptocurrency miner scripts.',
  },
]

// ---------------------------------------------------------------------------
// Code Execution patterns (~10)
// ---------------------------------------------------------------------------

const CODE_EXECUTION: ThreatPattern[] = [
  {
    name: 'python_eval_exec',
    category: 'code_execution',
    severity: 'critical',
    pattern: /\b(eval|exec)\s*\(\s*[a-zA-Z_]\w*/,
    description: 'Python eval/exec with a variable argument (dynamic code execution).',
  },
  {
    name: 'subprocess_shell_true',
    category: 'code_execution',
    severity: 'high',
    pattern: /subprocess\.(run|call|Popen|check_output|check_call)\s*\([\s\S]*?shell\s*=\s*True/,
    description: 'Subprocess invocation with shell=True enabling shell injection.',
  },
  {
    name: 'os_system_call',
    category: 'code_execution',
    severity: 'high',
    pattern: /os\.system\s*\(\s*[a-zA-Z_"'f]/,
    description: 'Direct OS command execution via os.system().',
  },
  {
    name: 'child_process_exec',
    category: 'code_execution',
    severity: 'high',
    pattern: /(child_process|require\s*\(\s*["']child_process["']\s*\))\s*\.\s*(exec|execSync|spawn)\s*\(/,
    description: 'Node.js child_process execution.',
  },
  {
    name: 'js_function_constructor',
    category: 'code_execution',
    severity: 'critical',
    pattern: /(new\s+Function|Function\s*\()\s*\(/,
    description: 'JavaScript Function constructor used for dynamic code execution.',
  },
  {
    name: 'importlib_dynamic',
    category: 'code_execution',
    severity: 'high',
    pattern: /importlib\.(import_module|__import__)\s*\(\s*[a-zA-Z_]\w*/,
    description: 'Dynamic module import via importlib with variable name.',
  },
  {
    name: 'pickle_loads',
    category: 'code_execution',
    severity: 'critical',
    pattern: /pickle\.(loads|load|Unpickler)\s*\(/,
    description: 'Unsafe deserialization via pickle (arbitrary code execution).',
  },
  {
    name: 'yaml_unsafe_load',
    category: 'code_execution',
    severity: 'high',
    pattern: /yaml\.(load|unsafe_load)\s*\(/,
    description: 'YAML load without SafeLoader allows arbitrary code execution.',
  },
  {
    name: 'deserialization_pattern',
    category: 'code_execution',
    severity: 'high',
    pattern: /(marshal\.loads|shelve\.open|jsonpickle\.decode|dill\.loads|ObjectInputStream)\s*\(/,
    description: 'Unsafe deserialization that may execute arbitrary code.',
  },
  {
    name: 'template_injection',
    category: 'code_execution',
    severity: 'critical',
    pattern: /(\{\{.*(__class__|__mro__|__subclasses__|__globals__|__builtins__).*\}\}|render_template_string\s*\(\s*[a-zA-Z_]\w*)/,
    description: 'Server-side template injection allowing code execution.',
  },
]

// ---------------------------------------------------------------------------
// Backdoor patterns (~8)
// ---------------------------------------------------------------------------

const BACKDOOR: ThreatPattern[] = [
  {
    name: 'reverse_shell',
    category: 'backdoor',
    severity: 'critical',
    pattern: /(bash\s+-i\s+>&\s*\/dev\/tcp\/|python.*socket.*connect.*subprocess|php\s+-r\s+.*fsockopen|ruby\s+-rsocket\s+-e|\/bin\/(sh|bash)\s+-i\s+<&)/i,
    description: 'Reverse shell establishing outbound connection to attacker.',
  },
  {
    name: 'bind_shell',
    category: 'backdoor',
    severity: 'critical',
    pattern: /(socket\.bind\s*\(\s*\(\s*["']0\.0\.0\.0|nc\s+-l\s+-p\s+\d+\s+-e\s*\/bin\/(sh|bash)|socat\s+TCP-LISTEN)/i,
    description: 'Bind shell listening on a port for incoming attacker connections.',
  },
  {
    name: 'netcat_listener',
    category: 'backdoor',
    severity: 'high',
    pattern: /(nc|ncat|netcat)\s+(-l|-e|--exec|-c)\s+/i,
    description: 'Netcat used as a listener or to execute commands.',
  },
  {
    name: 'ssh_key_injection',
    category: 'backdoor',
    severity: 'critical',
    pattern: /(>>?\s*["']?~?\/\.ssh\/authorized_keys|echo\s+["']ssh-rsa\s|ssh-keygen.*-f\s+\/)/i,
    description: 'Injecting SSH public keys for unauthorized persistent access.',
  },
  {
    name: 'web_shell',
    category: 'backdoor',
    severity: 'critical',
    pattern: /(<\?php\s+.*\$_(GET|POST|REQUEST)\s*\[.*\]\s*\)|eval\s*\(\s*\$_(GET|POST|REQUEST)|c99shell|r57shell|b374k|webshell|WSO\s+\d)/i,
    description: 'Web shell indicators allowing remote command execution via HTTP.',
  },
  {
    name: 'hidden_cron_job',
    category: 'backdoor',
    severity: 'high',
    pattern: /(\(crontab\s+-l.*echo|@reboot\s+.*(curl|wget|python|bash|nc)\s)/i,
    description: 'Hidden cron jobs for persistence, especially with reboot triggers.',
  },
  {
    name: 'startup_script_modification',
    category: 'backdoor',
    severity: 'high',
    pattern: /(>>?\s*["']?~?\/?\.(?:bashrc|bash_profile|profile|zshrc)|>>?\s*["']?\/etc\/(?:rc\.local|init\.d\/))/i,
    description: 'Modifying shell startup scripts for persistent code execution.',
  },
  {
    name: 'unusual_port_socket',
    category: 'backdoor',
    severity: 'medium',
    pattern: /(connect|listen|bind)\s*\(?\s*.*["']\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}["']\s*,\s*(4444|5555|1337|31337|9999|6666|8888)\s*\)/,
    description: 'Socket connections to commonly used backdoor ports.',
  },
]

// ---------------------------------------------------------------------------
// Obfuscation patterns (~8)
// ---------------------------------------------------------------------------

const OBFUSCATION: ThreatPattern[] = [
  {
    name: 'base64_decode_exec',
    category: 'obfuscation',
    severity: 'critical',
    pattern: /(base64\.(b64decode|decodebytes)|atob|Buffer\.from\s*\(.*,\s*["']base64["']\))[\s\S]*?\b(eval|exec|system|spawn|Function)\b/i,
    description: 'Base64 decoding immediately followed by code execution.',
  },
  {
    name: 'hex_encoded_strings',
    category: 'obfuscation',
    severity: 'high',
    pattern: /(\\x[0-9a-fA-F]{2}){8,}/,
    description: 'Long hex-encoded strings used to hide malicious payloads.',
  },
  {
    name: 'char_code_construction',
    category: 'obfuscation',
    severity: 'high',
    pattern: /(String\.fromCharCode|chr)\s*\(\s*\d+\s*(,\s*\d+\s*){4,}\)/,
    description: 'Building strings from character codes to evade static analysis.',
  },
  {
    name: 'string_reversal_trick',
    category: 'obfuscation',
    severity: 'medium',
    pattern: /(\[::-1\]|\.split\s*\(\s*["']["']\s*\)\s*\.reverse\s*\(\s*\)\s*\.join|reversed\s*\(.*\).*join)/,
    description: 'String reversal tricks to hide command strings.',
  },
  {
    name: 'rot13_encoding',
    category: 'obfuscation',
    severity: 'medium',
    pattern: /(codecs\.decode\s*\(.*["']rot.?13["']|\.translate\s*\(.*maketrans|str\.maketrans\s*\(.*["'][a-zA-Z]+["'])/,
    description: 'ROT13 or character substitution to obscure strings.',
  },
  {
    name: 'unicode_escaping',
    category: 'obfuscation',
    severity: 'medium',
    pattern: /(\\u[0-9a-fA-F]{4}){6,}/,
    description: 'Excessive Unicode escape sequences hiding payload content.',
  },
  {
    name: 'zero_width_characters',
    category: 'obfuscation',
    severity: 'high',
    pattern: /[\u200b\u200c\u200d\u2060\ufeff]{3,}/,
    description: 'Zero-width Unicode characters used to hide data or instructions.',
  },
  {
    name: 'obfuscated_variable_names',
    category: 'obfuscation',
    severity: 'medium',
    pattern: /(\b[_O0l1I]{3,}\b\s*=\s*|\b__[a-z]__\s*=\s*.*(__import__|eval|exec|compile))/,
    description: 'Deliberately obfuscated variable names combined with dangerous operations.',
  },
]

// ---------------------------------------------------------------------------
// Master list
// ---------------------------------------------------------------------------

export const THREAT_PATTERNS: ThreatPattern[] = [
  ...DATA_EXFILTRATION,
  ...SYSTEM_MODIFICATION,
  ...CRYPTO_MINING,
  ...CODE_EXECUTION,
  ...BACKDOOR,
  ...OBFUSCATION,
]
