<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { signOut, fetchAuthSession, getCurrentUser } from 'aws-amplify/auth'
import UserProfileBadge from '../components/UserProfileBadge.vue'
import BrandMark from '../components/BrandMark.vue'
import AppNavigation from '../components/AppNavigation.vue'
import AppIcon from '../components/AppIcon.vue'
import { apiEndpoint } from '../config/appConfig'
import { fetchWithTimeout } from '../services/apiClient'
import { loadBodyProgress } from '../services/bodyMetrics'
import { loadCurrentProfilePreferences } from '../services/profilePreferences'
import {
  hydrationUpdatedEvent,
  loadHydration,
  syncHydrationHistory,
} from '../services/hydration'
import {
  getTodayPlanDay,
  loadWeeklyPlan,
  updateWeeklyPlanDay,
  weeklyPlanUpdatedEvent,
} from '../services/weeklyPlan'

const router = useRouter()

// Store workout data loaded from the backend.
const workouts = ref([])
const nutrition = ref([])
const weeklyWorkoutGoal = ref(3)
const dailyCalorieGoal = ref(2000)
const profileConfigured = ref(false)
const isGoalsLoaded = ref(false)
const weeklyPlan = ref(null)
const bodyProgress = ref({ metrics: [], goal: { targetWeightKg: null } })
const todayHydration = ref({ intakeMl: 0, goalMl: 2000 })
const hydrationUsername = ref('')
const todayPlan = computed(() => getTodayPlanDay(weeklyPlan.value))
const isUpdatingPlan = ref(false)
const planActionError = ref('')
const isLoading = ref(true)
const loadError = ref('')
const loadWarnings = ref([])

// Sign the current user out and return to the login page.
const handleLogout = async () => {
  await signOut()
  router.push('/login')
}

// Load the current user's workout history from the backend.
const loadWorkouts = async () => {
  const session = await fetchAuthSession()
  const idToken = session.tokens?.idToken?.toString()

  if (!idToken) {
    throw new Error('Your session has expired. Please sign in again.')
  }

  const response = await fetchWithTimeout(
    apiEndpoint('workouts'),
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    },
  )

  if (!response.ok) {
    throw new Error('Your workout data could not be loaded.')
  }

  const data = await response.json()
  workouts.value = Array.isArray(data) ? data : (data.workouts ?? [])
}

const loadNutrition = async () => {
  const session = await fetchAuthSession()
  const idToken = session.tokens?.idToken?.toString()

  const response = await fetchWithTimeout(
    apiEndpoint('nutrition'),
    {
      headers: { Authorization: `Bearer ${idToken}` },
    },
  )

  if (!response.ok) {
    throw new Error('Your nutrition data could not be loaded.')
  }

  const result = await response.json()
  nutrition.value = Array.isArray(result) ? result : (result.nutrition ?? [])
}

// Calculate the total number of exercises across all saved workouts.
const totalExercises = computed(() => {
  return workouts.value.reduce((total, workout) => {
    return total + workout.exercises.length
  }, 0)
})

// Find the date of the most recently saved workout.
const latestWorkout = computed(() => {
  if (workouts.value.length === 0) {
    return 'No workouts'
  }

  const dates = workouts.value.map((workout) => workout.date)

  return dates.sort().reverse()[0]
})

const recentWorkouts = computed(() =>
  [...workouts.value]
    .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
    .slice(0, 3),
)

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

const workoutTitle = (workout) => {
  const names = (workout.exercises ?? []).map((exercise) => exercise.exercise).filter(Boolean)

  return names.length ? names.join(' · ') : 'Workout session'
}

const toLocalDate = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const loadTodayHydration = async () => {
  try {
    const user = await getCurrentUser()
    hydrationUsername.value = user.username
    await syncHydrationHistory(user.username)
    todayHydration.value = loadHydration(user.username, toLocalDate(new Date()))
  } catch {
    hydrationUsername.value = ''
    todayHydration.value = { intakeMl: 0, goalMl: 2000 }
  }
}

const refreshTodayHydration = (event) => {
  const today = toLocalDate(new Date())

  if (
    event?.detail?.username === hydrationUsername.value &&
    event?.detail?.date === today
  ) {
    todayHydration.value = loadHydration(hydrationUsername.value, today)
  }
}

const currentWeekRange = computed(() => {
  const today = new Date()
  const start = new Date(today)
  const mondayOffset = (today.getDay() + 6) % 7
  start.setDate(today.getDate() - mondayOffset)

  const end = new Date(start)
  end.setDate(start.getDate() + 6)

  return { start: toLocalDate(start), end: toLocalDate(end) }
})

const currentWeekWorkouts = computed(
  () =>
    workouts.value.filter(
      (workout) =>
        workout.date >= currentWeekRange.value.start && workout.date <= currentWeekRange.value.end,
    ).length,
)

