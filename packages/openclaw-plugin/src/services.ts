import type { OpenClawPluginApi } from 'openclaw/plugin-sdk'
import { spawn, type ChildProcess } from 'node:child_process'
import { resolve } from 'node:path'

let gatewayProcess: ChildProcess | null = null
let dashboardProcess: ChildProcess | null = null

/**
 * Register ClawHeart services with OpenClaw's service lifecycle.
 *
 * - clawheart-gateway: Starts the HTTP gateway on port 18791
 * - clawheart-dashboard: Starts the Next.js dashboard on port 3000
 *
 * These services are managed by OpenClaw and start/stop with the platform.
 */
export function registerServices(api: OpenClawPluginApi) {
  const pluginDir = api.resolvePath('.')
  const projectRoot = resolve(pluginDir, '../..')

  // Gateway service
  api.registerService({
    id: 'clawheart-gateway',
    async start() {
      const gatewayEntry = resolve(projectRoot, 'packages/gateway/dist/index.js')
      api.logger.info(`[ClawHeart] Starting gateway — ${gatewayEntry}`)

      gatewayProcess = spawn('node', [gatewayEntry], {
        cwd: projectRoot,
        stdio: 'pipe',
        env: {
          ...process.env,
          OPENCLAW_GATEWAY_PORT: '18791',
          OPENCLAW_DASHBOARD_URL: 'http://localhost:3000',
        },
      })

      gatewayProcess.stdout?.on('data', (data: Buffer) => {
        api.logger.info(`[gateway] ${data.toString().trim()}`)
      })
      gatewayProcess.stderr?.on('data', (data: Buffer) => {
        api.logger.warn(`[gateway] ${data.toString().trim()}`)
      })
      gatewayProcess.on('exit', (code) => {
        api.logger.info(`[ClawHeart] Gateway exited (code=${code})`)
        gatewayProcess = null
      })
    },
    async stop() {
      if (gatewayProcess) {
        api.logger.info('[ClawHeart] Stopping gateway...')
        gatewayProcess.kill('SIGTERM')
        gatewayProcess = null
      }
    },
  })

  // Dashboard service
  api.registerService({
    id: 'clawheart-dashboard',
    async start() {
      const dashboardDir = resolve(projectRoot, 'packages/dashboard')
      api.logger.info(`[ClawHeart] Starting dashboard — ${dashboardDir}`)

      dashboardProcess = spawn('npx', ['next', 'dev', '--port', '3000'], {
        cwd: dashboardDir,
        stdio: 'pipe',
        env: { ...process.env },
      })

      dashboardProcess.stdout?.on('data', (data: Buffer) => {
        api.logger.info(`[dashboard] ${data.toString().trim()}`)
      })
      dashboardProcess.stderr?.on('data', (data: Buffer) => {
        api.logger.warn(`[dashboard] ${data.toString().trim()}`)
      })
      dashboardProcess.on('exit', (code) => {
        api.logger.info(`[ClawHeart] Dashboard exited (code=${code})`)
        dashboardProcess = null
      })
    },
    async stop() {
      if (dashboardProcess) {
        api.logger.info('[ClawHeart] Stopping dashboard...')
        dashboardProcess.kill('SIGTERM')
        dashboardProcess = null
      }
    },
  })
}

/** Check if gateway process is running. */
export function isGatewayRunning(): boolean {
  return gatewayProcess !== null && gatewayProcess.exitCode === null
}

/** Check if dashboard process is running. */
export function isDashboardRunning(): boolean {
  return dashboardProcess !== null && dashboardProcess.exitCode === null
}
