import { assetProxyEnabled, mediaProxyEnabled } from './runtimeConfig'

// Every url this server can relay is /api/<kind>?url=<encoded upstream>
const PROXY_MARKERS = [
  '/api/proxy?',
  '/api/tv/stream-proxy?',
  '/api/subtitle-proxy?',
  '/api/image-proxy?',
]

/**
 * Links handed out by providers (or stored while the server was proxying) can
 * already point at a relay route. When proxying is off we want the upstream url
 * back so the browser fetches it directly.
 */
export function unwrapProxyUrl(url: string): string {
  if (!url) return url
  if (!PROXY_MARKERS.some((marker) => url.includes(marker))) return url
  try {
    const query = url.slice(url.indexOf('?') + 1)
    const upstream = new URLSearchParams(query).get('url')
    return upstream || url
  } catch {
    return url
  }
}

export function mediaUrl(url: string, referer?: string): string {
  if (!url) return url
  if (!mediaProxyEnabled()) return unwrapProxyUrl(url)
  if (url.startsWith('/api/proxy?')) return url
  let out = `/api/proxy?url=${encodeURIComponent(url)}`
  if (referer) out += `&referer=${encodeURIComponent(referer)}`
  return out
}

export function tvMediaUrl(url: string, referer: string, provider: string): string {
  if (!url) return url
  if (!mediaProxyEnabled()) return unwrapProxyUrl(url)
  const providerParam = provider ? `&provider=${encodeURIComponent(provider)}` : ''
  return `/api/tv/stream-proxy?url=${encodeURIComponent(url)}&referer=${encodeURIComponent(referer)}${providerParam}`
}

export function subtitleUrl(url: string, params: Record<string, string | undefined> = {}): string {
  if (!url) return url
  if (!assetProxyEnabled()) return unwrapProxyUrl(url)
  let out = `/api/subtitle-proxy?url=${encodeURIComponent(url)}`
  for (const [key, value] of Object.entries(params)) {
    if (!value) continue
    out += `&${key}=${encodeURIComponent(value)}`
  }
  return out
}

export function imageUrl(url: string, params: Record<string, string | undefined> = {}): string {
  if (!url) return url
  if (!assetProxyEnabled()) return unwrapProxyUrl(url)
  let out = `/api/image-proxy?url=${encodeURIComponent(url)}`
  for (const [key, value] of Object.entries(params)) {
    if (!value) continue
    out += `&${key}=${encodeURIComponent(value)}`
  }
  return out
}
