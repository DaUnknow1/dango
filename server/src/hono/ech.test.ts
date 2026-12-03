import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { echSupported, normalizeEchHost } from './ech.js'

const realFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = realFetch
})

test('normalizeEchHost accepts real dns names', () => {
  assert.equal(normalizeEchHost('animepahe.pw'), 'animepahe.pw')
  assert.equal(normalizeEchHost('  Player.VidLink.PRO. '), 'player.vidlink.pro')
  assert.equal(normalizeEchHost('st1.babybayw.xyz.'), 'st1.babybayw.xyz')
})

test('normalizeEchHost rejects ip literals, local names and junk', () => {
  for (const value of [
    '127.0.0.1',
    'localhost',
    'printer.local',
    'db.internal',
    'no-tld',
    '',
    'a..b',
  ]) {
    assert.equal(normalizeEchHost(value), null, String(value))
  }
  assert.equal(normalizeEchHost(42), null)
  assert.equal(normalizeEchHost(undefined), null)
})

test('echSupported reads the ech parameter out of the HTTPS answer', async () => {
  const asked: string[] = []
  globalThis.fetch = (async (input: string | URL | Request) => {
    asked.push(String(input))
    return new Response(
      JSON.stringify({
        Status: 0,
        Answer: [{ name: 'ech.example', type: 65, data: '1 . alpn=h2 ech=AEX+DQBBggAgACBFake' }],
      }),
      { status: 200 }
    )
  }) as typeof fetch

  assert.equal(await echSupported('ech.example'), true)
  assert.match(asked[0], /name=ech\.example&type=HTTPS/)
})

test('echSupported says no when the record has no ech parameter', async () => {
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        Status: 0,
        Answer: [{ name: 'plain.example', type: 65, data: '1 . alpn=h2 ipv4hint=1.2.3.4' }],
      }),
      { status: 200 }
    )) as typeof fetch

  assert.equal(await echSupported('plain.example'), false)
})

test('echSupported is false when every resolver fails', async () => {
  globalThis.fetch = (async () => {
    throw new Error('offline')
  }) as typeof fetch

  assert.equal(await echSupported('offline.example'), false)
})
