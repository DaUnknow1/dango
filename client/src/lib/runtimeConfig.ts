export type ProxyMode = 'full' | 'assets' | 'none'

export interface RuntimeConfig {
  proxyMode: ProxyMode
  // mediaProxy: hls/dash/mp4 bytes and manga page images come from this server
  mediaProxy: boolean
  // assetProxy: subtitles, posters and embed html come from this server
  assetProxy: boolean
}

// Safe default = the classic dango behaviour. The boot fetch replaces it with
// whatever the server reports (DANGO_PROXY_MODE), so a single server can run
// with media proxying turned off and every player url becomes client-side.
const FALLBACK: RuntimeConfig = {
  proxyMode: 'full',
  mediaProxy: true,
  assetProxy: true,
}

let current: RuntimeConfig = { ...FALLBACK }

export function getRuntimeConfig(): RuntimeConfig {
  return current
}

export function mediaProxyEnabled(): boolean {
  return current.mediaProxy
}

export function assetProxyEnabled(): boolean {
  return current.assetProxy
}

export function setRuntimeConfig(patch: Partial<RuntimeConfig>): void {
  const proxyMode = patch.proxyMode ?? current.proxyMode
  current = {
    proxyMode,
    mediaProxy: typeof patch.mediaProxy === 'boolean' ? patch.mediaProxy : proxyMode === 'full',
    assetProxy: typeof patch.assetProxy === 'boolean' ? patch.assetProxy : proxyMode !== 'none',
  }
}

let pending: Promise<RuntimeConfig> | null = null

// Runs once, before the app renders. It is a public endpoint, so it works
// behind the LAN password gate too.
export function loadRuntimeConfig(timeoutMs = 2500): Promise<RuntimeConfig> {
  if (pending) return pending
  pending = (async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch('/api/auth/app-status', {
        signal: controller.signal,
        headers: { accept: 'application/json' },
        credentials: 'same-origin',
      })
      if (!res.ok) return current
      const data = (await res.json()) as Partial<RuntimeConfig> & { proxyMode?: ProxyMode }
      if (data.proxyMode === 'full' || data.proxyMode === 'assets' || data.proxyMode === 'none') {
        setRuntimeConfig(data)
      } else if (typeof data.mediaProxy === 'boolean' || typeof data.assetProxy === 'boolean') {
        setRuntimeConfig(data)
      }
      return current
    } catch {
      return current
    } finally {
      clearTimeout(timer)
    }
  })()
  return pending
}
