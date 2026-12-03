import { useCallback, useEffect, useState } from 'react'
import { echHosts, hostFromUrl, isEchHost } from '../lib/ech'

interface EchLookup {
  isEch: (url?: string | null) => boolean
  ready: boolean
}

/**
 * Asks the server which of these urls point at a host that publishes an ECH
 * config, then re-renders once. The answer is cached per host in lib/ech, so
 * paging through episodes does not re-query.
 */
export function useEchHosts(urls: Array<string | undefined | null>): EchLookup {
  const key = urls.filter((url): url is string => !!url).join('|')
  const [resolved, setResolved] = useState(0)

  useEffect(() => {
    if (!key) return
    const hosts = key
      .split('|')
      .map(hostFromUrl)
      .filter((host): host is string => !!host)
    if (hosts.length === 0) return
    let alive = true
    void echHosts(hosts).then(() => {
      if (alive) setResolved((value) => value + 1)
    })
    return () => {
      alive = false
    }
  }, [key])

  const isEch = useCallback(
    (url?: string | null) => isEchHost(hostFromUrl(url)),
    // resolved is the dependency that refreshes the lookup after the fetch lands
    [resolved]
  )

  return { isEch, ready: resolved > 0 }
}
