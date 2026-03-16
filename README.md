# ClawHeart Security Shield

AI/LLM 安全防护框架，为 OpenClaw 及兼容 Anthropic Claude / OpenAI API 的应用提供双层纵深防御，抵御 Prompt 注入、恶意技能和成本超支。

## 架构概览

ClawHeart 采用**双层防御架构**，在网络层和进程层同时拦截，实现纵深防御：

- **Layer 1 — Gateway（网络层）**：HTTP 反向代理拦截所有 LLM 流量，无法被技能/插件绕过
- **Layer 2 — Hook（进程层）**：通过 OpenClaw 插件的 `llm_input` / `llm_output` 钩子在进程内进行检测

### 系统架构图

```mermaid
graph TB
    subgraph 用户层
        USER[用户 / AI 应用]
        OPENCLAW[OpenClaw 平台]
    end

    subgraph ClawHeart 安全防护
        subgraph "Layer 1 — Gateway（网络层）"
            GW_IN[协议适配器<br/>Anthropic / OpenAI]
            PG1[Prompt Guard<br/>20 规则 × 6 攻击类别]
            PROXY[转发代理]
            RS[响应扫描器]
            COST[成本计量器]
        end

        subgraph "Layer 2 — Hook（进程层）"
            HOOK_IN[llm_input 钩子]
            PG2[Prompt Guard]
            HOOK_OUT[llm_output 钩子]
        end

        subgraph 安全分析引擎
            SCANNER[Scanner<br/>50+ 威胁模式]
            SECURITY[Security<br/>SHA-256 基线 & 评分]
        end

        subgraph 可视化
            DASHBOARD[Dashboard<br/>Next.js 仪表盘]
            DB[(SQLite)]
        end
    end

    subgraph 外部 LLM API
        ANTHROPIC[Anthropic API]
        OPENAI[OpenAI API]
    end

    USER -->|请求| GW_IN
    GW_IN --> PG1
    PG1 -->|ALLOWED| PROXY
    PG1 -->|BLOCKED| GW_IN
    PROXY --> ANTHROPIC
    PROXY --> OPENAI
    ANTHROPIC --> RS
    OPENAI --> RS
    RS --> COST
    COST -->|响应| USER

    OPENCLAW --> HOOK_IN
    HOOK_IN --> PG2
    PG2 --> OPENCLAW
    OPENCLAW --> HOOK_OUT
    HOOK_OUT --> OPENCLAW

    GW_IN -.->|事件上报| DB
    PG1 -.->|事件上报| DB
    RS -.->|事件上报| DB
    COST -.->|事件上报| DB
    DB --> DASHBOARD
```

### 部署架构图

```mermaid
graph LR
    subgraph 本地环境
        subgraph "ClawHeart 服务"
            CLI["clawheart CLI"]
            GW["Gateway<br/>:18791"]
            DASH["Dashboard<br/>:3000"]
            SQLITE[("SQLite<br/>本地存储")]
        end

        subgraph "OpenClaw 运行时"
            OC["OpenClaw"]
            PLUGIN["clawheart<br/>openclaw-plugin"]
        end

        CLI -->|管理| GW
        CLI -->|管理| DASH
        GW -.->|写入事件| SQLITE
        DASH -->|读取| SQLITE
        OC <-->|钩子| PLUGIN
    end

    subgraph 云端 API
        ANT["Anthropic API<br/>api.anthropic.com"]
        OAI["OpenAI API<br/>api.openai.com"]
    end

    OC -->|"baseUrl → localhost:18791"| GW
    GW -->|"/anthropic/*"| ANT
    GW -->|"/openai/*"| OAI

    style GW fill:#e8f5e9,stroke:#4caf50,stroke-width:2px
    style DASH fill:#e3f2fd,stroke:#2196f3,stroke-width:2px
    style PLUGIN fill:#fff3e0,stroke:#ff9800,stroke-width:2px
```

## Dashboard 截图

### 安全总览

![Dashboard Overview](docs/images/dashboard-overview.png)

安全仪表盘总览页面，展示安全评分、威胁发现数、月度成本、已拦截 Prompt 数等关键指标，以及安全评分环形图和近期告警。

