import test from 'node:test'
import assert from 'node:assert/strict'
import { installBrowserStorage } from './helpers/storage.js'
import { loadHydration, loadHydrationHistory, saveHydration } from '../src/services/hydration.js'

test('saves hydration per user and date', () => {
  installBrowserStorage()

  saveHydration('user-a', '2026-11-20', { intakeMl: 1250, goalMl: 2500 })

  assert.deepEqual(loadHydration('user-a', '2026-11-20'), {
    intakeMl: 1250,
    goalMl: 2500,
  })
  assert.deepEqual(loadHydration('user-b', '2026-11-20'), {
    intakeMl: 0,
    goalMl: 2000,
  })
})

test('normalises invalid hydration values and sorts history', () => {
  installBrowserStorage()

  saveHydration('user-a', '2026-11-21', { intakeMl: -10, goalMl: 20 })
  saveHydration('user-a', '2026-11-19', { intakeMl: 500, goalMl: 2000 })

  assert.deepEqual(loadHydrationHistory('user-a'), [
    { date: '2026-11-19', intakeMl: 500, goalMl: 2000 },
    { date: '2026-11-21', intakeMl: 0, goalMl: 2000 },
  ])
})
