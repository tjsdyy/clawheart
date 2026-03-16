import type { ProtocolAdapter } from './base.js'
import type { NormalizedRequest, NormalizedMessage } from '../types.js'

/**
 * Anthropic Messages API adapter.
 * Parses /v1/messages format and extracts text content.
 */
export class AnthropicAdapter implements ProtocolAdapter {
  readonly provider = 'anthropic' as const
  readonly errorContentType = 'application/json'

  parseRequest(body: Record<string, unknown>, headers: Record<string, string>, path: string): NormalizedRequest {
    const messages: NormalizedMessage[] = []

    // Extract system prompt if present
    if (typeof body.system === 'string' && body.system) {
      messages.push({ role: 'system', content: body.system })
    } else if (Array.isArray(body.system)) {
      const sysText = (body.system as Array<{ type?: string; text?: string }>)
        .filter((b) => b.type === 'text' && b.text)
        .map((b) => b.text!)
        .join('\n')
      if (sysText) messages.push({ role: 'system', content: sysText })
    }

    // Extract messages
    if (Array.isArray(body.messages)) {
      for (const msg of body.messages as Array<{ role: string; content: unknown }>) {
        if (typeof msg.content === 'string') {
          messages.push({ role: msg.role, content: msg.content })
        } else if (Array.isArray(msg.content)) {
          const text = (msg.content as Array<{ type?: string; text?: string }>)
            .filter((b) => b.type === 'text' && b.text)
            .map((b) => b.text!)
            .join('\n')
          if (text) messages.push({ role: msg.role, content: text })
        }
      }
    }

    return {
      provider: 'anthropic',
      model: (body.model as string) ?? 'unknown',
      messages,
      stream: body.stream === true,
      rawHeaders: headers,
      upstreamPath: path,
    }
  }

  buildErrorResponse(statusCode: number, message: string): string {
    return JSON.stringify({
      type: 'error',
      error: {
        type: statusCode === 400 ? 'invalid_request_error' : 'api_error',
        message,
      },
    })
  }
}
