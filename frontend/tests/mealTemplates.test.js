import test from 'node:test'
import assert from 'node:assert/strict'
import { installBrowserStorage } from './helpers/storage.js'
import { loadMealTemplates, saveMealTemplates } from '../src/services/mealTemplates.js'

const template = (index) => ({
  id: `template-${index}`,
  title: ` Meal ${index} `,
  foods: [
    {
      foodName: ` Food ${index} `,
      calories: index * 100,
      protein: index * 10,
      carbs: index * 5,
      fat: -2,
    },
  ],
})

test('normalises and reloads meal templates', () => {
  installBrowserStorage()

  const saved = saveMealTemplates('templates:user-a', [template(1)])

  assert.equal(saved[0].title, 'Meal 1')
  assert.equal(saved[0].foods[0].foodName, 'Food 1')
  assert.equal(saved[0].foods[0].fat, 0)
  assert.deepEqual(loadMealTemplates('templates:user-a'), saved)
})

test('keeps no more than eight valid templates', () => {
  installBrowserStorage()

  const saved = saveMealTemplates(
    'templates:user-a',
    Array.from({ length: 10 }, (_, index) => template(index + 1)),
  )

  assert.equal(saved.length, 8)
  assert.equal(loadMealTemplates('templates:user-a').length, 8)
})
