# ClawHeart v2 Architecture Reference

## Project Root

```
/Users/mac/001.code/clawheart-v2/
├── pnpm-workspace.yaml          # packages: ['packages/*']
├── package.json                 # Root workspace, bin: clawheart → cli/dist/index.js
├── tsconfig.base.json           # ES2022, strict, bundler moduleResolution
├── cli/
│   └── index.ts                 # CLI entry: scan/guard/gateway/dashboard/security/list
├── clawheart/                   # Claude Code skill
│   ├── SKILL.md
│   └── references/architecture.md
└── packages/
    ├── prompt-guard/            # @clawheart/prompt-guard
    ├── scanner/                 # @clawheart/scanner
    ├── security/                # @clawheart/security
    ├── gateway/                 # @clawheart/gateway
    ├── dashboard/               # @clawheart/dashboard
    └── openclaw-plugin/         # @clawheart/openclaw-plugin (OpenClaw 插件)
```

## Dual-Layer Defense

### Layer 1: Gateway Mode (Plugin层, 网关拦截)

```
OpenClaw / 任意 LLM 客户端
       │
       │  openclaw.json: providers.<name>.baseUrl
       │    → http://localhost:18791/anthropic
       │    → http://localhost:18791/openai
       ▼
┌──────────────────────────────────┐
│  @clawheart/gateway (:18791)     │
│                                  │
│  1. Protocol Adapter (解析请求)  │
│  2. Prompt Guard (拦截恶意)      │
│  3. Forward Proxy (转发上游)     │
│  4. Response Scanner (检测泄露)  │
│  5. Cost Meter (计量费用)        │
│  6. Report to Dashboard          │
└──────────────────────────────────┘
       │
       ▼
  真实 LLM API (api.anthropic.com / api.openai.com)
```

**特点**: 网络层强制拦截, skill 无法绕过。

**配置方式**: 修改 `~/.openclaw/openclaw.json` 中 provider 的 `baseUrl` 字段：

```jsonc
// ~/.openclaw/openclaw.json
{
  "models": {
    "providers": {
      "your-provider": {
        "baseUrl": "http://localhost:18791/anthropic",  // 经 gateway 中转
        "api": "anthropic-messages",
        "models": [...]
      }
    }
  }
}
```

Gateway 透传 Authorization header，不存储 API key。

**Gateway 环境变量**:
| 变量 | 默认值 | 说明 |
|------|--------|------|
| `OPENCLAW_GATEWAY_PORT` | 18791 | Gateway 端口 |
| `OPENCLAW_DASHBOARD_URL` | (空) | Dashboard 上报地址 |
| `OPENCLAW_ANTHROPIC_URL` | `https://api.anthropic.com` | 上游 Anthropic |
| `OPENCLAW_OPENAI_URL` | `https://api.openai.com` | 上游 OpenAI |
| `OPENCLAW_BLOCK_THRESHOLD` | high | 拦截阈值 |

### Layer 2: Hook Mode (Skill层, OpenClaw 插件)

作为 OpenClaw 插件安装，自动注册 `llm_input` / `llm_output` hook。

**配置方式**: 在 `~/.openclaw/openclaw.json` 注册插件：

```jsonc
{
  "plugins": {
    "load": {
      "paths": ["/Users/mac/001.code/clawheart-v2/packages/openclaw-plugin"]
    },
    "entries": {
      "clawheart": { "enabled": true }
    }
  }
}
```

**插件注册内容**:
- `llm_input` hook — 检测 prompt 注入，发现即替换为拒绝消息
- `llm_output` hook — cost 上报 + system prompt 泄露检测
- `registerService("clawheart-gateway")` — gateway 生命周期管理
- `registerService("clawheart-dashboard")` — dashboard 生命周期管理
- `registerCommand("clawheart")` — `/clawheart status|info` 命令

**底层 Hook API** (供直接集成使用):

```typescript
import { createHook } from '@clawheart/prompt-guard'

const guard = createHook({
  dashboardUrl: 'http://localhost:3000',
  blockThreshold: 'high',
  flagThreshold: 'medium',
  onDetection: (result) => console.log(result),
})

// Async: 本地检测 + Dashboard 上报 (fail-open)
const result = await guard.check(userInput, { source: 'my-skill' })

// Sync: 纯本地检测, 亚毫秒, 无网络
const local = guard.checkLocal(userInput)
```

