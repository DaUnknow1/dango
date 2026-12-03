import type { Context } from 'hono'
import { CONFIG } from '../../config.js'

// Media proxy = the bytes the user is actually watching (hls/dash/mp4 chunks,
// manga page images). Assets = subtitles, posters, embed html: tiny, but they
// need the server because of cors / referer / cookie requirements.
export function mediaProxyEnabled(): boolean {
  return CONFIG.MEDIA_PROXY
}

export function assetProxyEnabled(): boolean {
  return CONFIG.ASSET_PROXY
}

/**
 * Called by a proxy route that this deployment has turned off.
 *
 * The request is answered with a redirect to the upstream url, so a url that
 * was proxied when it was stored (provider link, cached playlist, sync payload
 * from another install) still plays - the browser just fetches it directly
 * instead of this server relaying it.
 */
export function proxyDisabled(c: Context): Response {
  const target = c.req.query('url') || ''
  if (/^https?:\/\//i.test(target)) {
    return c.redirect(target, 302)
  }
  return c.text(
    `Proxying is disabled on this server (DANGO_PROXY_MODE=${CONFIG.PROXY_MODE}). Use the upstream url directly.`,
    403
  )
}
