import { unwrapProxyUrl } from './proxyUrls'

// Encrypted Client Hello is advertised in the HTTPS dns record of a host. The
// server answers /api/ech?hosts=a,b and we keep the answer for the session, so
// the source list can put ECH-capable hosts first without re-asking per render.

const TTL_MS = 6 * 60 * 60 * 1000
const BATCH = 12

interface Entry {
  ech: boolean
  at: number
}

const cache = new Map<string, Entry>()
const inFlight = new Map<string, Promise<boolean>>()

const BASE_URL = typeof window !== 'undefined' ? window.location.origin : 'http://localhost'

export function hostFromUrl(url: string | undefined | null): string | null {
  if (!url) return null
  const direct = unwrapProxyUrl(url)
  if (!direct) return null
  try {
    const parsed = new URL(direct, BASE_URL)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return parsed.hostname.toLowerCase()
  } catch {
    return null
  }
}

function cached(host: string): boolean | null {
  const hit = cache.get(host)
  if (!hit) return null
  if (Date.now() - hit.at > TTL_MS) {
    cache.delete(host)
    return null
  }
  return hit.ech
}

async function fetchBatch(hosts: string[]): Promise<void> {
  const query = hosts.map(encodeURIComponent).join(',')
  try {
    const res = await fetch(`/api/ech?hosts=${query}`, {
      headers: { accept: 'application/json' },
      credentials: 'same-origin',
    })
    if (!res.ok) return
    const body = (await res.json()) as { hosts?: Record<string, boolean> }
    const answered = body.hosts ?? {}
    const now = Date.now()
    for (const host of hosts) {
      const value = answered[host]
      if (typeof value !== 'boolean') continue
      cache.set(host, { ech: value, at: now })
    }
  } catch {
    // offline or the endpoint is disabled: keep the hosts unordered
  }
}

export function echHosts(hosts: string[]): Promise<void> {
  const unique = Array.from(new Set(hosts.filter(Boolean)))
  const missing = unique.filter((host) => cached(host) === null)
  const pending: Promise<unknown>[] = []

  for (const host of unique) {
    const running = inFlight.get(host)
    if (running) pending.push(running)
  }

  const fresh = missing.filter((host) => !inFlight.has(host))
  for (let i = 0; i < fresh.length; i += BATCH) {
    const batch = fresh.slice(i, i + BATCH)
    const entry = fetchBatch(batch).then(() => {
      for (const host of batch) inFlight.delete(host)
    })
    for (const host of batch)
      inFlight.set(
        host,
        entry.then(() => cached(host) ?? false)
      )
    pending.push(entry)
  }

  return Promise.all(pending).then(() => undefined)
}

export function isEchHost(host: string | null): boolean {
  if (!host) return false
  return cached(host) === true
}
