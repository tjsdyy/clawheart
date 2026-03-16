import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import type { IncomingMessage, ServerResponse } from 'node:http'

/**
 * Forward an HTTP request to the upstream provider and pipe the response back.
 * For non-streaming responses, returns the buffered body as a string.
 * For streaming responses, pipes directly and returns null.
 */
export async function forwardRequest(
  upstreamUrl: string,
  method: string,
  headers: Record<string, string>,
  body: string,
  clientRes: ServerResponse,
  isStream: boolean,
): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const url = new URL(upstreamUrl)
    const isHttps = url.protocol === 'https:'
    const reqFn = isHttps ? httpsRequest : httpRequest

    const options = {
      hostname: url.hostname,
      port: url.port || (isHttps ? 443 : 80),
      path: url.pathname + url.search,
      method,
      headers: {
        ...headers,
        host: url.hostname,
        'content-length': Buffer.byteLength(body).toString(),
      },
    }

    const upstream = reqFn(options, (upstreamRes: IncomingMessage) => {
      // Copy status and headers
      clientRes.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers)

      if (isStream) {
        // For streaming, pipe directly to client
        upstreamRes.pipe(clientRes)

        // Also buffer for analysis
        const chunks: Buffer[] = []
        upstreamRes.on('data', (chunk: Buffer) => chunks.push(chunk))
        upstreamRes.on('end', () => {
          resolve(Buffer.concat(chunks).toString('utf-8'))
        })
      } else {
        // Buffer the entire response
        const chunks: Buffer[] = []
        upstreamRes.on('data', (chunk: Buffer) => chunks.push(chunk))
        upstreamRes.on('end', () => {
          const responseBody = Buffer.concat(chunks).toString('utf-8')
          clientRes.end(responseBody)
          resolve(responseBody)
        })
      }
    })

    upstream.on('error', (err) => {
      reject(err)
    })

    upstream.write(body)
    upstream.end()
  })
}
