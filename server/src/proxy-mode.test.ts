import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseProxyMode } from './proxy-mode.js'

test('parseProxyMode defaults to full', () => {
  assert.equal(parseProxyMode(undefined), 'full')
  assert.equal(parseProxyMode(''), 'full')
  assert.equal(parseProxyMode('full'), 'full')
  assert.equal(parseProxyMode('nonsense'), 'full')
})

test('parseProxyMode accepts the direct/off aliases', () => {
  for (const value of ['none', 'off', 'no', 'direct', 'disabled', ' NONE ']) {
    assert.equal(parseProxyMode(value), 'none', value)
  }
})

test('parseProxyMode accepts the assets aliases', () => {
  for (const value of ['assets', 'asset', 'partial', 'media-off', 'no-media']) {
    assert.equal(parseProxyMode(value), 'assets', value)
  }
})
