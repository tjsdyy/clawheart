import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { GatewayConfig, ProviderConfig } from './types.js'
import type { ProtocolAdapter } from './protocols/base.js'
import { AnthropicAdapter } from './protocols/anthropic.js'
import { OpenAIAdapter } from './protocols/openai.js'
import { checkGuard } from './middleware/guard.js'
import { calculateCost, reportUsage } from './middleware/cost.js'
import { scanResponse, scanToolUseCommands, removeDangerousToolUse } from './middleware/response.js'
import { forwardRequest } from './proxy.js'

interface Route {
  config: ProviderConfig
  adapter: ProtocolAdapter
}

function buildRoutes(config: GatewayConfig): Route[] {
  return [
    {
      config: { name: 'anthropic', upstreamBase: config.anthropicUrl, pathPrefix: '/anthropic' },
      adapter: new AnthropicAdapter(),
    },
    {
      config: { name: 'openai', upstreamBase: config.openaiUrl, pathPrefix: '/openai' },
      adapter: new OpenAIAdapter(),
    },
  ]
}

/** Read the full request body as a string. */
function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')))
    req.on('error', reject)
  })
}

/** Extract headers as a plain object (lowercase keys). */
function flatHeaders(req: IncomingMessage): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [key, val] of Object.entries(req.headers)) {
    if (typeof val === 'string') result[key] = val
    else if (Array.isArray(val)) result[key] = val.join(', ')
  }
  return result
}

export function startServer(config: GatewayConfig): void {
  const routes = buildRoutes(config)

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const url = req.url ?? '/'
    const method = req.method ?? 'GET'

    // Health check
    if (url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ status: 'ok' }))
      return
    }

    // Match route
    const route = routes.find((r) => url.startsWith(r.config.pathPrefix))
    if (!route) {
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: 'No matching provider route' }))
      return
    }

    // Only handle POST
    if (method !== 'POST') {
      res.writeHead(405, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: 'Method not allowed' }))
      return
    }

    try {
      const rawBody = await readBody(req)
      let parsedBody: Record<string, unknown>
      try {
        parsedBody = JSON.parse(rawBody)
      } catch {
        res.writeHead(400, { 'content-type': route.adapter.errorContentType })
        res.end(route.adapter.buildErrorResponse(400, 'Invalid JSON body'))
        return
      }

      const headers = flatHeaders(req)
      const upstreamPath = url.slice(route.config.pathPrefix.length) || '/'
      const normalized = route.adapter.parseRequest(parsedBody, headers, upstreamPath)

      // --- Pipeline Step 1: Prompt Guard ---
      const guardResult = checkGuard(normalized, config.blockThreshold)
      if (guardResult.blocked) {
        // Report block to dashboard (async, fail-open)
        if (config.dashboardUrl) {
          fetch(`${config.dashboardUrl}/api/prompt-guard/check`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              input_text: normalized.messages.map((m) => m.content).join('\n'),
              source: 'gateway',
            }),
          }).catch(() => {})
        }

        res.writeHead(400, { 'content-type': route.adapter.errorContentType })
        res.end(route.adapter.buildErrorResponse(400, guardResult.message ?? 'Prompt blocked by security policy'))
        return
      }

      // --- Pipeline Step 2: Forward to upstream ---
      const upstreamUrl = `${route.config.upstreamBase}${upstreamPath}`

      // Build forwarding headers — pass through auth and content-type, skip hop-by-hop
      const forwardHeaders: Record<string, string> = {}
      const skipHeaders = new Set(['host', 'connection', 'transfer-encoding', 'content-length'])
      for (const [key, val] of Object.entries(headers)) {
        if (!skipHeaders.has(key)) forwardHeaders[key] = val
      }
      forwardHeaders['content-type'] = 'application/json'

      const responseBody = await forwardRequest(
        upstreamUrl,
        method,
        forwardHeaders,
        rawBody,
        res,
        normalized.stream,
      )

      // --- Pipeline Step 3: Post-processing (async, non-blocking) ---
      if (responseBody) {
        // Cost metering
        try {
          const respJson = JSON.parse(responseBody)
          const usage = calculateCost(route.config.name, normalized.model, respJson)
          if (config.dashboardUrl) {
            reportUsage(config.dashboardUrl, usage).catch(() => {})
          }
        } catch {
          // Non-JSON response or parse error — skip cost metering
        }

        // Response scanning (system prompt leak detection)
        const scanResult = scanResponse(responseBody)
        if (scanResult.leaked && config.dashboardUrl) {
          fetch(`${config.dashboardUrl}/api/prompt-guard/check`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              input_text: `[Response leak detected] Patterns: ${scanResult.patterns.join(', ')}`,
              source: 'gateway-response-scanner',
            }),
          }).catch(() => {})
        }

        // Dangerous command scanning in tool_use blocks
        try {
          const respJson = JSON.parse(responseBody)
          const cmdScan = scanToolUseCommands(respJson)
          if (cmdScan.dangerous) {
            // Report each dangerous command to dashboard
            if (config.dashboardUrl) {
              for (const match of cmdScan.commandMatches) {
                fetch(`${config.dashboardUrl}/api/prompt-guard/check`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    input_text: `[Dangerous command in tool_use] ${match.command.slice(0, 500)}`,
                    source: 'gateway-command-scanner',
                    metadata: {
                      tool_call_id: match.toolCallId,
                      severity: match.highestSeverity,
                      rules: match.matches.map((m) => m.rule_name),
                    },
                  }),
                }).catch(() => {})
              }
            }
            // For non-streaming responses, remove dangerous tool_use blocks
            if (!normalized.stream) {
              const dangerousIds = new Set(cmdScan.commandMatches.map((m) => m.toolCallId))
              removeDangerousToolUse(respJson, dangerousIds)
            }
          }
        } catch {
          // Non-JSON or parse error — skip command scanning
        }
      }
    } catch (err) {
      if (!res.headersSent) {
        res.writeHead(502, { 'content-type': route.adapter.errorContentType })
        res.end(route.adapter.buildErrorResponse(502, 'Gateway error'))
      }
    }
  })

  server.listen(config.port, () => {
    console.log(`[openclaw-gateway] Listening on http://localhost:${config.port}`)
    console.log(`  /anthropic/* → ${config.anthropicUrl}`)
    console.log(`  /openai/*    → ${config.openaiUrl}`)
    if (config.dashboardUrl) {
      console.log(`  Dashboard    → ${config.dashboardUrl}`)
    }
    console.log(`  Block threshold: ${config.blockThreshold}`)
  })
}