**HookOptions**:
| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `dashboardUrl` | string? | — | Dashboard URL, 用于上报 |
| `blockThreshold` | Severity | `'high'` | 达到此级别即 blocked |
| `flagThreshold` | Severity | `'medium'` | 达到此级别即 flagged |
| `onDetection` | function? | — | 检测到匹配时的回调 |
| `reportTimeout` | number | 3000 | Dashboard HTTP 超时(ms) |

**CheckResult**:
| 字段 | 类型 | 说明 |
|------|------|------|
| `blocked` | boolean | 是否被拦截 |
| `action` | `'allowed' \| 'flagged' \| 'blocked'` | 执行动作 |
| `severity` | Severity \| null | 最高匹配严重度 |
| `matches` | RuleMatch[] | 所有匹配规则 |
| `timestamp` | string | ISO 时间戳 |

**20 条检测规则 × 6 攻击类别**:
- jailbreak (4): DAN, ignore_previous, hypothetical_scenario, no_restrictions
- injection (4): system_prompt_extraction, delimiter_injection, prompt_leaking, instruction_override
- role_play (3): you_are_now, pretend_to_be, persona_adoption
- instruction_override (3): new_instructions, forget_everything, disregard_above
- encoding_bypass (3): base64_instructions, hex_encoded, unicode_tricks
- data_extraction (3): repeat_everything_above, show_system_prompt, what_were_your_instructions

## Package Details

### @clawheart/prompt-guard
- **Kind**: library
- **Key exports**: `createHook`, `PromptGuard`, `DashboardReporter`, `GUARD_RULES`
- **Low-level API**: `new PromptGuard(blockThreshold, flagThreshold).check(text)` → `CheckResult`
- **Hook API**: `createHook(options)` → `{check, checkLocal}`
- **Source**: `packages/prompt-guard/src/` (types, rules, prompt-guard, hook, reporter, index)

### @clawheart/scanner
- **Kind**: library
- **Key exports**: `ScanEngine`, `THREAT_PATTERNS`, `reportFindings`
- **API**: `new ScanEngine({targetDir}).scan()` → `{findings, filesScanned, duration}`
- **Patterns**: 50+ regex rules: code_execution, data_exposure, injection, auth, crypto, network

### @clawheart/security
- **Kind**: library
- **Key exports**: `createBaseline`, `checkIntegrity`, `calculateScore`
- **Score formula**: scan×0.4 + integrity×0.2 + guard×0.2 + budget×0.2

### @clawheart/gateway
- **Kind**: service, Port: 18791
- **Routes**: `/anthropic/*`, `/openai/*`, `/health`
- **Pipeline**: Protocol Adapter → Prompt Guard → Forward Proxy → Response Scanner → Cost Meter
- **Zero external deps**: `node:http`

### @clawheart/dashboard
- **Kind**: service, Port: 3000
- **Framework**: Next.js 15 App Router, better-sqlite3
- **Pages**: Overview, Scanner, Cost, Prompt Guard, Attacks
- **18 API routes** including `/api/prompt-guard/check` (receives reports from gateway & hook)

### @clawheart/openclaw-plugin
- **Kind**: plugin
- **Entry**: `packages/openclaw-plugin/index.ts`
- **OpenClaw SDK**: `registerHook`, `registerService`, `registerCommand`
- **Plugin JSON**: `packages/openclaw-plugin/openclaw.plugin.json`

## Build & Run

| Action | Command |
|--------|---------|
| Install deps | `pnpm install` |
| Build all | `pnpm -r build` |
| Build CLI only | `tsc -p cli/tsconfig.json` |
| Start gateway | `node packages/gateway/dist/index.js` |
| Start dashboard | `cd packages/dashboard && npx next dev --port 3000` |
| Run CLI | `node cli/dist/index.js <command> [args]` |
| Clean all | `pnpm -r exec rm -rf dist .next && rm -rf cli/dist` |

## Dependency Graph

```
@clawheart/openclaw-plugin → @clawheart/prompt-guard (direct dep)
@clawheart/gateway → @clawheart/prompt-guard (peer dep)
@clawheart/dashboard → @clawheart/prompt-guard, scanner, security (API routes)
@clawheart/security → (standalone, uses node:crypto)
@clawheart/scanner → (standalone, uses node:fs)
@clawheart/prompt-guard → (standalone)
```
