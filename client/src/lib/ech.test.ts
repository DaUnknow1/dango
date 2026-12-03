import { afterEach, describe, expect, it } from 'vitest'
import { setRuntimeConfig } from './runtimeConfig'
import { hostFromUrl, isEchHost } from './ech'

afterEach(() => {
  setRuntimeConfig({ proxyMode: 'full' })
})

describe('hostFromUrl', () => {
  it('returns the host of a plain url', () => {
    expect(hostFromUrl('https://cdn.example/a.m3u8')).toBe('cdn.example')
    expect(hostFromUrl('https://Player.VidLink.pro/tv/1')).toBe('player.vidlink.pro')
  })

  it('looks through a stored proxy url', () => {
    expect(hostFromUrl('/api/proxy?url=https%3A%2F%2Fst1.babybayw.xyz%2Fa.m3u8')).toBe(
      'st1.babybayw.xyz'
    )
    expect(hostFromUrl('/api/image-proxy?url=https%3A%2F%2Fimg.rousav.tech%2Fa.jpg')).toBe(
      'img.rousav.tech'
    )
  })

  it('ignores empty and non-http urls', () => {
    expect(hostFromUrl(undefined)).toBeNull()
    expect(hostFromUrl('')).toBeNull()
    expect(hostFromUrl('data:image/png;base64,AAAA')).toBeNull()
  })
})

describe('isEchHost', () => {
  it('is false until a lookup has been stored', () => {
    expect(isEchHost(null)).toBe(false)
    expect(isEchHost('never-queried.example')).toBe(false)
  })
})
