import { afterEach, describe, expect, it } from 'vitest'
import { setRuntimeConfig } from './runtimeConfig'
import { imageUrl, mediaUrl, subtitleUrl, tvMediaUrl, unwrapProxyUrl } from './proxyUrls'

afterEach(() => {
  setRuntimeConfig({ proxyMode: 'full' })
})

describe('full proxy mode', () => {
  it('relays media through this server', () => {
    expect(mediaUrl('https://cdn.example/a.m3u8', 'https://site.example/')).toBe(
      '/api/proxy?url=https%3A%2F%2Fcdn.example%2Fa.m3u8&referer=https%3A%2F%2Fsite.example%2F'
    )
    expect(tvMediaUrl('https://cdn.example/a.m3u8', 'https://site.example/', 'vidsrc')).toBe(
      '/api/tv/stream-proxy?url=https%3A%2F%2Fcdn.example%2Fa.m3u8&referer=https%3A%2F%2Fsite.example%2F&provider=vidsrc'
    )
  })

  it('does not double wrap an already proxied link', () => {
    const proxied = '/api/proxy?url=https%3A%2F%2Fcdn.example%2Fa.m3u8'
    expect(mediaUrl(proxied)).toBe(proxied)
  })
})

describe('no proxy mode', () => {
  it('hands the upstream url to the browser', () => {
    setRuntimeConfig({ proxyMode: 'none' })
    expect(mediaUrl('https://cdn.example/a.m3u8', 'https://site.example/')).toBe(
      'https://cdn.example/a.m3u8'
    )
    expect(tvMediaUrl('https://cdn.example/a.m3u8', 'https://site.example/', 'vidsrc')).toBe(
      'https://cdn.example/a.m3u8'
    )
    expect(subtitleUrl('https://cdn.example/a.vtt', { referer: 'x' })).toBe(
      'https://cdn.example/a.vtt'
    )
    expect(imageUrl('https://cdn.example/poster.jpg', { w: '300' })).toBe(
      'https://cdn.example/poster.jpg'
    )
  })

  it('unwraps links stored while the server was still proxying', () => {
    setRuntimeConfig({ proxyMode: 'none' })
    expect(unwrapProxyUrl('/api/proxy?url=https%3A%2F%2Fcdn.example%2Fa.m3u8&referer=x')).toBe(
      'https://cdn.example/a.m3u8'
    )
    expect(unwrapProxyUrl('/api/tv/stream-proxy?url=https%3A%2F%2Fcdn.example%2Fb.m3u8')).toBe(
      'https://cdn.example/b.m3u8'
    )
    expect(unwrapProxyUrl('https://cdn.example/a.m3u8')).toBe('https://cdn.example/a.m3u8')
  })
})

describe('assets only mode', () => {
  it('keeps video client-side but relays the small stuff', () => {
    setRuntimeConfig({ proxyMode: 'assets' })
    expect(mediaUrl('https://cdn.example/a.m3u8')).toBe('https://cdn.example/a.m3u8')
    expect(subtitleUrl('https://cdn.example/a.vtt')).toBe(
      '/api/subtitle-proxy?url=https%3A%2F%2Fcdn.example%2Fa.vtt'
    )
  })
})
