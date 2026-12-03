import type { Hono } from 'hono'
import { AppCache } from '../utils/cache.utils.js'
import logger from '../logger.js'

// "Which of these hosts can use Encrypted Client Hello?" is answered from the
// HTTPS dns record (type 65), which is where a server publishes its ech config.
// The browser still has to resolve through DoH to use it, but this tells the
// player which hosts at least offer it.
const DOH_ENDPOINTS = ['https://cloudflare-dns.com/dns-query', 'https://dns.google/resolve']

const HOSTNAME_RE = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i
const ECH_CACHE_SECONDS = 6 * 60 * 60
const NO_ECH_CACHE_SECONDS = 30 * 60
const MAX_HOSTS_PER_REQUEST = 24
const DOH_TIMEOUT_MS = 2500

const echCache = new AppCache({ ttlSeconds: ECH_CACHE_SECONDS, maxKeys: 4000 })

export function normalizeEchHost(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const host = value.trim().toLowerCase().replace(/\.$/, '')
  if (!HOSTNAME_RE.test(host)) return null
  if (host.endsWith('.local') || host.endsWith('.internal')) return null
  return host
}

async function queryDoh(endpoint: string, host: string): Promise<boolean | null> {
  const url = `${endpoint}?name=${encodeURIComponent(host)}&type=HTTPS`
  const res = await fetch(url, {
    headers: { accept: 'application/dns-json' },
    signal: AbortSignal.timeout(DOH_TIMEOUT_MS),
  })
  if (!res.ok) return null
  const body = (await res.json()) as {
    Status?: number
    Answer?: Array<{ type?: number; data?: string }>
  }
  // NXDOMAIN / SERVFAIL is a definitive "this name publishes nothing"
  if (typeof body.Status === 'number' && body.Status !== 0) return false
  const answers = (body.Answer ?? []).filter((answer) => answer.type === 65)
  return answers.some((answer) => /(^|\s)ech=/.test(String(answer.data ?? '')))
}

export async function echSupported(host: string): Promise<boolean> {
  const key = `ech:${host}`
  const cached = echCache.get<boolean>(key)
  if (cached !== undefined) return cached

  for (const endpoint of DOH_ENDPOINTS) {
    try {
      const supported = await queryDoh(endpoint, host)
      if (supported === null) continue
      echCache.set(key, supported, supported ? ECH_CACHE_SECONDS : NO_ECH_CACHE_SECONDS)
      return supported
    } catch (err) {
      logger.debug({ host, err: (err as Error).message }, '[ech] doh lookup failed')
    }
  }
  return false
}

export function registerEch(app: Hono) {
  app.get('/api/ech', async (c) => {
    const requested = (c.req.query('hosts') || '')
      .split(',')
      .slice(0, MAX_HOSTS_PER_REQUEST * 2)
      .map(normalizeEchHost)
      .filter((host): host is string => !!host)

    const hosts = Array.from(new Set(requested)).slice(0, MAX_HOSTS_PER_REQUEST)
    if (hosts.length === 0) return c.json({ hosts: {} })

    const entries = await Promise.all(
      hosts.map(async (host) => [host, await echSupported(host).catch(() => false)] as const)
    )
    return c.json({ hosts: Object.fromEntries(entries) })
  })
}
