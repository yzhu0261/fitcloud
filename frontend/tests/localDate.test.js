import test from 'node:test'
import assert from 'node:assert/strict'
import { shiftLocalDate, toLocalDate } from '../src/utils/localDate.js'

test('formats a local calendar date', () => {
  assert.equal(toLocalDate(new Date(2026, 10, 7, 12)), '2026-11-07')
})

test('moves across month and leap-year boundaries', () => {
  assert.equal(shiftLocalDate('2026-01-31', 1), '2026-02-01')
  assert.equal(shiftLocalDate('2024-02-28', 1), '2024-02-29')
  assert.equal(shiftLocalDate('2026-03-01', -1), '2026-02-28')
})

test('rejects malformed date values', () => {
  assert.equal(shiftLocalDate('', 1), '')
  assert.equal(shiftLocalDate('not-a-date', 1), '')
})