const weeklyGoalProgress = computed(() =>
  Math.min(100, Math.round((currentWeekWorkouts.value / weeklyWorkoutGoal.value) * 100)),
)

const workoutsRemaining = computed(() =>
  Math.max(0, weeklyWorkoutGoal.value - currentWeekWorkouts.value),
)

const numberValue = (value) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const todayCalories = computed(() => {
  const today = toLocalDate(new Date())

  return nutrition.value
    .filter((record) => record.date === today)
    .reduce(
      (recordTotal, record) =>
        recordTotal +
        (record.foods ?? []).reduce((foodTotal, food) => foodTotal + numberValue(food.calories), 0),
      0,
    )
})

const calorieGoalProgress = computed(() =>
  Math.min(100, Math.round((todayCalories.value / dailyCalorieGoal.value) * 100)),
)

const calorieDifference = computed(() => dailyCalorieGoal.value - todayCalories.value)

const calorieGoalMessage = computed(() => {
  if (calorieDifference.value > 0) {
    return `${calorieDifference.value.toLocaleString('en-AU')} kcal remaining`
  }

  if (calorieDifference.value < 0) {
    return `${Math.abs(calorieDifference.value).toLocaleString('en-AU')} kcal above target`
  }

  return 'Daily target reached'
})

const hydrationProgress = computed(() =>
  Math.min(
    100,
    Math.round((todayHydration.value.intakeMl / todayHydration.value.goalMl) * 100),
  ),
)

const hydrationMessage = computed(() => {
  const remaining = todayHydration.value.goalMl - todayHydration.value.intakeMl

  if (remaining > 0) return `${remaining.toLocaleString('en-AU')} ml remaining`
  if (remaining < 0) return `${Math.abs(remaining).toLocaleString('en-AU')} ml above target`
  return 'Daily water target reached'
})

const weightEntries = computed(() =>
  (bodyProgress.value.metrics ?? [])
    .filter((item) => Number.isFinite(Number(item.weightKg)))
    .sort((a, b) => String(a.date).localeCompare(String(b.date))),
)

const latestBodyWeight = computed(() => weightEntries.value.at(-1)?.weightKg ?? null)
const previousBodyWeight = computed(() => weightEntries.value.at(-2)?.weightKg ?? null)
const targetBodyWeight = computed(() => bodyProgress.value.goal?.targetWeightKg ?? null)

const bodyWeightChange = computed(() => {
  if (latestBodyWeight.value === null || previousBodyWeight.value === null) return null
  return Number(latestBodyWeight.value) - Number(previousBodyWeight.value)
})

const bodyGoalProgress = computed(() => {
  if (!weightEntries.value.length || targetBodyWeight.value === null) return 0

  const startingOffset = Number(weightEntries.value[0].weightKg) - Number(targetBodyWeight.value)
  const currentOffset = Number(latestBodyWeight.value) - Number(targetBodyWeight.value)
  const startingDistance = Math.abs(startingOffset)

  if (startingDistance < 0.05) return Math.abs(currentOffset) < 0.05 ? 100 : 0
  if (Math.abs(currentOffset) < 0.05 || Math.sign(startingOffset) !== Math.sign(currentOffset)) {
    return 100
  }

  return Math.max(
    0,
    Math.min(100, Math.round(((startingDistance - Math.abs(currentOffset)) / startingDistance) * 100)),
  )
})

const bodyGoalMessage = computed(() => {
  if (latestBodyWeight.value === null) return 'Log a weight to start tracking'
  if (targetBodyWeight.value === null) return 'Add a target weight on the Body Metrics page'

  const difference = Number(latestBodyWeight.value) - Number(targetBodyWeight.value)
  if (Math.abs(difference) < 0.05) return 'Target weight reached'

  return `${Math.abs(difference).toFixed(1)} kg ${difference > 0 ? 'above' : 'below'} target`
})

const bodyTrendMessage = computed(() => {
  if (bodyWeightChange.value === null) return 'Add another entry to see your latest change'
  if (Math.abs(bodyWeightChange.value) < 0.05) return 'No change since your previous entry'

  return `${Math.abs(bodyWeightChange.value).toFixed(1)} kg ${bodyWeightChange.value < 0 ? 'down' : 'up'} since your previous entry`
})

const onboardingSteps = computed(() => [
  {
    label: 'Set your goals',
    description: 'Choose your weekly workout and daily calorie targets.',
    to: '/account?section=profile',
    complete: profileConfigured.value,
  },
  {
    label: 'Save your first workout',
    description: 'Record exercises, sets, reps, and weight.',
    to: '/workout',
    complete: workouts.value.length > 0,
  },
  {
    label: 'Log your first meal',
    description: 'Add food and nutrition information for a day.',
    to: '/nutrition',
    complete: nutrition.value.length > 0,
  },
  {
    label: 'Add a body measurement',
    description: 'Begin tracking weight or other body changes.',
    to: '/body',
    complete: (bodyProgress.value.metrics ?? []).length > 0,
  },
])

