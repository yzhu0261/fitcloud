import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchWithTimeout } from '../src/services/apiClient.js'

test('returns a successful fetch response', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  const expected = { ok: true }
  globalThis.fetch = async () => expected

  assert.equal(await fetchWithTimeout('/test'), expected)
})

test('turns a stalled request into a useful timeout error', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = (_, options) =>
    new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => {
        const error = new Error('aborted')
        error.name = 'AbortError'
        reject(error)
      })
    })

  await assert.rejects(
    fetchWithTimeout('/slow', { timeoutMs: 5 }),
    /request took too long/i,
  )
})

test('turns network failures into a useful connection error', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch')
  }

  await assert.rejects(fetchWithTimeout('/offline'), /service could not be reached/i)
})