### 攻击中心

![Attack Center](docs/images/dashboard-attack-center.png)

攻击中心页面，提供实时攻击监控与分析：按严重程度（Critical / High / Medium / Low）分级统计，攻击时间线趋势图，以及攻击类型分布（后门、数据泄露、代码执行、混淆、挖矿、系统篡改等）。

## 项目结构

```
clawheart/
├── cli/                        # CLI 入口（6 条命令）
├── clawheart/                  # Claude Code skill & 架构文档
└── packages/
    ├── prompt-guard/           # 20 条检测规则 × 6 大攻击类别
    ├── scanner/                # 50+ 正则威胁模式，静态代码扫描
    ├── security/               # 文件完整性基线（SHA-256）& 综合安全评分
    ├── gateway/                # API 网关代理（端口 18791）
    ├── dashboard/              # Next.js 可视化仪表盘（端口 3000）
    └── openclaw-plugin/        # OpenClaw 插件集成
```

## 核心能力

| 模块 | 说明 |
|------|------|
| **prompt-guard** | 6 类攻击检测：越狱、注入、角色扮演、指令覆盖、编码绕过、数据提取 |
| **scanner** | 50+ 威胁模式：代码执行、数据泄露、注入攻击、认证绕过、加密风险、网络风险 |
| **security** | SHA-256 文件基线 + 综合安全评分（扫描 40% / 完整性 20% / 防护 20% / 预算 20%） |
| **gateway** | 三阶段流水线：协议适配 → Prompt 防护 → 转发代理 → 响应扫描 → 成本计量 |
| **dashboard** | Next.js 15 + React 19 仪表盘，18 个 API 路由，SQLite 持久化 |

## 技术栈

- **语言**：TypeScript 5.9（strict，ES2022 ESM）
- **运行时**：Node.js >= 18
- **包管理**：pnpm >= 9（workspace monorepo）
- **Gateway**：零外部依赖（仅 `node:http`）
- **Dashboard**：Next.js 15、React 19、TailwindCSS、Radix UI、Recharts、better-sqlite3

## 快速开始

### 安装 & 构建

```bash
pnpm install
pnpm -r build
```

### CLI 使用

```bash
# 扫描目录中的威胁模式
node cli/dist/index.js scan [dir]

# 检测 Prompt 注入（返回 ALLOWED / FLAGGED / BLOCKED）
node cli/dist/index.js guard "<prompt-text>"

# 启动 API 网关
node cli/dist/index.js gateway start

# 启动可视化仪表盘
node cli/dist/index.js dashboard start

# 计算综合安全评分 / 创建文件基线
node cli/dist/index.js security score
node cli/dist/index.js security baseline [dir]

# 列出已安装的能力
node cli/dist/index.js list
```

### 启动服务

```bash
# Gateway（端口 18791）
pnpm gateway

# Dashboard（端口 3000）
pnpm dev
```

## 集成方式

### Gateway 模式

修改 `~/.openclaw/openclaw.json`，将 LLM 流量指向本地网关：

```jsonc
{
  "models": {
    "providers": {
      "your-provider": {
        "baseUrl": "http://localhost:18791/anthropic",
        "api": "anthropic-messages",
        "models": [...]
      }
    }
  }
}
```

### Plugin 模式

在 `~/.openclaw/openclaw.json` 中注册插件：

```jsonc
{
  "plugins": {
    "load": {
      "paths": ["/path/to/clawheart/packages/openclaw-plugin"]
    },
    "entries": {
      "clawheart": { "enabled": true }
    }
  }
}
```

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `OPENCLAW_GATEWAY_PORT` | `18791` | Gateway 监听端口 |
| `OPENCLAW_DASHBOARD_URL` | `http://localhost:3000` | Dashboard 地址 |
| `OPENCLAW_ANTHROPIC_URL` | `https://api.anthropic.com` | Anthropic API 地址 |
| `OPENCLAW_OPENAI_URL` | `https://api.openai.com` | OpenAI API 地址 |
| `OPENCLAW_BLOCK_THRESHOLD` | `high` | 阻断阈值（critical / high / medium / low） |

## License

MIT