const completedOnboardingSteps = computed(
  () => onboardingSteps.value.filter((step) => step.complete).length,
)
const showOnboarding = computed(
  () =>
    isGoalsLoaded.value &&
    !loadWarnings.value.length &&
    completedOnboardingSteps.value < onboardingSteps.value.length,
)

const loadBodySummary = async () => {
  try {
    bodyProgress.value = await loadBodyProgress()
    return true
  } catch {
    bodyProgress.value = { metrics: [], goal: { targetWeightKg: null } }
    return false
  }
}

const loadGoals = async () => {
  try {
    const profile = await loadCurrentProfilePreferences()
    const savedGoal = Number(profile.weeklyWorkoutGoal)
    const savedCalorieGoal = Number(profile.dailyCalorieGoal)
    profileConfigured.value = Boolean(profile.profileConfigured)

    if (Number.isFinite(savedGoal) && savedGoal >= 1 && savedGoal <= 14) {
      weeklyWorkoutGoal.value = savedGoal
    }

    if (Number.isFinite(savedCalorieGoal) && savedCalorieGoal >= 500 && savedCalorieGoal <= 10000) {
      dailyCalorieGoal.value = savedCalorieGoal
    }
  } catch {
    weeklyWorkoutGoal.value = 3
    dailyCalorieGoal.value = 2000
    profileConfigured.value = false
  } finally {
    isGoalsLoaded.value = true
  }
}

// Load workout data when the Dashboard page opens.
const refreshWeeklyPlan = async (event) => {
  weeklyPlan.value = event?.detail || (await loadWeeklyPlan())
}

const toggleTodayPlan = async () => {
  if (!todayPlan.value || isUpdatingPlan.value) return

  planActionError.value = ''
  isUpdatingPlan.value = true

  try {
    weeklyPlan.value = await updateWeeklyPlanDay(
      weeklyPlan.value,
      todayPlan.value.dayNumber,
      !todayPlan.value.completed,
    )
  } catch (error) {
    planActionError.value = error.message || 'The plan could not be updated.'
  } finally {
    isUpdatingPlan.value = false
  }
}

const loadDashboard = async () => {
  isLoading.value = true
  loadError.value = ''
  loadWarnings.value = []
  workouts.value = []
  nutrition.value = []

  try {
    const results = await Promise.allSettled([
      loadWorkouts(),
      loadNutrition(),
      loadBodySummary(),
    ])
    const primaryFailures = []

    if (results[0].status === 'rejected') primaryFailures.push('workout history')
    if (results[1].status === 'rejected') primaryFailures.push('nutrition history')
    if (results[2].status === 'fulfilled' && !results[2].value) {
      loadWarnings.value.push('Body progress is temporarily unavailable.')
    }

    if (primaryFailures.length === 2) {
      throw new Error('Your workout and nutrition data could not be loaded.')
    }

    if (primaryFailures.length) {
      loadWarnings.value.push(
        `Your ${primaryFailures[0]} could not be loaded. The rest of your dashboard is still available.`,
      )
    }
  } catch (error) {
    loadError.value = error.message || 'Your dashboard could not be loaded.'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  loadDashboard()
  loadGoals()
  loadTodayHydration()
  refreshWeeklyPlan()
  window.addEventListener(weeklyPlanUpdatedEvent, refreshWeeklyPlan)
  window.addEventListener(hydrationUpdatedEvent, refreshTodayHydration)
})

onUnmounted(() => {
  window.removeEventListener(weeklyPlanUpdatedEvent, refreshWeeklyPlan)
  window.removeEventListener(hydrationUpdatedEvent, refreshTodayHydration)
})
</script>

