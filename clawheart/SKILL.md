---
name: clawheart
description: "Install, operate, monitor, and maintain the ClawHeart Security Shield for OpenClaw — dual-layer defense against prompt injection, malicious skills, and cost overruns. Use when the user says /clawheart or asks to install, start, stop, scan, guard, score, or check status of ClawHeart. Supports two protection modes: Gateway mode (HTTP-level interception via openclaw.json provider baseUrl rewriting, unbypassable) and Hook mode (OpenClaw plugin with llm_input/llm_output hooks, automatic). Triggers on: clawheart install, clawheart start, clawheart scan, clawheart guard, clawheart status, clawheart stop, clawheart score, clawheart list."
---

# ClawHeart Security Shield

OpenClaw 首个可视化安全中心 — 双层防御架构保护 AI 应用安全。

Project root: `/Users/mac/001.code/clawheart-v2`

## Dual-Layer Defense Architecture

```
┌───────────────────────────────────────┐
│ Layer 1: Gateway (Plugin层)           │
│ • HTTP 网关拦截所有 LLM 流量          │
│ • 修改 openclaw.json providers baseUrl│
│ • 不可被 skill 绕过                   │
│ • 支持 Anthropic + OpenAI 协议        │
└───────────────┬───────────────────────┘
                │
                ▼
┌───────────────────────────────────────┐
│ Layer 2: Hook (Skill层)              │
│ • OpenClaw 插件 llm_input hook        │
│ • 安装插件后自动拦截,无需额外配置     │
│ • 20 条规则 × 6 攻击类别              │
│ • 可选上报 Dashboard                  │
└───────────────────────────────────────┘
```

## Packages

| Package | Kind | Port | Description |
|---------|------|------|-------------|
| `@clawheart/prompt-guard` | library | — | 20 条规则的 prompt 注入检测引擎 |
| `@clawheart/scanner` | library | — | 50+ regex 的威胁模式扫描器 |
| `@clawheart/security` | library | — | 文件完整性 + 安全评分 |
| `@clawheart/gateway` | service | 18791 | API 反向代理网关 (零外部依赖) |
| `@clawheart/dashboard` | service | 3000 | Next.js 可视化安全仪表盘 |
| `@clawheart/openclaw-plugin` | plugin | — | OpenClaw 插件 (hook + service + command) |

## Commands

### install [gateway|hook]

Install ClawHeart with user-selected protection mode. **Must ask user to choose mode first.**

**Common steps (both modes):**

```bash
cd /Users/mac/001.code/clawheart-v2
pnpm install && pnpm -r build
```

**Mode 1: Gateway (推荐, 网关拦截)**

强制拦截所有 LLM 流量，skill 无法绕过。通过修改 `~/.openclaw/openclaw.json` 将 provider 的 `baseUrl` 指向 ClawHeart gateway。

安装后修改 `~/.openclaw/openclaw.json`，将每个 provider 的 `baseUrl` 改为经过 gateway 的地址：

```jsonc
// ~/.openclaw/openclaw.json
{
  "models": {
    "providers": {
      "your-provider": {
        // 原始: "baseUrl": "https://api.anthropic.com"
        // 改为:
        "baseUrl": "http://localhost:18791/anthropic",
        "api": "anthropic-messages",
        "models": [...]
      },
      "openai-provider": {
        // 原始: "baseUrl": "https://api.openai.com"
        // 改为:
        "baseUrl": "http://localhost:18791/openai",
        "api": "openai",
        "models": [...]
      }
    }
  }
}
```

Gateway 会透传 Authorization header，将请求转发到真实 API 上游，中间执行 Prompt Guard + Cost Meter + Response Scanner。

可选环境变量：

```bash
OPENCLAW_GATEWAY_PORT=18791        # Gateway 端口
OPENCLAW_DASHBOARD_URL=http://localhost:3000  # Dashboard 上报地址
OPENCLAW_BLOCK_THRESHOLD=high      # 拦截阈值 (critical/high/medium/low)
```

验证：启动 gateway 后 `curl http://localhost:18791/health` 返回 200。

**Mode 2: Hook (轻量, OpenClaw 插件)**

作为 OpenClaw 插件安装，通过 `llm_input` hook 在进程内拦截所有 LLM 调用。安装后自动启用，无需修改 provider baseUrl。

注册插件到 `~/.openclaw/openclaw.json`：

```jsonc
// ~/.openclaw/openclaw.json
{
  "plugins": {
    "load": {
      "paths": [
        "/Users/mac/001.code/clawheart-v2/packages/openclaw-plugin"
      ]
    },
    "entries": {
      "clawheart": { "enabled": true }
    }
  }
}
```

插件自动注册:
- `llm_input` hook — 检测每次 LLM 调用的 prompt，发现注入即替换为拒绝消息
- `llm_output` hook — 监控 LLM 响应，检测 system prompt 泄露 + 上报 cost
- `/clawheart` 命令 — 查看状态和信息
- 后台服务 — 管理 gateway + dashboard 生命周期

验证：重启 OpenClaw 后，发送含注入的 prompt 应被自动拦截。

**两种模式可同时使用** — Gateway 做网络层强制拦截, Hook 做进程内深度集成。

### start

Start gateway + dashboard services:

```bash
cd /Users/mac/001.code/clawheart-v2
node packages/gateway/dist/index.js &
cd packages/dashboard && npx next dev --port 3000 &
```

After starting, run `status` to confirm both are healthy.

### stop

```bash
lsof -ti:18791 | xargs kill -9 2>/dev/null
lsof -ti:3000 | xargs kill -9 2>/dev/null
```

### status

- **Gateway**: `curl -s http://localhost:18791/health` — expect 200
- **Dashboard**: `curl -s http://localhost:3000` — expect 200

Report each as UP or DOWN.

### scan [dir]

Run threat scanner on a directory (default: current dir).

```bash
cd /Users/mac/001.code/clawheart-v2
node cli/dist/index.js scan <dir>
```

If CLI not built: `tsc -p cli/tsconfig.json` first.

### guard \<text\>

Check text for prompt injection.

```bash
cd /Users/mac/001.code/clawheart-v2
node cli/dist/index.js guard <text>
```

### score

```bash
cd /Users/mac/001.code/clawheart-v2
node cli/dist/index.js security score
```

### list

```bash
cd /Users/mac/001.code/clawheart-v2
node cli/dist/index.js list
```

## Reference

For full package details, API routes, and dependency graph: see [architecture.md](references/architecture.md).
