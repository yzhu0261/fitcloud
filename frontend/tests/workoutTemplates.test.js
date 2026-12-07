import test from 'node:test'
import assert from 'node:assert/strict'
import { installBrowserStorage } from './helpers/storage.js'
import {
  loadWorkoutTemplates,
  saveWorkoutTemplates,
} from '../src/services/workoutTemplates.js'

const template = (index) => ({
  id: `template-${index}`,
  title: ` Session ${index} `,
  description: ` Plan ${index} `,
  exercises: [
    {
      muscleGroup: ' Chest ',
      exercise: ` Exercise ${index} `,
      sets: 0,
      reps: 10,
      weight: -5,
    },
  ],
})

test('normalises and reloads workout templates', () => {
  installBrowserStorage()

  const saved = saveWorkoutTemplates('templates:user-a', [template(1)])

  assert.equal(saved[0].title, 'Session 1')
  assert.equal(saved[0].description, 'Plan 1')
  assert.equal(saved[0].exercises[0].muscleGroup, 'chest')
  assert.equal(saved[0].exercises[0].sets, 1)
  assert.equal(saved[0].exercises[0].weight, 0)
  assert.deepEqual(loadWorkoutTemplates('templates:user-a'), saved)
})

test('keeps no more than eight valid workout templates', () => {
  installBrowserStorage()

  const saved = saveWorkoutTemplates(
    'templates:user-a',
    Array.from({ length: 10 }, (_, index) => template(index + 1)),
  )

  assert.equal(saved.length, 8)
  assert.equal(loadWorkoutTemplates('templates:user-a').length, 8)
})