<template>
  <main class="app-shell">
    <!-- Sidebar -->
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
          <div class="sidebar-card-icon"><AppIcon name="coach" :size="25" /></div>

          <h3>
            Train.<br />
            Track.<br />
            Improve.
          </h3>

          <p>Build better habits and keep your progress in one place.</p>
        </div>

        <button type="button" class="logout-button" @click="handleLogout">Logout</button>
      </div>
    </aside>

    <!-- Main Content -->
    <section class="main-content">
      <header class="topbar">
        <div>
          <p class="welcome-label">WELCOME BACK</p>
          <h1>Dashboard</h1>
          <p>Here is an overview of your RepVelta activity.</p>
        </div>

        <UserProfileBadge />
      </header>

      <div v-if="isLoading" class="state-card" aria-live="polite">
        <div class="spinner"></div>
        <div>
          <strong>Loading your dashboard</strong>
          <p>Bringing your latest training and nutrition data together.</p>
        </div>
      </div>

      <div v-else-if="loadError" class="state-card error-state" role="alert">
        <div>
          <strong>Dashboard could not be loaded</strong>
          <p>{{ loadError }}</p>
        </div>
        <button type="button" @click="loadDashboard">Try again</button>
      </div>

      <template v-else>
        <div v-if="loadWarnings.length" class="partial-warning" role="status">
          <strong>Some information could not be refreshed</strong>
          <p v-for="warning in loadWarnings" :key="warning">{{ warning }}</p>
          <button type="button" @click="loadDashboard">Try again</button>
        </div>

        <section v-if="showOnboarding" class="onboarding-card" aria-labelledby="onboarding-heading">
          <div class="onboarding-heading">
            <div>
              <p>GETTING STARTED</p>
              <h2 id="onboarding-heading">Build your RepVelta profile</h2>
              <span>{{ completedOnboardingSteps }} of {{ onboardingSteps.length }} steps complete</span>
            </div>
            <div
              class="onboarding-progress"
              role="progressbar"
              :aria-valuenow="completedOnboardingSteps"
              aria-valuemin="0"
              :aria-valuemax="onboardingSteps.length"
            >
              <span :style="{ width: `${(completedOnboardingSteps / onboardingSteps.length) * 100}%` }"></span>
            </div>
          </div>

          <div class="onboarding-steps">
            <RouterLink
              v-for="step in onboardingSteps"
              :key="step.label"
              :to="step.to"
              class="onboarding-step"
              :class="{ complete: step.complete }"
            >
              <span class="step-status">{{ step.complete ? '✓' : '→' }}</span>
              <div><strong>{{ step.label }}</strong><p>{{ step.description }}</p></div>
            </RouterLink>
          </div>
        </section>

        <!-- Display a summary of the user's workout activity. -->
        <section class="summary-grid">
          <article class="summary-card blue-card">
            <p>Total Workouts</p>

            <div class="summary-value">
              {{ workouts.length }}
            </div>

            <span>Training sessions saved</span>
          </article>

          <article class="summary-card yellow-card">
            <p>Total Exercises</p>

            <div class="summary-value">
              {{ totalExercises }}
            </div>

            <span>Exercises recorded</span>
          </article>

          <article class="summary-card lime-card">
            <p>Latest Workout</p>

            <div class="summary-date">
              {{ latestWorkout }}
            </div>

            <span>Most recent session</span>
          </article>
        </section>

        <section class="goals-grid" aria-label="Your goals">
          <article class="goal-card training-goal">
            <p>Weekly Goal</p>

            <div class="goal-heading">
              <strong>{{ currentWeekWorkouts }}</strong>
              <span>/ {{ weeklyWorkoutGoal }} sessions</span>
            </div>

            <div
              class="goal-progress"
              role="progressbar"
              :aria-valuenow="weeklyGoalProgress"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <span :style="{ width: `${weeklyGoalProgress}%` }"></span>
            </div>

            <span>{{
              workoutsRemaining
                ? `${workoutsRemaining} workout${workoutsRemaining === 1 ? '' : 's'} remaining`
                : 'Weekly goal reached'
            }}</span>
            <RouterLink to="/account?section=profile" class="goal-link"
              >Edit workout goal →</RouterLink
            >
          </article>

          <article class="goal-card nutrition-goal">
            <p>Today’s Calories</p>

            <div class="goal-heading">
              <strong>{{ todayCalories.toLocaleString('en-AU') }}</strong>
              <span>/ {{ dailyCalorieGoal.toLocaleString('en-AU') }} kcal</span>
            </div>

            <div
              class="goal-progress calorie-progress"
              role="progressbar"
              :aria-valuenow="calorieGoalProgress"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <span :style="{ width: `${calorieGoalProgress}%` }"></span>
            </div>

            <span>{{ calorieGoalMessage }}</span>
            <RouterLink to="/nutrition" class="goal-link">Log nutrition →</RouterLink>
          </article>

          <article class="goal-card body-goal">
            <p>Body Progress</p>

            <div class="goal-heading">
              <strong>{{ latestBodyWeight === null ? '—' : latestBodyWeight }}</strong>
              <span>{{ latestBodyWeight === null ? 'No weight yet' : 'kg latest' }}</span>
            </div>

            <div
              class="goal-progress body-progress"
              role="progressbar"
              :aria-valuenow="bodyGoalProgress"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <span :style="{ width: `${bodyGoalProgress}%` }"></span>
            </div>

            <span>{{ bodyGoalMessage }}</span>
            <small class="goal-detail">{{ bodyTrendMessage }}</small>
            <RouterLink to="/body" class="goal-link">View body metrics →</RouterLink>
          </article>

          <article class="goal-card hydration-goal">
            <p>Today’s Water</p>

            <div class="goal-heading">
              <strong>{{ todayHydration.intakeMl.toLocaleString('en-AU') }}</strong>
              <span>/ {{ todayHydration.goalMl.toLocaleString('en-AU') }} ml</span>
            </div>

            <div
              class="goal-progress hydration-progress"
              role="progressbar"
              :aria-valuenow="hydrationProgress"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <span :style="{ width: `${hydrationProgress}%` }"></span>
            </div>

            <span>{{ hydrationMessage }}</span>
            <small class="goal-detail">Saved on this device</small>
            <RouterLink to="/nutrition" class="goal-link">Track water →</RouterLink>
          </article>
        </section>

        <section class="recent-card" aria-labelledby="recent-workouts-heading">
          <div class="recent-heading">
            <div>
              <p>RECENT ACTIVITY</p>
              <h2 id="recent-workouts-heading">Your latest workouts</h2>
            </div>
            <RouterLink to="/progress">View all progress →</RouterLink>
          </div>

          <div v-if="recentWorkouts.length" class="recent-list">
            <article
              v-for="workout in recentWorkouts"
              :key="workout.workoutId"
              class="recent-workout"
            >
              <time :datetime="workout.date">{{ formatDate(workout.date) }}</time>
              <div>
                <strong>{{ workout.exercises?.length ?? 0 }} exercises</strong>
                <p>{{ workoutTitle(workout) }}</p>
              </div>
              <RouterLink
                to="/progress"
                :aria-label="`View workout from ${formatDate(workout.date)}`"
                >→</RouterLink
              >
            </article>
          </div>

          <div v-else class="recent-empty">
            <strong>No workouts saved yet</strong>
            <p>Your latest sessions will appear here after you save a workout.</p>
            <RouterLink to="/workout">Start your first workout</RouterLink>
          </div>
        </section>

        <section v-if="weeklyPlan" class="ai-plan-card">
        <div class="ai-plan-icon"><AppIcon name="coach" :size="27" /></div>
          <div class="ai-plan-copy">
            <p class="ai-plan-label">TODAY’S AI PLAN</p>
            <h2>
              {{
                todayPlan
                  ? `Day ${todayPlan.dayNumber}${todayPlan.completed ? ' · Completed' : ''}`
                  : 'Weekly plan saved'
              }}
            </h2>
            <p v-if="todayPlan">{{ todayPlan.details }}</p>
            <p v-else>
              Your saved plan covers {{ weeklyPlan.startDate }} to {{ weeklyPlan.endDate }}. Ask
              your coach to create a new plan when you are ready.
            </p>
            <p v-if="planActionError" class="plan-action-error">{{ planActionError }}</p>
          </div>
          <div class="ai-plan-actions">
            <RouterLink v-if="todayPlan" to="/workout?fromPlan=1" class="plan-primary-action"
              >Start workout</RouterLink
            >
            <button
              v-if="todayPlan"
              type="button"
              :disabled="isUpdatingPlan"
              class="plan-complete-action"
              @click="toggleTodayPlan"
            >
              {{ todayPlan.completed ? 'Mark incomplete' : 'Mark complete' }}
            </button>
            <RouterLink to="/plan" class="plan-secondary-action">View plan</RouterLink>
          </div>
        </section>

        <!-- Main actions -->
        <section class="feature-grid">
          <RouterLink to="/workout" class="feature-card">
            <div class="feature-icon blue-icon"><AppIcon name="workout" :size="27" /></div>

            <div>
              <h2>Today's Workout</h2>
              <p>Add exercises, record sets and reps, and save your workout.</p>
            </div>

            <span class="arrow">→</span>
          </RouterLink>

          <RouterLink to="/nutrition" class="feature-card">
            <div class="feature-icon yellow-icon"><AppIcon name="nutrition" :size="27" /></div>

            <div>
              <h2>Nutrition</h2>
              <p>Track meals and keep your nutrition information organised.</p>
            </div>

            <span class="arrow">→</span>
          </RouterLink>

          <RouterLink to="/progress" class="feature-card">
            <div class="feature-icon lime-icon"><AppIcon name="progress" :size="27" /></div>

            <div>
              <h2>Progress</h2>
              <p>Review your training history and monitor your progress.</p>
            </div>

            <span class="arrow">→</span>
          </RouterLink>

          <RouterLink to="/body" class="feature-card">
            <div class="feature-icon pink-icon"><AppIcon name="body" :size="27" /></div>

            <div>
              <h2>Body Metrics</h2>
              <p>Track weight, body fat, and waist measurements over time.</p>
            </div>

            <span class="arrow">→</span>
          </RouterLink>
        </section>

        <!-- Motivation card -->
        <section class="motivation-card">
          <div>
            <p class="motivation-label">REPVELTA DAILY</p>

            <h2>Small progress is still progress.</h2>

            <p>Stay consistent, keep tracking, and let your data show how far you've come.</p>
          </div>

          <RouterLink to="/workout" class="start-button"> Start Workout </RouterLink>
        </section>
      </template>
    </section>
  </main>
