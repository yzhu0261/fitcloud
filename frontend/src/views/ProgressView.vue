<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { fetchAuthSession, getCurrentUser, signOut } from 'aws-amplify/auth'
import { RouterLink, useRouter } from 'vue-router'
import UserProfileBadge from '../components/UserProfileBadge.vue'
import BrandMark from '../components/BrandMark.vue'
import AppNavigation from '../components/AppNavigation.vue'
import { loadBodyProgress } from '../services/bodyMetrics'
import { syncHydrationHistory } from '../services/hydration'
import { API_BASE_URL } from '../config/appConfig'
import { fetchWithTimeout } from '../services/apiClient'

const API_URL = API_BASE_URL

const router = useRouter()
const workouts = ref([])
const nutrition = ref([])
const bodyMetrics = ref([])
const hydrationHistory = ref([])
const targetWeightKg = ref(null)
const isLoading = ref(true)
const loadError = ref('')
const loadWarnings = ref([])
const showAllWorkouts = ref(false)
const showAllNutrition = ref(false)
const selectedRange = ref('30')
const selectedExercise = ref('')

const PREVIEW_LIMIT = 10
const RANGE_OPTIONS = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: 'all', label: 'All time' },
]

const numberValue = (value) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const formatDate = (date) => {
  if (!date) return 'Date unavailable'

  const parsed = new Date(`${date}T00:00:00`)

  return Number.isNaN(parsed.getTime())
    ? date
    : new Intl.DateTimeFormat('en-AU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(parsed)
}

const rangeStartDate = computed(() => {
  if (selectedRange.value === 'all') return ''

  const start = new Date()
  start.setDate(start.getDate() - (Number(selectedRange.value) - 1))
  return toLocalDate(start)
})

const rangeLabel = computed(
  () => RANGE_OPTIONS.find((option) => option.value === selectedRange.value)?.label || '30 days',
)

const workoutsInRange = computed(() =>
  workouts.value.filter((workout) => !rangeStartDate.value || workout.date >= rangeStartDate.value),
)

const nutritionInRange = computed(() =>
  nutrition.value.filter((record) => !rangeStartDate.value || record.date >= rangeStartDate.value),
)

const bodyRecordsInRange = computed(() =>
  bodyMetrics.value.filter(
    (record) => !rangeStartDate.value || record.date >= rangeStartDate.value,
  ),
)

const hydrationInRange = computed(() =>
  hydrationHistory.value.filter(
    (record) =>
      record.intakeMl > 0 && (!rangeStartDate.value || record.date >= rangeStartDate.value),
  ),
)

const bodyMetricsInRange = computed(() =>
  bodyRecordsInRange.value.filter((record) => Number.isFinite(Number(record.weightKg))),
)

const bodyWeightTrend = computed(() =>
  [...bodyMetricsInRange.value]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(-12),
)

const latestBodyWeight = computed(() => bodyWeightTrend.value.at(-1)?.weightKg ?? null)
const bodyWeightChange = computed(() => {
  if (bodyWeightTrend.value.length < 2) return null
  return (
    Number(bodyWeightTrend.value.at(-1).weightKg) - Number(bodyWeightTrend.value[0].weightKg)
  )
})
const bodyGoalDistance = computed(() => {
  if (latestBodyWeight.value === null || targetWeightKg.value === null) return null
  return Number(latestBodyWeight.value) - Number(targetWeightKg.value)
})
const bodyTrendMinimum = computed(() =>
  Math.min(...bodyWeightTrend.value.map((record) => Number(record.weightKg))),
)
const bodyTrendMaximum = computed(() =>
  Math.max(...bodyWeightTrend.value.map((record) => Number(record.weightKg))),
)
const bodyBarHeight = (weight) => {
  if (bodyTrendMaximum.value === bodyTrendMinimum.value) return '70%'
  const ratio =
    (Number(weight) - bodyTrendMinimum.value) /
    (bodyTrendMaximum.value - bodyTrendMinimum.value)
  return `${Math.round(28 + ratio * 72)}%`
}

const activityCalendarDays = computed(() => {
  const today = new Date(`${toLocalDate(new Date())}T00:00:00`)

  return Array.from({ length: 28 }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() - (27 - index))
    const dateKey = toLocalDate(date)
    const workoutCount = workouts.value.filter((item) => item.date === dateKey).length
    const nutritionCount = nutrition.value.filter((item) => item.date === dateKey).length
    const measurementCount = bodyMetrics.value.filter((item) => item.date === dateKey).length
    const hydrationRecord = hydrationHistory.value.find((item) => item.date === dateKey)
    const hydrationMl = hydrationRecord?.intakeMl ?? 0
    const score =
      Number(workoutCount > 0) +
      Number(nutritionCount > 0) +
      Number(measurementCount > 0) +
      Number(hydrationMl > 0)

    return {
      date: dateKey,
      day: date.getDate(),
      weekday: new Intl.DateTimeFormat('en-AU', { weekday: 'short' }).format(date),
      workoutCount,
      nutritionCount,
      measurementCount,
      hydrationMl,
      score,
    }
  })
})

const activeCalendarDays = computed(
  () => activityCalendarDays.value.filter((day) => day.score > 0).length,
)
const completeCalendarDays = computed(
  () => activityCalendarDays.value.filter((day) => day.score === 4).length,
)
const calendarConsistency = computed(() =>
  Math.round((activeCalendarDays.value / activityCalendarDays.value.length) * 100),
)

const previousRange = computed(() => {
  if (selectedRange.value === 'all') return null

  const days = Number(selectedRange.value)
  const today = new Date(`${toLocalDate(new Date())}T00:00:00`)
  const end = new Date(today)
  end.setDate(today.getDate() - days)
  const start = new Date(end)
  start.setDate(end.getDate() - (days - 1))

  return { start: toLocalDate(start), end: toLocalDate(end) }
})

const previousWorkouts = computed(() => {
  if (!previousRange.value) return []

  return workouts.value.filter(
    (workout) =>
      workout.date >= previousRange.value.start && workout.date <= previousRange.value.end,
  )
})

const previousNutrition = computed(() => {
  if (!previousRange.value) return []

  return nutrition.value.filter(
    (record) => record.date >= previousRange.value.start && record.date <= previousRange.value.end,
  )
})

const sortedWorkouts = computed(() => {
  return [...workoutsInRange.value].sort((a, b) =>
    String(b.date ?? '').localeCompare(String(a.date ?? '')),
  )
})

const sortedNutrition = computed(() => {
  return [...nutritionInRange.value].sort((a, b) =>
    String(b.date ?? '').localeCompare(String(a.date ?? '')),
  )
})

const totalExercises = computed(() => {
  return workoutsInRange.value.reduce(
    (total, workout) => total + (workout.exercises?.length ?? 0),
    0,
  )
})

const muscleGroupColours = {
  chest: '#ef6a4c',
  back: '#4f86e8',
  legs: '#9b51e0',
  shoulders: '#e0a11d',
  arms: '#22a897',
  core: '#7da23a',
  other: '#7d8b94',
}

