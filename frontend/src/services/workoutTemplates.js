import { getCurrentUser } from 'aws-amplify/auth'
import { createTemplateLibrary } from './templateLibrary.js'

const TEMPLATE_PREFIX = 'repvelta.workout-templates'
const MAX_TEMPLATES = 8

export const getWorkoutTemplateKey = async () => {
  const user = await getCurrentUser()
  const userId = user.userId || user.username

  if (!userId) throw new Error('The signed-in user could not be identified.')
  return `${TEMPLATE_PREFIX}:${userId}`
}

const normaliseTemplate = (template) => ({
  id: String(template.id || `custom-${Date.now()}`),
  title: String(template.title || '').trim().slice(0, 40),
  description: String(template.description || '').trim().slice(0, 100),
  exercises: Array.isArray(template.exercises)
    ? template.exercises
        .filter((item) => String(item.exercise || '').trim())
        .map((item) => ({
          muscleGroup: String(item.muscleGroup || 'other').trim().toLowerCase(),
          exercise: String(item.exercise || '').trim().slice(0, 80),
          sets: Math.max(1, Number(item.sets) || 1),
          reps: Math.max(1, Number(item.reps) || 1),
          weight: Math.max(0, Number(item.weight) || 0),
        }))
    : [],
})

const library = createTemplateLibrary({
  prefix: 'workout-templates',
  normalise: (templates) =>
    (Array.isArray(templates) ? templates : [])
      .map(normaliseTemplate)
      .filter((template) => template.title && template.exercises.length)
      .slice(0, MAX_TEMPLATES),
})

export const loadWorkoutTemplates = library.load
export const saveWorkoutTemplates = library.save
export const syncWorkoutTemplates = library.sync
export const clearCurrentUserWorkoutTemplates = async () =>
  library.clear(await getWorkoutTemplateKey())