</template>

<style scoped>
* {
  box-sizing: border-box;
}

.app-shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 270px 1fr;
  background: #f1f5f2;
  color: #172033;
  font-family: Inter, Arial, Helvetica, sans-serif;
}

/* Sidebar */

.sidebar {
  min-height: 100vh;
  padding: 36px 28px;
  background: #fffefd;
  border-right: 1px solid #dfe8e2;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 46px;
  font-size: 1.5rem;
  font-weight: 800;
}

.brand-mark {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: #cbed63;
  color: #17352c;
  display: grid;
  place-items: center;
  font-weight: 900;
}

.nav-menu {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 12px;
  text-decoration: none;
  color: #52615d;
  font-size: 1.06rem;
  font-weight: 500;
}

.nav-item:hover {
  background: #eef4ef;
}

.nav-item.router-link-exact-active {
  background: #dff09b;
  color: #17352c;
  font-weight: 700;
}

.sidebar-card {
  padding: 22px;
  border-radius: 18px;
  background: #e5f0e8;
  border: 1px solid #d4e4d9;
}

.sidebar-card-icon {
  font-size: 1.35rem;
  margin-bottom: 14px;
}

.sidebar-card h3 {
  margin: 0;
  font-size: 1.45rem;
  line-height: 1.08;
}