const muscleGroupBreakdown = computed(() => {
  const groups = workoutsInRange.value.reduce((result, workout) => {
    for (const exercise of workout.exercises ?? []) {
      const group = String(exercise.muscleGroup || 'other').trim().toLowerCase()
      result[group] = (result[group] || 0) + 1
    }

    return result
  }, {})
  const total = Object.values(groups).reduce((sum, count) => sum + count, 0)

  return Object.entries(groups)
    .map(([name, count]) => ({
      name,
      count,
      percentage: total ? Math.round((count / total) * 100) : 0,
      colour: muscleGroupColours[name] || muscleGroupColours.other,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
})

const formatMuscleGroup = (group) =>
  group
    .split(/[-_\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')

const personalBests = computed(() => {
  const records = new Map()

  for (const workout of workoutsInRange.value) {
    for (const exercise of workout.exercises ?? []) {
      const name = String(exercise.exercise || '').trim()
      const weight = numberValue(exercise.weight)

      if (!name || weight <= 0) continue

      const key = name.toLowerCase()
      const candidate = {
        name,
        weight,
        reps: numberValue(exercise.reps),
        sets: numberValue(exercise.sets),
        date: workout.date,
      }
      const current = records.get(key)

      if (
        !current ||
        candidate.weight > current.weight ||
        (candidate.weight === current.weight && candidate.reps > current.reps)
      ) {
        records.set(key, candidate)
      }
    }
  }

  return [...records.values()]
    .sort((a, b) => b.weight - a.weight || b.reps - a.reps || a.name.localeCompare(b.name))
    .slice(0, 5)
})

const exerciseOptions = computed(() => {
  const names = new Map()

  for (const workout of workoutsInRange.value) {
    for (const exercise of workout.exercises ?? []) {
      const name = String(exercise.exercise || '').trim()
      if (name && numberValue(exercise.weight) > 0) names.set(name.toLowerCase(), name)
    }
  }

  return [...names.values()].sort((a, b) => a.localeCompare(b))
})

const activeExerciseName = computed(() => {
  if (exerciseOptions.value.includes(selectedExercise.value)) return selectedExercise.value
  return exerciseOptions.value[0] || ''
})

const exerciseProgression = computed(() => {
  if (!activeExerciseName.value) return []

  const recordsByDate = new Map()

  for (const workout of workoutsInRange.value) {
    for (const exercise of workout.exercises ?? []) {
      const name = String(exercise.exercise || '').trim()
      const weight = numberValue(exercise.weight)

      if (name.toLowerCase() !== activeExerciseName.value.toLowerCase() || weight <= 0) continue

      const candidate = {
        date: workout.date,
        weight,
        reps: numberValue(exercise.reps),
      }
      const current = recordsByDate.get(workout.date)

      if (!current || candidate.weight > current.weight) {
        recordsByDate.set(workout.date, candidate)
      }
    }
  }

  return [...recordsByDate.values()]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(-12)
})

const exerciseProgressionMaximum = computed(() =>
  Math.max(1, ...exerciseProgression.value.map((record) => record.weight)),
)

const exerciseProgressionSummary = computed(() => {
  if (!exerciseProgression.value.length) return null

  const first = exerciseProgression.value[0]
  const latest = exerciseProgression.value.at(-1)

  return {
    first,
    latest,
    change: latest.weight - first.weight,
  }
})

const trainingStreak = computed(() => {
  const dates = [...new Set(workoutsInRange.value.map((workout) => workout.date).filter(Boolean))]
    .map((date) => new Date(`${date}T00:00:00`))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((a, b) => a - b)

  if (dates.length === 0) return { current: 0, longest: 0, latest: '' }

  let longest = 1
  let running = 1

  for (let index = 1; index < dates.length; index += 1) {
    const difference = Math.round((dates[index] - dates[index - 1]) / 86400000)

    if (difference === 1) {
      running += 1
      longest = Math.max(longest, running)
    } else if (difference > 1) {
      running = 1
    }
  }

  const today = new Date(`${toLocalDate(new Date())}T00:00:00`)
  const latestDate = dates.at(-1)
  const daysSinceLatestWorkout = Math.round((today - latestDate) / 86400000)

  return {
    current: daysSinceLatestWorkout >= 0 && daysSinceLatestWorkout <= 1 ? running : 0,
    longest,
    latest: toLocalDate(latestDate),
  }
})

const calculateTrainingVolume = (workoutRecords) =>
  workoutRecords.reduce((workoutTotal, workout) => {
    return (
      workoutTotal +
      (workout.exercises ?? []).reduce((exerciseTotal, exercise) => {
        return (
          exerciseTotal +
          numberValue(exercise.sets) *
            numberValue(exercise.reps) *
            numberValue(exercise.weight)
        )
      }, 0)
    )
  }, 0)

const trainingVolumeValue = computed(() => calculateTrainingVolume(workoutsInRange.value))

const totalVolume = computed(() => {
  return new Intl.NumberFormat('en-AU', { maximumFractionDigits: 0 }).format(
    trainingVolumeValue.value,
  )
})

const previousTotalExercises = computed(() => {
  return previousWorkouts.value.reduce(
    (total, workout) => total + (workout.exercises?.length ?? 0),
    0,
  )
})

const previousTrainingVolume = computed(() => calculateTrainingVolume(previousWorkouts.value))

const calculateAverageCalories = (nutritionRecords) => {
  if (nutritionRecords.length === 0) return 0

  const calories = nutritionRecords.reduce(
    (total, record) => total + nutritionTotals(record).calories,
    0,
  )

  return Math.round(calories / nutritionRecords.length)
}

const metricComparison = (current, previous) => {
  if (current === previous) return { direction: 'flat', label: 'No change' }
  if (previous === 0) return { direction: 'up', label: 'New this period' }

  const percentage = Math.round((Math.abs(current - previous) / previous) * 100)

  return {
    direction: current > previous ? 'up' : 'down',
    label: `${current > previous ? '↑' : '↓'} ${percentage}% vs previous`,
  }
}

const summaryComparisons = computed(() => {
  if (!previousRange.value) return null

  return {
    workouts: metricComparison(workoutsInRange.value.length, previousWorkouts.value.length),
    exercises: metricComparison(totalExercises.value, previousTotalExercises.value),
    volume: metricComparison(trainingVolumeValue.value, previousTrainingVolume.value),
    calories: metricComparison(
      averageCalories.value,
      calculateAverageCalories(previousNutrition.value),
    ),
  }
})

const nutritionTotals = (record) => {
  return (record.foods ?? []).reduce(
    (totals, food) => ({
      calories: totals.calories + numberValue(food.calories),
      protein: totals.protein + numberValue(food.protein),
      carbs: totals.carbs + numberValue(food.carbs),
      fat: totals.fat + numberValue(food.fat),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

const averageCalories = computed(() => {
  return calculateAverageCalories(nutritionInRange.value)
})

const averageHydration = computed(() => {
  if (!hydrationInRange.value.length) return 0

  return Math.round(
    hydrationInRange.value.reduce((total, record) => total + record.intakeMl, 0) /
      hydrationInRange.value.length,
  )
})

const hydrationGoalDays = computed(
  () =>
    hydrationInRange.value.filter(
      (record) => record.intakeMl > 0 && record.intakeMl >= record.goalMl,
    ).length,
)

const displayedWorkouts = computed(() => {
  return showAllWorkouts.value
    ? sortedWorkouts.value
    : sortedWorkouts.value.slice(0, PREVIEW_LIMIT)
})

const displayedNutrition = computed(() => {
  return showAllNutrition.value
    ? sortedNutrition.value
    : sortedNutrition.value.slice(0, PREVIEW_LIMIT)
})

const toLocalDate = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const selectedCalendarDate = ref(toLocalDate(new Date()))
const selectedCalendarDay = computed(() =>
  activityCalendarDays.value.find((day) => day.date === selectedCalendarDate.value),
)

const trendBuckets = computed(() => {
  const today = new Date(`${toLocalDate(new Date())}T00:00:00`)
  const recordedDates = [
    ...workouts.value,
    ...nutrition.value,
    ...bodyMetrics.value,
    ...hydrationHistory.value,
  ]
    .map((record) => new Date(`${record.date}T00:00:00`))
    .filter((date) => !Number.isNaN(date.getTime()) && date <= today)
    .sort((a, b) => a - b)
  const defaultStart = new Date(today)
  defaultStart.setDate(today.getDate() - 6)
  const start = rangeStartDate.value
    ? new Date(`${rangeStartDate.value}T00:00:00`)
    : (recordedDates[0] ?? defaultStart)
  const totalDays = Math.max(1, Math.round((today - start) / 86400000) + 1)
  const targetBuckets =
    selectedRange.value === '7'
      ? 7
      : selectedRange.value === '30'
        ? 6
        : selectedRange.value === '90'
          ? 9
          : Math.min(10, totalDays)
  const bucketSize = Math.max(1, Math.ceil(totalDays / targetBuckets))
  const buckets = []

  for (let offset = 0; offset < totalDays; offset += bucketSize) {
    const bucketStart = new Date(start)
    bucketStart.setDate(start.getDate() + offset)
    const bucketEnd = new Date(bucketStart)
    bucketEnd.setDate(bucketStart.getDate() + bucketSize - 1)

    if (bucketEnd > today) bucketEnd.setTime(today.getTime())

    buckets.push({
      start: toLocalDate(bucketStart),
      end: toLocalDate(bucketEnd),
      label:
        bucketSize === 1
          ? new Intl.DateTimeFormat('en-AU', { weekday: 'short' }).format(bucketStart)
          : new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short' }).format(bucketStart),
    })
  }

  return buckets
})

const trainingTrend = computed(() =>
  trendBuckets.value.map((bucket) => ({
    ...bucket,
    value: workoutsInRange.value.filter(
      (workout) => workout.date >= bucket.start && workout.date <= bucket.end,
    ).length,
  })),
)

const calorieTrend = computed(() =>
  trendBuckets.value.map((bucket) => ({
    ...bucket,
    value: nutritionInRange.value
      .filter((record) => record.date >= bucket.start && record.date <= bucket.end)
      .reduce((total, record) => total + nutritionTotals(record).calories, 0),
  })),
)

const hydrationTrend = computed(() =>
  trendBuckets.value.map((bucket) => {
    const records = hydrationInRange.value.filter(
      (record) => record.date >= bucket.start && record.date <= bucket.end,
    )

    return {
      ...bucket,
      value: records.length
        ? Math.round(
            records.reduce((total, record) => total + record.intakeMl, 0) / records.length,
          )
        : 0,
    }
  }),
)

const trainingTrendMaximum = computed(() =>
  Math.max(1, ...trainingTrend.value.map((day) => day.value)),
)

const calorieTrendMaximum = computed(() =>
  Math.max(1, ...calorieTrend.value.map((day) => day.value)),
)

const hydrationTrendMaximum = computed(() =>
  Math.max(1, ...hydrationTrend.value.map((day) => day.value)),
)

const barHeight = (value, maximum) =>
  `${value === 0 ? 4 : Math.max(12, Math.round((value / maximum) * 100))}%`

const selectRange = (range) => {
  selectedRange.value = range
  showAllWorkouts.value = false
  showAllNutrition.value = false
}

const escapeCsvCell = (value) => {
  const text = String(value ?? '')
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

const downloadCsv = (filename, headers, rows) => {
  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const downloadUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = downloadUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(downloadUrl)
}

const exportWorkouts = () => {
  const rows = sortedWorkouts.value.flatMap((workout) =>
    (workout.exercises ?? []).map((exercise) => {
      const sets = numberValue(exercise.sets)
      const reps = numberValue(exercise.reps)
      const weight = numberValue(exercise.weight)

      return [
        workout.date,
        exercise.exercise,
        exercise.muscleGroup,
        sets,
        reps,
        weight,
        sets * reps * weight,
      ]
    }),
  )

  downloadCsv(
    `repvelta-workouts-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Date', 'Exercise', 'Muscle group', 'Sets', 'Reps', 'Weight (kg)', 'Volume (kg)'],
    rows,
  )
}

const exportNutrition = () => {
  const rows = sortedNutrition.value.flatMap((record) =>
    (record.foods ?? []).map((food) => [
      record.date,
      food.foodName,
      numberValue(food.calories),
      numberValue(food.protein),
      numberValue(food.carbs),
      numberValue(food.fat),
    ]),
  )

  downloadCsv(
    `repvelta-nutrition-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Date', 'Food', 'Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)'],
    rows,
  )
}

const hasReportData = computed(
  () =>
    workoutsInRange.value.length > 0 ||
    nutritionInRange.value.length > 0 ||
    bodyRecordsInRange.value.length > 0 ||
    hydrationInRange.value.length > 0,
)

const exportFullReport = () => {
  const dates = [
    ...workoutsInRange.value.map((item) => item.date),
    ...nutritionInRange.value.map((item) => item.date),
    ...bodyRecordsInRange.value.map((item) => item.date),
    ...hydrationInRange.value.map((item) => item.date),
  ]
  const rows = [...new Set(dates.filter(Boolean))]
    .sort((a, b) => String(a).localeCompare(String(b)))
    .map((date) => {
      const dayWorkouts = workoutsInRange.value.filter((item) => item.date === date)
      const dayNutrition = nutritionInRange.value.filter((item) => item.date === date)
      const dayBodyRecords = bodyRecordsInRange.value.filter((item) => item.date === date)
      const dayExercises = dayWorkouts.reduce(
        (total, workout) => total + (workout.exercises?.length ?? 0),
        0,
      )
      const dayVolume = calculateTrainingVolume(dayWorkouts)
      const dayNutritionTotals = dayNutrition.reduce(
        (totals, record) => {
          const recordTotals = nutritionTotals(record)
          return {
            calories: totals.calories + recordTotals.calories,
            protein: totals.protein + recordTotals.protein,
            carbs: totals.carbs + recordTotals.carbs,
            fat: totals.fat + recordTotals.fat,
          }
        },
        { calories: 0, protein: 0, carbs: 0, fat: 0 },
      )
      const latestBodyRecord = [...dayBodyRecords]
        .sort((a, b) =>
          String(a.updatedAt || a.createdAt || '').localeCompare(
            String(b.updatedAt || b.createdAt || ''),
          ),
        )
        .at(-1) ?? {}
      const dayHydration = hydrationInRange.value.find((item) => item.date === date)

      return [
        date,
        dayWorkouts.length,
        dayExercises,
        dayVolume,
        dayNutritionTotals.calories,
        dayNutritionTotals.protein,
        dayNutritionTotals.carbs,
        dayNutritionTotals.fat,
        latestBodyRecord.weightKg,
        latestBodyRecord.bodyFatPercent,
        latestBodyRecord.waistCm,
        latestBodyRecord.note,
        dayHydration?.intakeMl,
        dayHydration?.goalMl,
      ]
    })

  downloadCsv(
    `repvelta-progress-report-${new Date().toISOString().slice(0, 10)}.csv`,
    [
      'Date',
      'Workouts',
      'Exercises',
      'Training volume (kg)',
      'Calories (kcal)',
      'Protein (g)',
      'Carbs (g)',
      'Fat (g)',
      'Weight (kg)',
      'Body fat (%)',
      'Waist (cm)',
      'Body note',
      'Water intake (ml)',
      'Water goal (ml)',
    ],
    rows,
  )
}

const printProgressReport = async () => {
  const previousWorkoutState = showAllWorkouts.value
  const previousNutritionState = showAllNutrition.value
  showAllWorkouts.value = true
  showAllNutrition.value = true
  await nextTick()

  const restorePreviewState = () => {
    showAllWorkouts.value = previousWorkoutState
    showAllNutrition.value = previousNutritionState
  }

  window.addEventListener('afterprint', restorePreviewState, { once: true })
  window.print()
}

const loadProgress = async () => {
  isLoading.value = true
  loadError.value = ''
  loadWarnings.value = []
  workouts.value = []
  nutrition.value = []
  bodyMetrics.value = []
  hydrationHistory.value = []
  targetWeightKg.value = null

  try {
    const session = await fetchAuthSession()
    const idToken = session.tokens?.idToken?.toString()

    if (!idToken) {
      throw new Error('Your session has expired. Please sign in again.')
    }

    const currentUser = await getCurrentUser()
    hydrationHistory.value = await syncHydrationHistory(currentUser.username)

    const [workoutRequest, nutritionRequest, bodyRequest] = await Promise.allSettled([
      fetchWithTimeout(`${API_URL}/workouts`, {
        headers: { Authorization: `Bearer ${idToken}` },
      }),
      fetchWithTimeout(`${API_URL}/nutrition`, {
        headers: { Authorization: `Bearer ${idToken}` },
      }),
      loadBodyProgress().catch(() => null),
    ])
    let loadedSources = 0

    if (workoutRequest.status === 'fulfilled' && workoutRequest.value.ok) {
      const workoutResult = await workoutRequest.value.json()
      workouts.value = Array.isArray(workoutResult)
        ? workoutResult
        : (workoutResult.workouts ?? [])
      loadedSources += 1
    } else {
      loadWarnings.value.push('Workout progress could not be loaded.')
    }

    if (nutritionRequest.status === 'fulfilled' && nutritionRequest.value.ok) {
      const nutritionResult = await nutritionRequest.value.json()
      nutrition.value = Array.isArray(nutritionResult)
        ? nutritionResult
        : (nutritionResult.nutrition ?? [])
      loadedSources += 1
    } else {
      loadWarnings.value.push('Nutrition progress could not be loaded.')
    }

    const bodyResult = bodyRequest.status === 'fulfilled' ? bodyRequest.value : null
    if (bodyResult) {
      bodyMetrics.value = bodyResult.metrics ?? []
      targetWeightKg.value = bodyResult.goal?.targetWeightKg ?? null
      loadedSources += 1
    } else {
      loadWarnings.value.push('Body progress could not be loaded.')
    }

    if (loadedSources === 0) {
      throw new Error('We could not load your progress data.')
    }
  } catch (error) {
    loadError.value = error.message || 'Something went wrong while loading progress.'
  } finally {
    isLoading.value = false
  }
}

const handleLogout = async () => {
  await signOut()
  router.push('/login')
}

onMounted(loadProgress)
</script>

<template>
  <main class="app-shell">
    <aside class="sidebar">
      <div>
        <div class="brand">
          <BrandMark />
          <span>RepVelta</span>
        </div>

        <AppNavigation />
      </div>

      <div>
        <div class="sidebar-card">
          <div class="sidebar-card-icon">✦</div>
          <h3>Train.<br />Track.<br />Improve.</h3>
          <p>Your saved activity turns consistency into visible progress.</p>
        </div>
        <button type="button" class="logout-button" @click="handleLogout">Logout</button>
      </div>
    </aside>

    <section class="main-content">
      <header class="topbar">
        <div>
          <p class="eyebrow">YOUR JOURNEY</p>
          <h1>Progress</h1>
          <p>See how your training, nutrition, hydration, and body data are building over time.</p>
        </div>
        <div class="topbar-actions">
          <div class="export-actions" aria-label="Export progress data">
            <button type="button" class="full-report-button" :disabled="!hasReportData" @click="exportFullReport">Export full report</button>
            <button type="button" :disabled="!hasReportData" @click="printProgressReport">Print / Save PDF</button>
            <button type="button" :disabled="workoutsInRange.length === 0" @click="exportWorkouts">Export workouts</button>
            <button type="button" :disabled="nutritionInRange.length === 0" @click="exportNutrition">Export nutrition</button>
          </div>
          <UserProfileBadge />
        </div>
      </header>

      <div v-if="isLoading" class="state-card">
        <div class="spinner"></div>
        <p>Loading your progress...</p>
      </div>

      <div v-else-if="loadError" class="state-card error-state">
        <strong>Progress could not be loaded</strong>
        <p>{{ loadError }}</p>
        <button type="button" class="retry-button" @click="loadProgress">Try again</button>
      </div>

      <template v-else>
        <div v-if="loadWarnings.length" class="partial-warning" role="status">
          <strong>Some progress data is temporarily unavailable</strong>
          <p v-for="warning in loadWarnings" :key="warning">{{ warning }}</p>
          <button type="button" @click="loadProgress">Try again</button>
        </div>

        <section class="period-toolbar" aria-label="Progress time range">
          <div>
            <p class="eyebrow">REPORTING PERIOD</p>
            <strong>{{ rangeLabel }}</strong>
          </div>
          <div class="period-options" role="group" aria-label="Choose progress time range">
            <button
              v-for="option in RANGE_OPTIONS"
              :key="option.value"
              type="button"
              :class="{ active: selectedRange === option.value }"
              :aria-pressed="selectedRange === option.value"
              @click="selectRange(option.value)"
            >
              {{ option.label }}
            </button>
          </div>
        </section>

        <section class="summary-grid">
          <article class="summary-card blue-card">
            <p>Total Workouts</p><strong>{{ workoutsInRange.length }}</strong><span>sessions completed</span>
            <small
              v-if="summaryComparisons"
              class="metric-comparison"
              :class="summaryComparisons.workouts.direction"
            >
              {{ summaryComparisons.workouts.label }}
            </small>
          </article>
          <article class="summary-card yellow-card">
            <p>Total Exercises</p><strong>{{ totalExercises }}</strong><span>movements recorded</span>
            <small
              v-if="summaryComparisons"
              class="metric-comparison"
              :class="summaryComparisons.exercises.direction"
            >
              {{ summaryComparisons.exercises.label }}
            </small>
          </article>
          <article class="summary-card lime-card">
            <p>Training Volume</p><strong>{{ totalVolume }}</strong><span>kg lifted in total</span>
            <small
              v-if="summaryComparisons"
              class="metric-comparison"
              :class="summaryComparisons.volume.direction"
            >
              {{ summaryComparisons.volume.label }}
            </small>
          </article>
          <article class="summary-card pink-card">
            <p>Average Calories</p><strong>{{ averageCalories }}</strong><span>kcal per saved day</span>
            <small
              v-if="summaryComparisons"
              class="metric-comparison"
              :class="summaryComparisons.calories.direction"
            >
              {{ summaryComparisons.calories.label }}
            </small>
          </article>
        </section>

        <section class="trend-grid" :aria-label="`${rangeLabel} progress trends`">
          <article class="trend-card">
            <div class="trend-heading">
              <div><p class="eyebrow">{{ rangeLabel.toUpperCase() }}</p><h2>Training activity</h2></div>
              <span>{{ trainingTrend.reduce((total, day) => total + day.value, 0) }} sessions</span>
            </div>
            <div class="bar-chart" :style="{ '--bar-count': trainingTrend.length }" role="img" :aria-label="`Training sessions saved during the selected ${rangeLabel.toLowerCase()} period`">
              <div v-for="day in trainingTrend" :key="day.start" class="bar-column" :title="`${formatDate(day.start)} to ${formatDate(day.end)}: ${day.value} session${day.value === 1 ? '' : 's'}`">
                <strong>{{ day.value }}</strong>
                <div class="bar-track"><span class="training-bar" :style="{ height: barHeight(day.value, trainingTrendMaximum) }"></span></div>
                <small>{{ day.label }}</small>
              </div>
            </div>
          </article>

          <article class="trend-card">
            <div class="trend-heading">
              <div><p class="eyebrow">{{ rangeLabel.toUpperCase() }}</p><h2>Calories logged</h2></div>
              <span>Period totals</span>
            </div>
            <div class="bar-chart" :style="{ '--bar-count': calorieTrend.length }" role="img" :aria-label="`Calories logged during the selected ${rangeLabel.toLowerCase()} period`">
              <div v-for="day in calorieTrend" :key="day.start" class="bar-column" :title="`${formatDate(day.start)} to ${formatDate(day.end)}: ${day.value} kcal`">
                <strong>{{ day.value.toLocaleString('en-AU') }}</strong>
                <div class="bar-track"><span class="calorie-bar" :style="{ height: barHeight(day.value, calorieTrendMaximum) }"></span></div>
                <small>{{ day.label }}</small>
              </div>
            </div>
          </article>

          <article class="trend-card hydration-trend-card">
            <div class="trend-heading hydration-trend-heading">
              <div>
                <p class="eyebrow">{{ rangeLabel.toUpperCase() }}</p>
                <h2>Hydration consistency</h2>
                <p>Average recorded water intake for each part of the selected period.</p>
              </div>
              <RouterLink to="/nutrition">Track water →</RouterLink>
            </div>

            <div v-if="hydrationInRange.length" class="hydration-trend-layout">
              <div class="hydration-stats">
                <article>
                  <span>Daily average</span>
                  <strong>{{ averageHydration.toLocaleString('en-AU') }} ml</strong>
                </article>
                <article>
                  <span>Days recorded</span>
                  <strong>{{ hydrationInRange.length }}</strong>
                </article>
                <article>
                  <span>Goal reached</span>
                  <strong>{{ hydrationGoalDays }} days</strong>
                </article>
              </div>

              <div
                class="bar-chart hydration-chart"
                :style="{ '--bar-count': hydrationTrend.length }"
                role="img"
                :aria-label="`Average water intake during the selected ${rangeLabel.toLowerCase()} period`"
              >
                <div
                  v-for="day in hydrationTrend"
                  :key="day.start"
                  class="bar-column"
                  :title="`${formatDate(day.start)} to ${formatDate(day.end)}: ${day.value.toLocaleString('en-AU')} ml average`"
                >
                  <strong>{{ day.value.toLocaleString('en-AU') }}</strong>
                  <div class="bar-track">
                    <span
                      class="hydration-bar"
                      :style="{ height: barHeight(day.value, hydrationTrendMaximum) }"
                    ></span>
                  </div>
                  <small>{{ day.label }}</small>
                </div>
              </div>
            </div>

            <div v-else class="balance-empty hydration-empty">
              No water intake was recorded during this period.
              <RouterLink to="/nutrition">Start tracking water</RouterLink>
            </div>
          </article>
        </section>

        <section class="body-overview-card" aria-labelledby="body-progress-heading">
          <div class="body-overview-heading">
            <div>
              <p class="eyebrow">BODY PROGRESS</p>
              <h2 id="body-progress-heading">Weight trend</h2>
              <p>Your recorded weight changes during the selected reporting period.</p>
            </div>
            <RouterLink to="/body">View body metrics →</RouterLink>
          </div>

          <template v-if="bodyWeightTrend.length">
            <div class="body-overview-grid">
              <div class="body-overview-stats">
                <article>
                  <span>Latest weight</span>
                  <strong>{{ Number(latestBodyWeight).toFixed(1) }} kg</strong>
                </article>
                <article>
                  <span>Period change</span>
                  <strong v-if="bodyWeightChange !== null">
                    {{ bodyWeightChange > 0 ? '+' : '' }}{{ bodyWeightChange.toFixed(1) }} kg
                  </strong>
                  <strong v-else>Need 2 entries</strong>
                </article>
                <article>
                  <span>Target distance</span>
                  <strong v-if="bodyGoalDistance !== null">
                    {{ Math.abs(bodyGoalDistance).toFixed(1) }} kg {{ bodyGoalDistance > 0 ? 'above' : bodyGoalDistance < 0 ? 'below' : 'at target' }}
                  </strong>
                  <strong v-else>No target set</strong>
                </article>
              </div>

              <div
                class="body-mini-chart"
                :style="{ '--body-count': bodyWeightTrend.length }"
                role="img"
                :aria-label="`Weight trend with ${bodyWeightTrend.length} entries during the selected ${rangeLabel.toLowerCase()} period`"
              >
                <div v-for="record in bodyWeightTrend" :key="record.metricId" class="body-mini-column" :title="`${formatDate(record.date)}: ${record.weightKg} kg`">
                  <strong>{{ record.weightKg }}</strong>
                  <div><span :style="{ height: bodyBarHeight(record.weightKg) }"></span></div>
                  <small>{{ formatDate(record.date).replace(/ \d{4}$/, '') }}</small>
                </div>
              </div>
            </div>
          </template>

          <div v-else class="balance-empty body-empty">
            No weight entries were recorded during this period. <RouterLink to="/body">Add a measurement</RouterLink>
          </div>
        </section>

        <section class="consistency-card" aria-labelledby="consistency-heading">
          <div class="consistency-heading">
            <div>
              <p class="eyebrow">LAST 28 DAYS</p>
              <h2 id="consistency-heading">Activity consistency</h2>
              <p>Each square becomes stronger when you save training, nutrition, hydration, or body data that day.</p>
            </div>
            <div class="consistency-summary">
              <div><strong>{{ activeCalendarDays }}</strong><span>active days</span></div>
              <div><strong>{{ calendarConsistency }}%</strong><span>consistency</span></div>
              <div><strong>{{ completeCalendarDays }}</strong><span>complete days</span></div>
            </div>
          </div>

          <div class="calendar-weekdays" aria-hidden="true">
            <span v-for="day in activityCalendarDays.slice(0, 7)" :key="day.date">{{ day.weekday }}</span>
          </div>
          <div class="activity-calendar" role="img" :aria-label="`${activeCalendarDays} active days during the last 28 days`">
            <button
              v-for="day in activityCalendarDays"
              :key="day.date"
              type="button"
              class="activity-day"
              :class="[`activity-level-${day.score}`, { selected: selectedCalendarDate === day.date }]"
              :title="`${formatDate(day.date)}: ${day.workoutCount} workout, ${day.nutritionCount} nutrition record, ${day.hydrationMl} ml water, ${day.measurementCount} body measurement`"
              :aria-label="`View activity for ${formatDate(day.date)}`"
              :aria-pressed="selectedCalendarDate === day.date"
              @click="selectedCalendarDate = day.date"
            >
              <span>{{ day.day }}</span>
              <small>{{ day.score }}/4</small>
            </button>
          </div>
          <div v-if="selectedCalendarDay" class="activity-day-detail" aria-live="polite">
            <div>
              <span>SELECTED DAY</span>
              <strong>{{ formatDate(selectedCalendarDay.date) }}</strong>
            </div>
            <RouterLink :to="{ path: '/workout', query: { date: selectedCalendarDay.date } }">
              <strong>{{ selectedCalendarDay.workoutCount }}</strong>
              <span>{{ selectedCalendarDay.workoutCount === 1 ? 'workout' : 'workouts' }}</span>
            </RouterLink>
            <RouterLink :to="{ path: '/nutrition', query: { date: selectedCalendarDay.date } }">
              <strong>{{ selectedCalendarDay.nutritionCount }}</strong>
              <span>nutrition {{ selectedCalendarDay.nutritionCount === 1 ? 'record' : 'records' }}</span>
            </RouterLink>
            <RouterLink :to="{ path: '/body', query: { date: selectedCalendarDay.date } }">
              <strong>{{ selectedCalendarDay.measurementCount }}</strong>
              <span>body {{ selectedCalendarDay.measurementCount === 1 ? 'entry' : 'entries' }}</span>
            </RouterLink>
            <RouterLink :to="{ path: '/nutrition', query: { date: selectedCalendarDay.date } }">
              <strong>{{ selectedCalendarDay.hydrationMl }}</strong>
              <span>ml water</span>
            </RouterLink>
          </div>
          <div class="activity-legend" aria-hidden="true">
            <span>Less</span>
            <i class="activity-level-0"></i><i class="activity-level-1"></i><i class="activity-level-2"></i><i class="activity-level-3"></i><i class="activity-level-4"></i>
            <span>More</span>
          </div>
        </section>

        <section class="balance-card" aria-labelledby="training-balance-heading">
          <div class="balance-heading">
            <div>
              <p class="eyebrow">TRAINING MIX</p>
              <h2 id="training-balance-heading">Body areas trained</h2>
              <p>See how your recorded movements are distributed across muscle groups.</p>
            </div>
            <span>{{ totalExercises }} recorded movements</span>
          </div>

          <div v-if="muscleGroupBreakdown.length" class="balance-grid">
            <article v-for="group in muscleGroupBreakdown" :key="group.name" class="balance-item">
              <div class="balance-label">
                <span class="group-dot" :style="{ background: group.colour }"></span>
                <strong>{{ formatMuscleGroup(group.name) }}</strong>
                <span>{{ group.count }} · {{ group.percentage }}%</span>
              </div>
              <div
                class="balance-track"
                role="progressbar"
                :aria-label="`${formatMuscleGroup(group.name)}: ${group.percentage}%`"
                :aria-valuenow="group.percentage"
                aria-valuemin="0"
                aria-valuemax="100"
              >
                <span :style="{ width: `${group.percentage}%`, background: group.colour }"></span>
              </div>
            </article>
          </div>

          <div v-else class="balance-empty">
            Save a workout to see your training balance.
          </div>
        </section>

        <section class="progression-card" aria-labelledby="exercise-progression-heading">
          <div class="progression-heading">
            <div>
              <p class="eyebrow">STRENGTH HISTORY</p>
              <h2 id="exercise-progression-heading">Exercise progression</h2>
              <p>Compare the heaviest weight recorded for an exercise on each training day.</p>
            </div>

            <label v-if="exerciseOptions.length" class="exercise-picker">
              <span>Exercise</span>
              <select
                :value="activeExerciseName"
                @change="selectedExercise = $event.target.value"
              >
                <option v-for="name in exerciseOptions" :key="name" :value="name">
                  {{ name }}
                </option>
              </select>
            </label>
          </div>

          <template v-if="exerciseProgressionSummary">
            <div class="progression-summary">
              <div>
                <span>Starting weight</span>
                <strong>{{ exerciseProgressionSummary.first.weight.toLocaleString('en-AU') }} kg</strong>
              </div>
              <div>
                <span>Latest weight</span>
                <strong>{{ exerciseProgressionSummary.latest.weight.toLocaleString('en-AU') }} kg</strong>
              </div>
              <div>
                <span>Net change</span>
                <strong :class="{ positive: exerciseProgressionSummary.change > 0 }">
                  {{ exerciseProgressionSummary.change > 0 ? '+' : '' }}{{ exerciseProgressionSummary.change.toLocaleString('en-AU') }} kg
                </strong>
              </div>
            </div>

            <div
              class="progression-chart"
              :style="{ '--progress-count': exerciseProgression.length }"
              role="img"
              :aria-label="`${activeExerciseName} weight progression over ${exerciseProgression.length} recorded training days`"
            >
              <div
                v-for="record in exerciseProgression"
                :key="record.date"
                class="progression-column"
                :title="`${formatDate(record.date)}: ${record.weight} kg for ${record.reps} reps`"
              >
                <strong>{{ record.weight }} kg</strong>
                <div class="progression-track">
                  <span :style="{ height: barHeight(record.weight, exerciseProgressionMaximum) }"></span>
                </div>
                <small>{{ formatDate(record.date).replace(/ \d{4}$/, '') }}</small>
              </div>
            </div>
          </template>

          <div v-else class="balance-empty">
            Record a workout with exercise weights to see strength progression here.
          </div>
        </section>

        <section class="achievement-grid" aria-label="Training achievements">
          <article class="achievement-card personal-best-card">
            <div class="achievement-heading">
              <div>
                <p class="eyebrow">STRENGTH</p>
                <h2>Personal bests</h2>
              </div>
              <RouterLink to="/workout">Log a lift →</RouterLink>
            </div>

            <div v-if="personalBests.length" class="best-list">
              <div v-for="(record, index) in personalBests" :key="record.name.toLowerCase()" class="best-item">
                <span class="best-rank">{{ String(index + 1).padStart(2, '0') }}</span>
                <div>
                  <strong>{{ record.name }}</strong>
                  <p>{{ record.sets }} sets × {{ record.reps }} reps · {{ formatDate(record.date) }}</p>
                </div>
                <strong class="best-weight">{{ record.weight.toLocaleString('en-AU') }} <small>kg</small></strong>
              </div>
            </div>

            <div v-else class="achievement-empty">
              Add weight to a recorded exercise to start tracking personal bests.
            </div>
          </article>

          <article class="achievement-card streak-card">
            <div>
              <p class="eyebrow">CONSISTENCY</p>
              <h2>Training streak</h2>
              <p>Consecutive days with at least one saved workout.</p>
            </div>
            <div class="streak-number">
              <strong>{{ trainingStreak.current }}</strong>
              <span>{{ trainingStreak.current === 1 ? 'day' : 'days' }}</span>
            </div>
            <div class="streak-details">
              <div><span>Longest streak</span><strong>{{ trainingStreak.longest }} days</strong></div>
              <div><span>Last trained</span><strong>{{ trainingStreak.latest ? formatDate(trainingStreak.latest) : 'Not yet' }}</strong></div>
            </div>
          </article>
        </section>

        <section class="history-grid">
          <article class="content-card">
            <div class="card-heading">
              <div><p class="eyebrow">TRAINING</p><h2>Workout History</h2></div>
              <RouterLink to="/workout">Add workout →</RouterLink>
            </div>

            <div v-if="displayedWorkouts.length === 0" class="empty-state">
              <span>◫</span><strong>No workouts yet</strong><p>Your saved workouts will appear here.</p>
            </div>

            <div v-else class="record-list">
              <div v-for="(workout, index) in displayedWorkouts" :key="workout.workoutId ?? index" class="record-item">
                <div class="date-badge">{{ formatDate(workout.date) }}</div>
                <div class="record-details">
                  <strong>{{ workout.exercises?.length ?? 0 }} exercises</strong>
                  <p>{{ (workout.exercises ?? []).map((item) => item.exercise).filter(Boolean).join(' · ') || 'Workout session' }}</p>
                </div>
              </div>

              <div v-if="sortedWorkouts.length > PREVIEW_LIMIT" class="history-footer">
                <button type="button" class="history-toggle" @click="showAllWorkouts = !showAllWorkouts">
                  {{ showAllWorkouts ? 'Show less' : `Show all ${sortedWorkouts.length} workouts` }}
                </button>
              </div>
            </div>
          </article>

          <article class="content-card">
            <div class="card-heading">
              <div><p class="eyebrow">NUTRITION</p><h2>Nutrition History</h2></div>
              <RouterLink to="/nutrition">Add meal →</RouterLink>
            </div>

            <div v-if="displayedNutrition.length === 0" class="empty-state">
              <span>◉</span><strong>No nutrition records yet</strong><p>Your saved meals will appear here.</p>
            </div>

            <div v-else class="record-list">
              <div v-for="(record, index) in displayedNutrition" :key="record.nutritionId ?? index" class="record-item">
                <div class="date-badge">{{ formatDate(record.date) }}</div>
                <div class="record-details nutrition-details">
                  <strong>{{ nutritionTotals(record).calories }} kcal</strong>
                  <p>P {{ nutritionTotals(record).protein }}g · C {{ nutritionTotals(record).carbs }}g · F {{ nutritionTotals(record).fat }}g</p>
                </div>
              </div>

              <div v-if="sortedNutrition.length > PREVIEW_LIMIT" class="history-footer">
                <button type="button" class="history-toggle" @click="showAllNutrition = !showAllNutrition">
                  {{ showAllNutrition ? 'Show less' : `Show all ${sortedNutrition.length} nutrition records` }}
                </button>
              </div>
            </div>
          </article>
        </section>
      </template>
    </section>
  </main>
</template>

<style scoped>
* { box-sizing: border-box; }
.app-shell { min-height: 100vh; display: grid; grid-template-columns: 270px 1fr; background: #f1f5f2; color: #172033; font-family: Inter, Arial, Helvetica, sans-serif; font-size: 17px; }
.sidebar { min-height: 100vh; padding: 36px 28px; background: #fffefd; border-right: 1px solid #dfe8e2; display: flex; flex-direction: column; justify-content: space-between; }
.brand { display: flex; align-items: center; gap: 12px; margin-bottom: 46px; font-size: 1.5rem; font-weight: 800; }
.brand-mark { width: 42px; height: 42px; border-radius: 12px; background: #cbed63; color: #17352c; display: grid; place-items: center; font-size: 1.05rem; font-weight: 900; }
.nav-menu { display: flex; flex-direction: column; gap: 10px; }
.nav-item { display: flex; align-items: center; gap: 13px; padding: 14px 16px; border-radius: 12px; text-decoration: none; color: #52615d; font-size: 1.08rem; font-weight: 550; }
.nav-item span { min-width: 18px; font-size: 1.05rem; text-align: center; }
.nav-item:hover { background: #eef4ef; }
.nav-item.router-link-exact-active { background: #dff09b; color: #17352c; font-weight: 700; }
.sidebar-card { padding: 22px; border: 1px solid #d4e4d9; border-radius: 18px; background: #e5f0e8; }
.sidebar-card-icon { margin-bottom: 15px; font-size: 1.55rem; }
.sidebar-card h3 { margin: 0; font-size: 1.45rem; line-height: 1.08; }
.sidebar-card p { margin: 14px 0 0; color: #536760; font-size: 1rem; line-height: 1.6; }
.logout-button { width: 100%; min-height: 48px; margin-top: 18px; padding: 13px 16px; border: 0; border-radius: 10px; background: transparent; color: #52615d; font-size: 1.12rem; font-weight: 700; cursor: pointer; }
.logout-button:hover { background: #eef4ef; }
.main-content { width: 100%; max-width: 1500px; margin: 0 auto; padding: 42px 50px 60px; }
.topbar { display: flex; align-items: center; justify-content: space-between; gap: 30px; margin-bottom: 34px; }
.topbar h1 { margin: 5px 0 8px; font-size: 2.6rem; }
.topbar > div > p:last-child { margin: 0; color: #596574; font-size: 1.12rem; line-height: 1.55; }
.eyebrow { margin: 0; color: #65717f; font-size: .95rem; font-weight: 800; letter-spacing: .1em; }
.topbar-actions { display: flex; align-items: center; gap: 12px; }
.export-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.export-actions button { min-height: 44px; padding: 10px 13px; border: 1px solid #cdd9d1; border-radius: 11px; background: #fffefd; color: #315e51; font: inherit; font-size: .9rem; font-weight: 780; cursor: pointer; }
.export-actions button:hover:not(:disabled) { border-color: #9ebc49; background: #f2f7df; }
.export-actions button:disabled { opacity: .45; cursor: not-allowed; }
.export-actions .full-report-button { border-color: #244c40; background: #244c40; color: #fff; }
.export-actions .full-report-button:hover:not(:disabled) { border-color: #315e51; background: #315e51; }
.period-toolbar { margin-bottom: 24px; padding: 18px 20px; display: flex; align-items: center; justify-content: space-between; gap: 20px; border: 1px solid #dfe7e2; border-radius: 16px; background: #fffefd; }
.period-toolbar > div:first-child p { margin: 0 0 4px; }
.period-toolbar > div:first-child strong { color: #17352c; font-size: 1.12rem; }
.period-toolbar > div:last-child { display: flex; flex-wrap: wrap; gap: 7px; }
.period-toolbar button { min-height: 42px; padding: 9px 14px; border: 1px solid #d4ddd7; border-radius: 10px; background: #f7faf8; color: #52615d; font: inherit; font-size: .92rem; font-weight: 750; cursor: pointer; }
.period-toolbar button:hover { border-color: #a9c04e; background: #f1f7d9; }
.period-toolbar button.active, .period-toolbar button[aria-pressed='true'] { border-color: #a9c04e; background: #e2f58b; color: #17352c; }
.profile { display: flex; align-items: center; gap: 12px; padding: 11px 16px; border: 1px solid #e7e9ed; border-radius: 999px; background: #fffefd; color: inherit; text-decoration: none; transition: border-color .2s ease, transform .2s ease; }
.profile:hover { border-color: #b8ca75; transform: translateY(-1px); }
.profile-avatar { width: 42px; height: 42px; border-radius: 50%; background: #cbed63; display: grid; place-items: center; font-weight: 800; }
.profile strong { font-size: 1rem; }
.profile p { margin: 3px 0 0; color: #66717f; font-size: .92rem; }
.summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 24px; }
.summary-card { min-height: 208px; padding: 26px; border-radius: 20px; }
.summary-card p { margin: 0 0 21px; font-size: 1.02rem; font-weight: 750; }
.summary-card strong { display: block; font-size: 3rem; line-height: 1; }
.summary-card span { display: block; margin-top: 12px; color: #4f5c6b; font-size: .98rem; }
.metric-comparison { width: fit-content; margin-top: 14px; padding: 6px 9px; display: block; border-radius: 999px; background: rgba(255, 255, 255, .55); color: #50605b; font-size: .78rem; font-weight: 800; }
.metric-comparison.up { color: #315e38; }
.metric-comparison.down { color: #8a4d33; }
.blue-card { background: #dcefea; } .yellow-card { background: #fff1a8; } .lime-card { background: #e2f58b; } .pink-card { background: #f6dfe7; }
.trend-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px; margin-bottom: 24px; }
.trend-card { min-width: 0; padding: 26px; border: 1px solid #e0e7e3; border-radius: 20px; background: #fffefd; }
.trend-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; margin-bottom: 22px; }
.trend-heading h2 { margin: 6px 0 0; font-size: 1.45rem; }
.trend-heading > span { padding: 7px 10px; border-radius: 999px; background: #eef4ef; color: #52615d; font-size: .86rem; font-weight: 750; white-space: nowrap; }
.bar-chart { display: grid; grid-template-columns: repeat(var(--bar-count, 7), minmax(38px, 1fr)); gap: 10px; height: 220px; }
.bar-column { display: grid; grid-template-rows: 24px minmax(0, 1fr) 22px; gap: 7px; min-width: 0; text-align: center; }
.bar-column strong { overflow: hidden; color: #465852; font-size: .78rem; text-overflow: ellipsis; white-space: nowrap; }
.bar-column small { color: #6b7772; font-size: .78rem; font-weight: 700; }
.bar-track { position: relative; overflow: hidden; border-radius: 10px; background: #f0f3f1; }
.bar-track span { position: absolute; right: 0; bottom: 0; left: 0; display: block; border-radius: 10px 10px 6px 6px; transition: height .35s ease; }
.training-bar { background: linear-gradient(180deg, #cbed63, #88ad3b); }
.calorie-bar { background: linear-gradient(180deg, #ffd967, #e6a835); }
.hydration-trend-card { grid-column: 1 / -1; background: linear-gradient(135deg, #fffefd, #e9f6f6); }
.hydration-trend-heading h2 { margin-bottom: 5px; }
.hydration-trend-heading div > p:last-child { margin: 0; color: #647878; font-size: .94rem; line-height: 1.5; }
.hydration-trend-heading > a { color: #28656b; font-size: .94rem; font-weight: 800; text-decoration: none; white-space: nowrap; }
.hydration-trend-heading > a:hover { text-decoration: underline; }
.hydration-trend-layout { display: grid; grid-template-columns: minmax(210px, .42fr) minmax(0, 1.58fr); gap: 28px; align-items: stretch; }
.hydration-stats { display: grid; gap: 10px; }
.hydration-stats article { padding: 15px 17px; border: 1px solid #d2e7e7; border-radius: 13px; background: rgba(255, 255, 255, .78); }
.hydration-stats span { display: block; margin-bottom: 5px; color: #687b7b; font-size: .84rem; font-weight: 750; }
.hydration-stats strong { color: #205c62; font-size: 1.16rem; }
.hydration-chart { min-height: 230px; }
.hydration-bar { background: linear-gradient(180deg, #8ed9df, #4f9fa7); }
.hydration-empty a { color: #28656b; font-weight: 800; }
.body-overview-card { margin-bottom: 24px; padding: 27px; border: 1px solid #e0e7e3; border-radius: 20px; background: linear-gradient(135deg, #fffefd, #f9edf1); }
.body-overview-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; margin-bottom: 24px; }
.body-overview-heading h2 { margin: 6px 0 5px; font-size: 1.48rem; }
.body-overview-heading div > p:last-child { margin: 0; color: #64716d; font-size: .98rem; line-height: 1.5; }
.body-overview-heading > a { color: #315e51; font-size: .94rem; font-weight: 800; text-decoration: none; white-space: nowrap; }
.body-overview-heading > a:hover { text-decoration: underline; }
.body-overview-grid { display: grid; grid-template-columns: minmax(245px, .58fr) minmax(0, 1.42fr); gap: 26px; align-items: stretch; }
.body-overview-stats { display: grid; gap: 10px; }
.body-overview-stats article { padding: 15px 17px; border: 1px solid rgba(109, 129, 120, .16); border-radius: 13px; background: rgba(255, 255, 255, .72); }
.body-overview-stats span { display: block; margin-bottom: 5px; color: #68746f; font-size: .84rem; font-weight: 750; }
.body-overview-stats strong { color: #243d35; font-size: 1.08rem; }
.body-mini-chart { min-height: 230px; display: grid; grid-template-columns: repeat(var(--body-count), minmax(54px, 1fr)); gap: 9px; overflow-x: auto; }
.body-mini-column { min-width: 54px; display: grid; grid-template-rows: 24px minmax(0, 1fr) 24px; gap: 7px; text-align: center; }
.body-mini-column > strong { color: #315e51; font-size: .78rem; }
.body-mini-column > small { color: #6d7874; font-size: .72rem; font-weight: 700; }
.body-mini-column > div { position: relative; overflow: hidden; border-radius: 9px; background: rgba(97, 120, 111, .09); }
.body-mini-column > div span { position: absolute; right: 0; bottom: 0; left: 0; border-radius: 9px 9px 4px 4px; background: linear-gradient(180deg, #f1b9c9, #b85e7b); }
.body-empty a { color: #315e51; font-weight: 800; }
.consistency-card { margin-bottom: 24px; padding: 27px; border: 1px solid #e0e7e3; border-radius: 20px; background: #fffefd; }
.consistency-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 28px; margin-bottom: 24px; }
.consistency-heading h2 { margin: 6px 0 5px; font-size: 1.48rem; }
.consistency-heading div:first-child > p:last-child { max-width: 660px; margin: 0; color: #64716d; font-size: .98rem; line-height: 1.5; }
.consistency-summary { display: grid; grid-template-columns: repeat(3, auto); gap: 10px; }
.consistency-summary div { min-width: 105px; padding: 12px 14px; border-radius: 13px; background: #f2f6f3; text-align: center; }
.consistency-summary strong { display: block; color: #244c40; font-size: 1.25rem; }
.consistency-summary span { display: block; margin-top: 3px; color: #68746f; font-size: .76rem; font-weight: 750; white-space: nowrap; }
.calendar-weekdays, .activity-calendar { display: grid; grid-template-columns: repeat(7, minmax(52px, 1fr)); gap: 8px; }
.calendar-weekdays { margin-bottom: 7px; color: #7a8581; font-size: .76rem; font-weight: 800; text-align: center; }
.activity-calendar { overflow-x: auto; }
.activity-day { min-width: 52px; min-height: 62px; padding: 9px; display: flex; align-items: flex-start; justify-content: space-between; gap: 4px; border: 1px solid rgba(51, 77, 68, .08); border-radius: 11px; color: #53625d; font: inherit; text-align: left; cursor: pointer; transition: transform .16s ease, box-shadow .16s ease; }
.activity-day:hover { transform: translateY(-2px); box-shadow: 0 5px 13px rgba(36, 76, 64, .12); }
.activity-day:focus-visible { outline: 3px solid rgba(73, 109, 60, .35); outline-offset: 2px; }
.activity-day.selected { border-color: #244c40; box-shadow: 0 0 0 2px rgba(36, 76, 64, .18); }
.activity-day > span { font-size: .87rem; font-weight: 800; }
.activity-day > small { font-size: .67rem; font-weight: 800; opacity: .78; }
.activity-level-0 { background: #edf1ee; }.activity-level-1 { background: #e5f3bb; }.activity-level-2 { background: #c8e17d; color: #294236; }.activity-level-3 { background: #79a85e; color: #fff; }.activity-level-4 { background: #315e51; color: #fff; }
.activity-day-detail { margin-top: 15px; padding: 14px; display: grid; grid-template-columns: minmax(180px, 1.3fr) repeat(4, minmax(105px, 1fr)); gap: 9px; border-radius: 14px; background: #f2f6f3; }
.activity-day-detail > div, .activity-day-detail > a { min-width: 0; padding: 10px 12px; border-radius: 10px; background: #fff; color: #344b43; text-decoration: none; }
.activity-day-detail > div span { display: block; margin-bottom: 4px; color: #738079; font-size: .68rem; font-weight: 850; letter-spacing: .08em; }
.activity-day-detail > div strong { font-size: .94rem; }
.activity-day-detail > a { display: flex; align-items: baseline; gap: 6px; border: 1px solid transparent; }
.activity-day-detail > a:hover { border-color: #b9cb81; background: #f8fbe9; }
.activity-day-detail > a strong { color: #244c40; font-size: 1.25rem; }
.activity-day-detail > a span { color: #65716c; font-size: .78rem; font-weight: 700; }
.activity-legend { margin-top: 13px; display: flex; align-items: center; justify-content: flex-end; gap: 5px; color: #74807b; font-size: .72rem; font-weight: 700; }
.activity-legend i { width: 15px; height: 15px; display: block; border-radius: 4px; border: 1px solid rgba(51, 77, 68, .08); }
.balance-card { margin-bottom: 24px; padding: 27px; border: 1px solid #e0e7e3; border-radius: 20px; background: #fffefd; }
.balance-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; margin-bottom: 24px; }
.balance-heading h2 { margin: 6px 0 5px; font-size: 1.48rem; }
.balance-heading div > p:last-child { margin: 0; color: #64716d; font-size: .98rem; line-height: 1.5; }
.balance-heading > span { padding: 8px 11px; border-radius: 999px; background: #eef4ef; color: #52615d; font-size: .88rem; font-weight: 750; white-space: nowrap; }
.balance-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 34px; row-gap: 22px; }
.balance-item { min-width: 0; }
.balance-label { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 9px; margin-bottom: 9px; }
.balance-label strong { font-size: 1rem; }
.balance-label > span:last-child { color: #64716d; font-size: .9rem; font-weight: 700; }
.group-dot { width: 11px; height: 11px; border-radius: 50%; box-shadow: 0 0 0 4px rgba(73, 88, 82, .06); }
.balance-track { height: 11px; overflow: hidden; border-radius: 999px; background: #edf1ee; }
.balance-track span { display: block; height: 100%; border-radius: inherit; transition: width .35s ease; }
.balance-empty { padding: 26px; border-radius: 14px; background: #f4f7f5; color: #64716d; text-align: center; }
.progression-card { margin-bottom: 24px; padding: 27px; border: 1px solid #e0e7e3; border-radius: 20px; background: #fffefd; }
.progression-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; margin-bottom: 24px; }
.progression-heading h2 { margin: 6px 0 5px; font-size: 1.48rem; }
.progression-heading div > p:last-child { max-width: 620px; margin: 0; color: #64716d; font-size: .98rem; line-height: 1.5; }
.exercise-picker { min-width: 230px; display: grid; gap: 7px; color: #52615d; font-size: .86rem; font-weight: 800; }
.exercise-picker select { width: 100%; min-height: 44px; padding: 9px 36px 9px 12px; border: 1px solid #cad7cf; border-radius: 11px; background: #f7faf8; color: #17352c; font: inherit; font-weight: 750; }
.progression-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
.progression-summary div { padding: 16px 18px; border-radius: 14px; background: #f2f6f3; }
.progression-summary span { display: block; margin-bottom: 7px; color: #64716d; font-size: .86rem; font-weight: 700; }
.progression-summary strong { color: #244c40; font-size: 1.22rem; }
.progression-summary strong.positive { color: #668920; }
.progression-chart { display: grid; grid-template-columns: repeat(var(--progress-count, 1), minmax(58px, 1fr)); gap: 12px; height: 250px; overflow-x: auto; }
.progression-column { min-width: 58px; display: grid; grid-template-rows: 25px minmax(0, 1fr) 25px; gap: 7px; text-align: center; }
.progression-column > strong { overflow: hidden; color: #315e51; font-size: .82rem; text-overflow: ellipsis; white-space: nowrap; }
.progression-column > small { overflow: hidden; color: #6b7772; font-size: .76rem; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.progression-track { position: relative; overflow: hidden; border-radius: 10px; background: #f0f3f1; }
.progression-track span { position: absolute; right: 0; bottom: 0; left: 0; display: block; border-radius: 10px 10px 6px 6px; background: linear-gradient(180deg, #cbed63, #779c2f); transition: height .35s ease; }
.achievement-grid { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(280px, .75fr); gap: 22px; margin-bottom: 24px; }
.achievement-card { min-width: 0; padding: 27px; border: 1px solid #e0e7e3; border-radius: 20px; background: #fffefd; }
.achievement-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; margin-bottom: 14px; }
.achievement-heading h2, .streak-card h2 { margin: 6px 0 0; font-size: 1.48rem; }
.achievement-heading a { color: #315e51; font-size: .95rem; font-weight: 800; text-decoration: none; white-space: nowrap; }
.best-list { display: grid; }
.best-item { display: grid; grid-template-columns: 38px minmax(0, 1fr) auto; align-items: center; gap: 13px; padding: 15px 0; border-top: 1px solid #edf0ee; }
.best-rank { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 10px; background: #eef4ef; color: #64716d; font-size: .78rem; font-weight: 850; }
.best-item > div { min-width: 0; }
.best-item > div strong { display: block; overflow: hidden; font-size: 1rem; text-overflow: ellipsis; white-space: nowrap; }
.best-item p { margin: 5px 0 0; color: #68746f; font-size: .88rem; line-height: 1.4; }
.best-weight { color: #173f34; font-size: 1.22rem; white-space: nowrap; }
.best-weight small { color: #65716c; font-size: .76rem; }
.achievement-empty { margin-top: 18px; padding: 26px; border-radius: 14px; background: #f4f7f5; color: #64716d; text-align: center; }
.streak-card { position: relative; overflow: hidden; background: linear-gradient(145deg, #173f34, #285c4d); color: white; }
.streak-card::after { position: absolute; right: -55px; bottom: -70px; width: 190px; height: 190px; border: 30px solid rgba(203, 237, 99, .12); border-radius: 50%; content: ''; }
.streak-card .eyebrow { color: #cbed63; }
.streak-card > div:first-child > p:last-child { max-width: 320px; margin: 9px 0 0; color: #d6e3de; font-size: .94rem; line-height: 1.5; }
.streak-number { position: relative; z-index: 1; display: flex; align-items: baseline; gap: 9px; margin: 28px 0 30px; }
.streak-number strong { color: #cbed63; font-size: 4.7rem; line-height: .85; }
.streak-number span { color: #edf5f1; font-size: 1.08rem; font-weight: 750; }
.streak-details { position: relative; z-index: 1; display: grid; gap: 10px; }
.streak-details div { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 12px; border-top: 1px solid rgba(255, 255, 255, .16); }
.streak-details span { color: #c7d8d1; font-size: .87rem; }
.streak-details strong { font-size: .92rem; text-align: right; }
.history-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; align-items: start; }
.content-card, .state-card { padding: 26px; border: 1px solid #e7e9ec; border-radius: 20px; background: #fffefd; }
.card-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
.card-heading h2 { margin: 6px 0 0; font-size: 1.48rem; }
.card-heading a { color: #35495e; font-size: 1rem; font-weight: 750; text-decoration: none; }
.record-item { display: flex; gap: 18px; padding: 20px 0; border-top: 1px solid #edf0f2; }
.date-badge { width: 116px; flex: 0 0 116px; color: #4e5c6b; font-size: .95rem; font-weight: 700; }
.record-details { min-width: 0; }
.record-details strong { font-size: 1.1rem; }
.record-details p { margin: 7px 0 0; color: #586575; font-size: 1rem; line-height: 1.55; overflow-wrap: anywhere; }
.nutrition-details strong { color: #43541c; }
.empty-state { min-height: 220px; display: grid; place-items: center; align-content: center; gap: 7px; color: #8b93a0; text-align: center; }
.empty-state > span { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; background: #f1f3f5; }
.empty-state strong { color: #596272; font-size: 1rem; }
.empty-state p { margin: 0; font-size: 1rem; }
.history-footer { padding-top: 16px; border-top: 1px solid #edf0f2; text-align: center; }
.history-toggle { padding: 11px 17px; border: 1px solid #d8dee4; border-radius: 11px; background: #f7f9f5; color: #344538; font-size: 1rem; font-weight: 750; cursor: pointer; }
.history-toggle:hover { border-color: #b8ca75; background: #f1f7d9; }
.state-card { min-height: 260px; display: grid; place-items: center; align-content: center; gap: 12px; color: #68707d; text-align: center; }
.state-card p { margin: 0; }
.partial-warning { margin-bottom: 22px; padding: 17px 19px; border: 1px solid #e4d29a; border-radius: 14px; background: #fff9df; color: #5f5125; }
.partial-warning strong { display: block; margin-bottom: 6px; font-size: 1rem; }
.partial-warning p { margin: 4px 0; font-size: .94rem; line-height: 1.45; }
.partial-warning button { margin-top: 10px; padding: 8px 12px; border: 1px solid #cbb873; border-radius: 9px; background: #fff; color: #5f5125; font: inherit; font-size: .88rem; font-weight: 800; cursor: pointer; }
.spinner { width: 34px; height: 34px; border: 3px solid #e5e9ed; border-top-color: #95ad31; border-radius: 50%; animation: spin .8s linear infinite; }
.error-state strong { color: #a52b20; }
.retry-button { padding: 11px 17px; border: 0; border-radius: 10px; background: #cbed63; color: #17352c; font-size: 1rem; font-weight: 700; cursor: pointer; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (max-width: 1200px) { .topbar { align-items: flex-start; }.topbar-actions { flex-direction: column-reverse; align-items: flex-end; }.summary-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 900px) { .app-shell { grid-template-columns: 1fr; } .sidebar { display: none; } .topbar { flex-direction: column; }.topbar-actions { width: 100%; align-items: stretch; }.export-actions button { flex: 1; }.period-toolbar { align-items: flex-start; flex-direction: column; }.trend-grid, .achievement-grid, .history-grid, .body-overview-grid { grid-template-columns: 1fr; } }
@media (max-width: 700px) { .balance-grid, .hydration-trend-layout { grid-template-columns: 1fr; }.balance-heading, .progression-heading, .body-overview-heading, .consistency-heading, .hydration-trend-heading { flex-direction: column; }.balance-heading > span { white-space: normal; }.exercise-picker { width: 100%; min-width: 0; }.consistency-summary { width: 100%; grid-template-columns: repeat(3, 1fr); }.consistency-summary div { min-width: 0; }.activity-day-detail { grid-template-columns: 1fr 1fr; }.activity-day-detail > div { grid-column: 1 / -1; } }
@media (max-width: 600px) { .main-content { padding: 24px 16px 40px; } .profile { display: none; } .summary-grid, .progression-summary { grid-template-columns: 1fr; } .export-actions { width: 100%; }.export-actions button { flex: 1 1 100%; }.period-toolbar > div:last-child { width: 100%; }.period-toolbar button { flex: 1; }.bar-chart { overflow-x: auto; }.date-badge { width: 80px; flex-basis: 80px; }.achievement-heading { flex-direction: column; }.best-item { grid-template-columns: 34px minmax(0, 1fr); }.best-weight { grid-column: 2; }.consistency-summary { grid-template-columns: 1fr; }.consistency-summary div { display: flex; align-items: baseline; justify-content: space-between; text-align: left; }.calendar-weekdays, .activity-calendar { min-width: 480px; }.consistency-card { overflow-x: auto; }.activity-day-detail { min-width: 480px; } }
@media print {
  .app-shell { display: block; background: #fff; font-size: 12px; }
  .sidebar, .topbar-actions, .export-actions, .period-options, .history-footer, .activity-legend { display: none !important; }
  .main-content { max-width: none; padding: 0; }
  .topbar { margin-bottom: 18px; }
  .topbar h1 { font-size: 2rem; }
  .period-toolbar { padding: 14px 0; border: 0; background: transparent; }
  .summary-grid { grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .summary-card { min-height: 130px; padding: 16px; }
  .summary-card strong { font-size: 2rem; }
  .trend-grid, .history-grid { grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .trend-card, .body-overview-card, .consistency-card, .balance-card, .progression-card, .achievement-card, .content-card { padding: 16px; break-inside: avoid; box-shadow: none; }
  .activity-day { min-height: 44px; padding: 6px; box-shadow: none !important; transform: none !important; }
  .activity-day-detail { break-inside: avoid; }
  a { color: inherit !important; text-decoration: none !important; }
}
</style>
