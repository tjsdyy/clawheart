import type { OpenClawPluginApi } from 'openclaw/plugin-sdk'
import { isGatewayRunning, isDashboardRunning } from './services.js'

/**
 * Register /clawheart command with OpenClaw.
 *
 * Usage: /clawheart <subcommand>
 * Subcommands: status, info
 */
export function registerCommands(api: OpenClawPluginApi) {
  api.registerCommand({
    name: 'clawheart',
    description: 'ClawHeart Security Shield — check status and info',
    acceptsArgs: true,
    handler: async (ctx) => {
      const args = ctx.args?.trim() ?? ''
      const sub = args.split(/\s+/)[0] || 'status'

      switch (sub) {
        case 'status': {
          const gatewayUp = isGatewayRunning()
          const dashboardUp = isDashboardRunning()

          // Also check via HTTP
          let gatewayHealth = false
          let dashboardHealth = false
          try {
            const gRes = await fetch('http://localhost:18791/health')
            gatewayHealth = gRes.ok
          } catch {}
          try {
            const dRes = await fetch('http://localhost:3000')
            dashboardHealth = dRes.ok
          } catch {}

          return {
            outputMessage:
              `**ClawHeart Status**\n` +
              `- Gateway (process): ${gatewayUp ? 'running' : 'stopped'}\n` +
              `- Gateway (HTTP :18791): ${gatewayHealth ? 'UP' : 'DOWN'}\n` +
              `- Dashboard (process): ${dashboardUp ? 'running' : 'stopped'}\n` +
              `- Dashboard (HTTP :3000): ${dashboardHealth ? 'UP' : 'DOWN'}\n` +
              `- Hook mode: active (llm_input + llm_output)`,
          }
        }

        case 'info': {
          return {
            outputMessage:
              `**ClawHeart Security Shield**\n` +
              `Dual-layer defense for OpenClaw:\n\n` +
              `**Layer 1 — Gateway (Plugin层)**\n` +
              `HTTP 网关拦截所有 LLM 流量，不可被 skill 绕过。\n` +
              `配置 openclaw.json providers baseUrl → http://localhost:18791\n\n` +
              `**Layer 2 — Hook (Skill层)**\n` +
              `在 OpenClaw 进程内通过 llm_input hook 拦截。\n` +
              `安装插件后自动启用，无需额外配置。\n\n` +
              `Dashboard: http://localhost:3000`,
          }
        }

        default:
          return {
            outputMessage: `Unknown subcommand: ${sub}. Use: /clawheart status, /clawheart info`,
          }
      }
    },
  })
}