.sidebar-card p {
  margin: 12px 0 0;
  color: #536760;
  font-size: 1rem;
  line-height: 1.55;
}

.logout-button {
  width: 100%;
  margin-top: 18px;
  min-height: 48px;
  padding: 13px 16px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: #52615d;
  font-size: 1.12rem;
  font-weight: 700;
  cursor: pointer;
}

.logout-button:hover {
  background: #eef4ef;
}

/* Main */

.main-content {
  padding: 42px 50px 60px;
  max-width: 1500px;
  width: 100%;
  margin: 0 auto;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
  margin-bottom: 34px;
}

.welcome-label {
  margin: 0 0 7px !important;
  font-size: 0.9rem !important;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #8a929f !important;
}

.topbar h1 {
  margin: 0;
  font-size: 2.6rem;
}

.topbar > div > p {
  margin: 7px 0 0;
  color: #7a8391;
  font-size: 1.1rem;
}

.profile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 16px;
  border-radius: 999px;
  background: #fffefd;
  border: 1px solid #e7e9ed;
  color: inherit;
  text-decoration: none;
  transition:
    border-color 0.2s ease,
    transform 0.2s ease;
}

.profile:hover {
  border-color: #b8ca75;
  transform: translateY(-1px);
}

.profile-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: #e2f58b;
  display: grid;
  place-items: center;
  font-weight: 800;
}

.profile strong {
  font-size: 1rem;
}

.profile p {
  margin: 2px 0 0;
  font-size: 0.88rem;
  color: #8b93a0;
}

.state-card {
  min-height: 180px;
  padding: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  border: 1px solid #d6e2da;
  border-radius: 20px;
  background: #fffefd;
  text-align: left;
}

.state-card strong {
  font-size: 1.2rem;
}
.state-card p {
  margin: 6px 0 0;
  color: #64736e;
  font-size: 1rem;
}
.state-card button {
  padding: 12px 18px;
  border: 0;
  border-radius: 11px;
  background: #173f34;
  color: white;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}
