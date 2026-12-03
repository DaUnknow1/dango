/**
 * full   - upstream behaviour: video, subtitles, images and embeds relay through this server
 * assets - video bytes go straight from the client to the provider/cdn, small assets still relay
 * none   - nothing relays: every url is handed to the browser untouched
 *
 * DANGO_PROXY_MODE is for deployments that do not want to pay for the bandwidth,
 * e.g. a cloudflare tunnel in front of a cheap vps.
 */
export type ProxyMode = 'full' | 'assets' | 'none'

export function parseProxyMode(raw: string | undefined): ProxyMode {
  const value = (raw || '').trim().toLowerCase()
  if (['none', 'off', 'no', 'direct', 'disabled'].includes(value)) return 'none'
  if (['assets', 'asset', 'partial', 'media-off', 'no-media'].includes(value)) return 'assets'
  return 'full'
}
