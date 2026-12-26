import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sign, verify } from './token.ts'

const secret = 'test-secret-that-is-long-enough'
const pass = { call: 'c1', sub: 'u1', name: 'Dr Okafor', video: true, exp: Math.floor(Date.now() / 1000) + 60 }

test('a signed pass verifies', () => {
  assert.deepEqual(verify(sign(pass, secret), secret), pass)
})

test('a pass signed with another secret is refused', () => {
  assert.equal(verify(sign(pass, 'other-secret'), secret), null)
})

test('a changed pass is refused', () => {
  const [, mac] = sign(pass, secret).split('.')
  const forged = Buffer.from(JSON.stringify({ ...pass, call: 'c2' })).toString('base64url')
  assert.equal(verify(`${forged}.${mac}`, secret), null)
})

test('an old pass is refused', () => {
  assert.equal(verify(sign({ ...pass, exp: 1 }, secret), secret), null)
})

test('garbage is refused', () => {
  for (const t of ['', 'a', 'a.b', 'a.b.c', '..']) assert.equal(verify(t, secret), null)
})
