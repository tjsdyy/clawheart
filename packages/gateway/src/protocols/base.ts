import type { NormalizedRequest, NormalizedMessage, Provider } from '../types.js'

/** Interface that each protocol adapter must implement. */
export interface ProtocolAdapter {
  /** Provider name. */
  readonly provider: Provider

  /** Parse a raw JSON request body into a NormalizedRequest. */
  parseRequest(body: Record<string, unknown>, headers: Record<string, string>, path: string): NormalizedRequest

  /** Build an error response body in the provider's format. */
  buildErrorResponse(statusCode: number, message: string): string

  /** Content-Type for error responses. */
  readonly errorContentType: string
}

/** Extract plain text from a normalized message list. */
export function extractText(messages: NormalizedMessage[]): string {
  return messages.map((m) => m.content).join('\n')
}