.error-state {
  justify-content: space-between;
  border-color: #efc4bd;
  background: #fff5f3;
}
.partial-warning {
  margin-bottom: 22px;
  padding: 17px 19px;
  border: 1px solid #e4d29a;
  border-radius: 14px;
  background: #fff9df;
  color: #5f5125;
}
.partial-warning strong { display: block; margin-bottom: 6px; font-size: 1rem; }
.partial-warning p { margin: 4px 0; font-size: .94rem; line-height: 1.45; }
.partial-warning button { margin-top: 10px; padding: 8px 12px; border: 1px solid #cbb873; border-radius: 9px; background: #fff; color: #5f5125; font: inherit; font-size: .88rem; font-weight: 800; cursor: pointer; }
.onboarding-card { margin-bottom: 24px; padding: 25px; border: 1px solid #cadba7; border-radius: 20px; background: linear-gradient(135deg, #f9fce9, #edf5e8); }
.onboarding-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 19px; }
.onboarding-heading p { margin: 0 0 5px; color: #6d7b52; font-size: .78rem; font-weight: 850; letter-spacing: .1em; }
.onboarding-heading h2 { margin: 0 0 5px; font-size: 1.45rem; }
.onboarding-heading > div > span { color: #637067; font-size: .9rem; font-weight: 700; }
.onboarding-progress { width: min(280px, 32%); height: 10px; overflow: hidden; border-radius: 999px; background: rgba(36, 76, 64, .12); }
.onboarding-progress span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #7fa33f, #cbed63); transition: width .25s ease; }
.onboarding-steps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.onboarding-step { min-width: 0; padding: 14px; display: grid; grid-template-columns: 32px minmax(0, 1fr); gap: 10px; align-items: start; border: 1px solid rgba(55, 84, 72, .13); border-radius: 13px; background: rgba(255, 255, 255, .74); color: #253f36; text-decoration: none; transition: border-color .17s ease, transform .17s ease; }
.onboarding-step:hover { border-color: #91ad43; transform: translateY(-2px); }
.step-status { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 9px; background: #dff09b; color: #244c40; font-size: .9rem; font-weight: 900; }
.onboarding-step.complete { background: rgba(244, 247, 242, .72); color: #64716c; }
.onboarding-step.complete .step-status { background: #dce8e1; color: #315e51; }
.onboarding-step strong { display: block; font-size: .92rem; line-height: 1.25; }
.onboarding-step p { margin: 5px 0 0; color: #68756f; font-size: .78rem; line-height: 1.4; }
.spinner {
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border: 4px solid #dfe8e2;
  border-top-color: #79a337;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* Summary */

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
  margin-bottom: 24px;
}

.summary-card {
  min-height: 180px;
  border-radius: 20px;
  padding: 26px;
}

.summary-card > p {
  margin: 0 0 26px;
  font-size: 1.02rem;
  font-weight: 700;
}

.summary-card h2 {
  margin: 0;
  font-size: 1.35rem;
}

.summary-card span {
  display: block;
  margin-top: 8px;
  color: #66717f;
  font-size: 0.95rem;
}

.blue-card {
  background: #dcefea;
}

.yellow-card {
  background: #fff1a8;
}

.lime-card {
  background: #e2f58b;
}

.goals-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
  margin-bottom: 24px;
}

.goal-card {
  position: relative;
  min-height: 190px;
  padding: 26px;
  border: 1px solid #d6e2da;
  border-radius: 20px;
}

.training-goal {
  background: #e5f0e8;
}

.nutrition-goal {
  background: #fff3bd;
}

.body-goal {
  background: #f6e4ea;
}

.hydration-goal {
  border-color: #cfe2e2;
  background: #e2f2f3;
}

.hydration-progress span {
  background: linear-gradient(90deg, #65abb2, #8ed9df);
}

.goal-card > p {
  margin: 0 0 18px;
  font-size: 1.02rem;
  font-weight: 750;
}

.goal-card > span {
  display: block;
  margin-top: 9px;
  color: #52615d;
  font-size: 0.95rem;
}

.goal-heading {
  display: flex;
  align-items: baseline;
  gap: 7px;
}

.goal-heading strong {
  font-size: 3rem;
  line-height: 1;
}

.goal-heading span {
  display: inline;
  margin: 0;
  color: #52615d;
  font-size: 1rem;
  font-weight: 700;
}

.goal-progress {
  height: 10px;
  margin-top: 20px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(23, 63, 52, 0.12);
}

.goal-progress span {
  display: block;
  height: 100%;
  margin: 0;
  border-radius: inherit;
  background: #79a337;
  transition: width 0.3s ease;
}

.calorie-progress span {
  background: #d19b2d;
}

.body-progress span {
  background: #b85d7b;
}

.goal-detail {
  display: block;
  margin-top: 6px;
  color: #6c6670;
  font-size: 0.86rem;
  font-weight: 650;
  line-height: 1.35;
}

.goal-link {
  position: absolute;
  top: 24px;
  right: 26px;
  color: #315e51;
  font-size: 0.92rem;
  font-weight: 800;
  text-decoration: none;
}

.goal-link:hover {
  text-decoration: underline;
}

.recent-card {
  margin-bottom: 24px;
  padding: 26px;
  border: 1px solid #d6e2da;
  border-radius: 20px;
  background: #fffefd;
}

.recent-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 20px;
}
.recent-heading p {
  margin: 0 0 6px;
  color: #6f7c77;
  font-size: 0.86rem;
  font-weight: 850;
  letter-spacing: 0.09em;
}
.recent-heading h2 {
  margin: 0;
  font-size: 1.45rem;
}
.recent-heading > a {
  color: #315e51;
  font-size: 0.96rem;
  font-weight: 800;
  text-decoration: none;
}
.recent-heading > a:hover {
  text-decoration: underline;
}
.recent-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.recent-workout {
  min-width: 0;
  padding: 18px;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 12px;
  border: 1px solid #e1e8e3;
  border-radius: 15px;
  background: #f6f8f6;
}
.recent-workout time {
  grid-column: 1 / -1;
  color: #617069;
  font-size: 0.9rem;
  font-weight: 750;
}
.recent-workout strong {
  font-size: 1.05rem;
}
.recent-workout p {
  margin: 6px 0 0;
  overflow: hidden;
  color: #64736e;
  font-size: 0.94rem;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.recent-workout > a {
  align-self: center;
  color: #315e51;
  font-size: 1.35rem;
  font-weight: 900;
  text-decoration: none;
}
.recent-empty {
  padding: 24px;
  border-radius: 15px;
  background: #f3f7f4;
  text-align: center;
}
.recent-empty p {
  margin: 7px 0 14px;
  color: #64736e;
}
.recent-empty a {
  color: #315e51;
  font-weight: 800;
}

.ai-plan-card {
  margin-bottom: 24px;
  padding: 24px 26px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 18px;
  border: 1px solid #cdddb2;
  border-radius: 20px;
  background: linear-gradient(135deg, #eef6dc 0%, #e4f0e9 100%);
}

.ai-plan-icon {
  width: 52px;
  height: 52px;
  display: grid;
  place-items: center;
  border-radius: 15px;
  background: #cbed63;
  color: #17352c;
  font-size: 1.35rem;
  font-weight: 900;
}
.ai-plan-label {
  margin: 0 0 6px;
  color: #527064;
  font-size: 0.85rem;
  font-weight: 850;
  letter-spacing: 0.09em;
}
.ai-plan-copy h2 {
  margin: 0;
  font-size: 1.4rem;
}
.ai-plan-copy > p:last-child {
  margin: 7px 0 0;
  color: #52615d;
  font-size: 1rem;
  line-height: 1.55;
}
.ai-plan-actions {
  display: flex;
  gap: 9px;
}
.ai-plan-actions a,
.ai-plan-actions button {
  padding: 12px 16px;
  border-radius: 11px;
  font: inherit;
  font-size: 0.95rem;
  font-weight: 800;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.plan-primary-action {
  background: #173f34;
  color: #fff;
}
.plan-secondary-action {
  border: 1px solid #bfd0c5;
  background: #fffefd;
  color: #315e51;
}
.plan-complete-action {
  border: 1px solid #9ebc49;
  background: #cbed63;
  color: #17352c;
}
.plan-complete-action:disabled {
  opacity: 0.6;
  cursor: wait;
}
.ai-plan-copy .plan-action-error {
  color: #a52b20;
  font-weight: 700;
}

/* Features */

.feature-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.feature-card {
  position: relative;
  min-height: 250px;
  padding: 28px;
  border: 1px solid #e7e9ec;
  border-radius: 20px;
  background: #fffefd;
  color: #172033;
  text-decoration: none;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.feature-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 12px 28px rgba(23, 32, 51, 0.07);
}

.feature-icon {
  width: 52px;
  height: 52px;
  margin-bottom: 32px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  font-size: 1.25rem;
  font-weight: 800;
}

.blue-icon {
  background: #dcefea;
}

.yellow-icon {
  background: #fff1a8;
}

.lime-icon {
  background: #e2f58b;
}

.pink-icon {
  background: #f6dfe7;
}

.feature-card h2 {
  margin: 0;
  font-size: 1.35rem;
}

.feature-card p {
  margin: 9px 0 0;
  color: #79828f;
  font-size: 1.02rem;
  line-height: 1.6;
}

.arrow {
  position: absolute;
  right: 22px;
  bottom: 20px;
  font-size: 1.35rem;
}

/* Motivation */

.motivation-card {
  margin-top: 24px;
  padding: 34px;
  border-radius: 20px;
  background: linear-gradient(135deg, #245247 0%, #34705c 100%);
  border: 1px solid rgba(203, 237, 99, 0.18);
  box-shadow: 0 16px 32px rgba(36, 82, 71, 0.14);
  color: white;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
}

.motivation-label {
  margin: 0 0 10px;
  color: #cbed63;
  font-size: 0.9rem;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.motivation-card h2 {
  margin: 0;
  font-size: 1.8rem;
}

.motivation-card > div > p:last-child {
  margin: 10px 0 0;
  max-width: 600px;
  color: #e2eee8;
  font-size: 1.05rem;
  line-height: 1.55;
}

.start-button {
  flex-shrink: 0;
  padding: 14px 22px;
  border-radius: 12px;
  background: #cbed63;
  color: #17352c;
  font-size: 1.05rem;
  text-decoration: none;
  font-weight: 800;
}

/* Responsive */

@media (max-width: 1250px) {
  .goals-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 1000px) {
  .app-shell {
    grid-template-columns: 1fr;
  }

  .sidebar {
    display: none;
  }

  .summary-grid,
  .goals-grid,
  .recent-list,
  .feature-grid,
  .onboarding-steps {
    grid-template-columns: 1fr;
  }

  .onboarding-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .onboarding-progress {
    width: 100%;
  }
}

@media (max-width: 650px) {
  .main-content {
    padding: 24px 16px 40px;
  }

  .profile {
    display: none;
  }

  .motivation-card {
    align-items: flex-start;
    flex-direction: column;
  }

  .ai-plan-card {
    grid-template-columns: auto 1fr;
  }
  .ai-plan-actions {
    grid-column: 1 / -1;
  }
  .recent-heading {
    align-items: flex-start;
    flex-direction: column;
  }
  .state-card,
  .error-state {
    align-items: flex-start;
    flex-direction: column;
  }
}

.summary-value {
  font-size: 3rem;
  font-weight: 800;
  line-height: 1;
}

.summary-date {
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.2;
}
</style>
