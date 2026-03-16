import type { OpenClawPluginApi } from 'openclaw/plugin-sdk'
import { registerGuardHooks } from './src/hooks.js'
import { registerServices } from './src/services.js'
import { registerCommands } from './src/commands.js'

const plugin = {
  id: 'clawheart',
  name: 'ClawHeart',
  description: 'Dual-layer LLM security defense — prompt injection detection, cost metering, threat scanning',

  register(api: OpenClawPluginApi) {
    // Layer 2 (Hook mode): In-process prompt guard on every LLM call
    registerGuardHooks(api)

    // Background services: gateway + dashboard lifecycle
    registerServices(api)

    // /clawheart command
    registerCommands(api)

    api.logger.info('[ClawHeart] Plugin registered — hook mode active')
  },
}

export default plugin
