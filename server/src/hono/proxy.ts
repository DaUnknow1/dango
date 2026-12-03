import type { Hono } from 'hono'
import type { RemoteProxyRule } from '../providers/remote-types.js'
import { proxyEmbed } from './proxy/embed.js'
import { proxyImage } from './proxy/image.js'
import { proxyResolve } from './proxy/resolve.js'
import { proxyStream } from './proxy/stream.js'
import { proxySubtitles } from './proxy/subtitles.js'
import { assetProxyEnabled, mediaProxyEnabled, proxyDisabled } from './proxy/mode.js'

// DANGO_PROXY_MODE decides which of these actually relay bytes. The routes stay
// registered in every mode so a disabled one can redirect the browser upstream
// instead of 404-ing on links that were stored while proxying was on.
export function registerProxy(app: Hono, getProxyRules: () => RemoteProxyRule[]) {
  app.get('/api/proxy', (c) =>
    mediaProxyEnabled() ? proxyStream(c, getProxyRules) : proxyDisabled(c)
  )
  app.get('/api/embed-proxy', (c) =>
    assetProxyEnabled() ? proxyEmbed(c, getProxyRules, mediaProxyEnabled()) : proxyDisabled(c)
  )
  app.get('/api/subtitle-proxy', (c) =>
    assetProxyEnabled() ? proxySubtitles(c, getProxyRules) : proxyDisabled(c)
  )
  app.get('/api/image-proxy', (c) =>
    assetProxyEnabled() ? proxyImage(c, getProxyRules) : proxyDisabled(c)
  )
  // redirect resolution is a single html request, never media bytes, so it is
  // always available: the player needs the final embed url either way
  app.get('/api/resolve', (c) => proxyResolve(c))
}
