import test from 'node:test'
import assert from 'node:assert/strict'
import { createTemplateLibrary } from '../src/services/templateLibrary.js'
import { installBrowserStorage } from './helpers/storage.js'

const key = 'templates:user-a'
const cloudKey = 'workout-templates#library'
const createLibrary = (api) =>
  createTemplateLibrary({
    prefix: 'workout-templates',
    normalise: (value) => Array.isArray(value) ? value : [],
  }, { enabled: () => true, ...api })

test('retries a failed deletion after reload without restoring the old cloud templates', async () => {
  const storage = installBrowserStorage()
  const staleTemplates = [{ id: 'old' }]
  storage.setItem(key, JSON.stringify(staleTemplates))
  const offline = createLibrary({
    save: async () => { throw new Error('Offline') },
  })
  offline.save(key, [])
  assert.deepEqual(await offline.sync(key), [])
  assert.equal(JSON.parse(storage.getItem(key)).pending, true)

  let remote = staleTemplates
  const online = createLibrary({
    load: async () => [{ key: cloudKey, value: remote }],
    save: async (savedKey, value, user) => {
      assert.equal(savedKey, cloudKey)
      assert.equal(user, 'user-a')
      remote = value
    },
  })
  assert.deepEqual(await online.sync(key), [])
  assert.deepEqual(remote, [])
  assert.deepEqual(JSON.parse(storage.getItem(key)), [])
})

test('a cloud read in flight cannot replace a newer local edit', async () => {
  installBrowserStorage()
  const readStarted = Promise.withResolvers()
  const cloudRead = Promise.withResolvers()
  const saved = Promise.withResolvers()
  const library = createLibrary({
    load: () => {
      readStarted.resolve()
      return cloudRead.promise
    },
    save: async (_, value) => saved.resolve(value),
  })
  const refreshing = library.sync(key)
  await readStarted.promise
  const latest = [{ id: 'local' }]
  library.save(key, latest)
  cloudRead.resolve([{ key: cloudKey, value: [{ id: 'stale' }] }])
  assert.deepEqual(await refreshing, latest)
  assert.deepEqual(await saved.promise, latest)
})

test('serialises uploads so an older save cannot finish after the newest save', async () => {
  const storage = installBrowserStorage()
  const firstStarted = Promise.withResolvers()
  const firstUpload = Promise.withResolvers()
  const uploads = []
  const library = createLibrary({
    save: async (_, value) => {
      uploads.push(value)
      if (uploads.length === 1) {
        firstStarted.resolve()
        await firstUpload.promise
      }
    },
    load: async () => [{ key: cloudKey, value: uploads.at(-1) }],
  })
  const first = [{ id: 'first' }]
  const latest = [{ id: 'latest' }]
  library.save(key, first)
  await firstStarted.promise
  library.save(key, latest)
  assert.deepEqual(uploads, [first])
  firstUpload.resolve()
  assert.deepEqual(await library.sync(key), latest)
  assert.deepEqual(uploads, [first, latest])
  assert.deepEqual(JSON.parse(storage.getItem(key)), latest)
})
