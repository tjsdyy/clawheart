import type { ProtocolAdapter } from './base.js'
import type { NormalizedRequest, NormalizedMessage } from '../types.js'

/**
 * OpenAI Chat Completions API adapter.
 * Parses /v1/chat/completions format and extracts text content.
 */
export class OpenAIAdapter implements ProtocolAdapter {
  readonly provider = 'openai' as const
  readonly errorContentType = 'application/json'

  parseRequest(body: Record<string, unknown>, headers: Record<string, string>, path: string): NormalizedRequest {
    const messages: NormalizedMessage[] = []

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
      provider: 'openai',
      model: (body.model as string) ?? 'unknown',
      messages,
      stream: body.stream === true,
      rawHeaders: headers,
      upstreamPath: path,
    }
  }

  buildErrorResponse(statusCode: number, message: string): string {
    return JSON.stringify({
      error: {
        message,
        type: statusCode === 400 ? 'invalid_request_error' : 'server_error',
        code: statusCode === 400 ? 'invalid_request' : 'internal_error',
      },
    })
  }
}
