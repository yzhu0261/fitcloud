import { getCurrentUser } from 'aws-amplify/auth'
import { createTemplateLibrary } from './templateLibrary.js'

const TEMPLATE_PREFIX = 'repvelta.meal-templates'
const MAX_TEMPLATES = 8

export const getMealTemplateKey = async () => {
  const user = await getCurrentUser()
  const userId = user.userId || user.username

  if (!userId) throw new Error('The signed-in user could not be identified.')
  return `${TEMPLATE_PREFIX}:${userId}`
}

const normaliseFood = (food) => ({
  foodName: String(food.foodName || '').trim().slice(0, 100),
  calories: Math.max(0, Number(food.calories) || 0),
  protein: Math.max(0, Number(food.protein) || 0),
  carbs: Math.max(0, Number(food.carbs) || 0),
  fat: Math.max(0, Number(food.fat) || 0),
})

const normaliseTemplate = (template) => ({
  id: String(template.id || `meal-${Date.now()}`),
  title: String(template.title || '').trim().slice(0, 40),
  foods: Array.isArray(template.foods)
    ? template.foods.map(normaliseFood).filter((food) => food.foodName)
    : [],
})

const library = createTemplateLibrary({
  prefix: 'meal-templates',
  normalise: (templates) =>
    (Array.isArray(templates) ? templates : [])
      .map(normaliseTemplate)
      .filter((template) => template.title && template.foods.length)
      .slice(0, MAX_TEMPLATES),
})

export const loadMealTemplates = library.load
export const saveMealTemplates = library.save
export const syncMealTemplates = library.sync
export const clearCurrentUserMealTemplates = async () =>
  library.clear(await getMealTemplateKey())
