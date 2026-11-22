<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import BrandMark from '../components/BrandMark.vue'
import AppNavigation from '../components/AppNavigation.vue'
import UserAvatar from '../components/UserAvatar.vue'
import { API_BASE_URL } from '../config/appConfig'
import { fetchWithTimeout } from '../services/apiClient'
import {
  deleteCurrentProfilePreferences,
  loadCurrentProfilePreferences,
  loadProfilePreferences,
  saveCurrentProfilePreferences,
} from '../services/profilePreferences'
import { clearCurrentUserActivityDrafts } from '../services/activityDrafts'
import { clearCurrentUserBodyMetrics, loadBodyProgress } from '../services/bodyMetrics'
import { clearCoachConversation, loadCoachConversation } from '../services/coachConversation'
import { clearCurrentUserHydration, syncHydrationHistory } from '../services/hydration'
import {
  clearCurrentUserMealTemplates,
  getMealTemplateKey,
  loadMealTemplates,
} from '../services/mealTemplates'
import { clearCurrentUserWeeklyPlanCache, loadWeeklyPlan } from '../services/weeklyPlan'
import {
  clearCurrentUserWorkoutTemplates,
  getWorkoutTemplateKey,
  loadWorkoutTemplates,
} from '../services/workoutTemplates'
import {
  deleteUser,
  fetchAuthSession,
  fetchUserAttributes,
  getCurrentUser,
  confirmUserAttribute,
  sendUserAttributeVerificationCode,
  signOut,
  updateUserAttribute,
  updatePassword,
} from 'aws-amplify/auth'

const router = useRouter()
const route = useRoute()

const accountSections = ['profile', 'password', 'delete']
const currentSection = computed(() =>
  accountSections.includes(route.query.section) ? route.query.section : 'profile',
)

const email = ref('')
const username = ref('')
const displayName = ref('')
const weeklyWorkoutGoal = ref(3)
const dailyCalorieGoal = ref(2000)
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const profileMessage = ref('')
const passwordMessage = ref('')
const passwordError = ref('')
const pageError = ref('')
const isLoading = ref(true)
const isSavingProfile = ref(false)
const isSavingPassword = ref(false)
const isDeletingAccount = ref(false)
const isExportingData = ref(false)
const dataExportMessage = ref('')
const dataExportError = ref('')
const showEmailChange = ref(false)
const newEmail = ref('')
const emailVerificationCode = ref('')
const emailChangeStep = ref('email')
const emailChangeMessage = ref('')
const emailChangeError = ref('')
const isUpdatingEmail = ref(false)
const isResendingEmailCode = ref(false)

const API_URL = API_BASE_URL

const loadAccount = async () => {
  isLoading.value = true
  pageError.value = ''

  try {
    const [user, attributes] = await Promise.all([
      getCurrentUser(),
      fetchUserAttributes(),
    ])

    username.value = user.username
    email.value =
      attributes.email || user.signInDetails?.loginId || 'Email unavailable'

    const localProfile = loadProfilePreferences(user.username)
    const profile = await loadCurrentProfilePreferences()

    if (profile.profileConfigured || localProfile.profileConfigured) {
      displayName.value = profile.displayName || ''
      weeklyWorkoutGoal.value = profile.weeklyWorkoutGoal ?? 3
      dailyCalorieGoal.value = profile.dailyCalorieGoal ?? 2000
    }
  } catch (error) {
    pageError.value = error.message || 'We could not load your account.'
  } finally {
    isLoading.value = false
  }
}

const saveProfile = async () => {
  profileMessage.value = ''

  const workoutGoal = Number(weeklyWorkoutGoal.value)
  const calorieGoal = Number(dailyCalorieGoal.value)

  if (
    !Number.isFinite(workoutGoal) ||
    workoutGoal < 1 ||
    workoutGoal > 14 ||
    !Number.isFinite(calorieGoal) ||
    calorieGoal < 500 ||
    calorieGoal > 10000
  ) {
    profileMessage.value = 'Please enter realistic workout and calorie goals.'
    return
  }

  isSavingProfile.value = true
  try {
    const result = await saveCurrentProfilePreferences({
      displayName: displayName.value.trim(),
      weeklyWorkoutGoal: workoutGoal,
      dailyCalorieGoal: calorieGoal,
    })
    profileMessage.value = result.cloudSynced
      ? 'Your preferences have been saved and synced across devices.'
      : 'Saved on this device. Cloud sync is temporarily unavailable.'
  } catch (error) {
    profileMessage.value = error.message || 'Your preferences could not be saved.'
  } finally {
    isSavingProfile.value = false
  }
}

const handleProfileUpdated = (event) => {
  const profile = event.detail

  if (!profile) return

  displayName.value = profile.displayName || ''
  weeklyWorkoutGoal.value = profile.weeklyWorkoutGoal ?? 3
  dailyCalorieGoal.value = profile.dailyCalorieGoal ?? 2000
}

const changePassword = async () => {
  passwordMessage.value = ''
  passwordError.value = ''

  if (!currentPassword.value) {
    passwordError.value = 'Enter your current password.'
    return
  }

  if (newPassword.value.length < 8) {
    passwordError.value = 'Your new password must contain at least 8 characters.'
    return
  }

  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = 'The new passwords do not match.'
    return
  }

  isSavingPassword.value = true

  try {
    await updatePassword({
      oldPassword: currentPassword.value,
      newPassword: newPassword.value,
    })

    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    passwordMessage.value = 'Your password has been updated.'
  } catch (error) {
    passwordError.value =
      error.name === 'NotAuthorizedException'
        ? 'Your current password is incorrect.'
        : error.message || 'We could not update your password.'
  } finally {
    isSavingPassword.value = false
  }
}

const resetEmailChange = () => {
  showEmailChange.value = false
  newEmail.value = ''
  emailVerificationCode.value = ''
  emailChangeStep.value = 'email'
  emailChangeMessage.value = ''
  emailChangeError.value = ''
}

const emailErrorMessage = (error, fallback) => {
  if (error?.name === 'AliasExistsException') {
    return 'This email address is already connected to another account.'
  }
  if (error?.name === 'CodeMismatchException') return 'The verification code is incorrect.'
  if (error?.name === 'ExpiredCodeException') {
    return 'This verification code has expired. Request a new code.'
  }
  if (error?.name === 'LimitExceededException') {
    return 'Too many attempts were made. Please wait before trying again.'
  }
  return error?.message || fallback
}

const requestEmailChange = async () => {
  if (isUpdatingEmail.value) return

  emailChangeMessage.value = ''
  emailChangeError.value = ''
  const requestedEmail = newEmail.value.trim().toLowerCase()

  if (!/^\S+@\S+\.\S+$/.test(requestedEmail)) {
    emailChangeError.value = 'Enter a valid email address.'
    return
  }
  if (requestedEmail === email.value.toLowerCase()) {
    emailChangeError.value = 'Enter an email address different from your current one.'
    return
  }

  isUpdatingEmail.value = true

  try {
    const result = await updateUserAttribute({
      userAttribute: { attributeKey: 'email', value: requestedEmail },
    })

    newEmail.value = requestedEmail
    if (result.isUpdated || result.nextStep.updateAttributeStep === 'DONE') {
      email.value = requestedEmail
      emailChangeMessage.value = 'Your sign-in email has been updated.'
      emailChangeStep.value = 'complete'
    } else {
      const destination = result.nextStep.codeDeliveryDetails?.destination
      emailChangeStep.value = 'code'
      emailChangeMessage.value = destination
        ? `A verification code was sent to ${destination}.`
        : 'A verification code was sent to your new email address.'
    }
  } catch (error) {
    emailChangeError.value = emailErrorMessage(error, 'We could not start the email change.')
  } finally {
    isUpdatingEmail.value = false
  }
}

const confirmEmailChange = async () => {
  if (isUpdatingEmail.value) return

  emailChangeMessage.value = ''
  emailChangeError.value = ''
  const code = emailVerificationCode.value.trim()

  if (!code) {
    emailChangeError.value = 'Enter the verification code from your email.'
    return
  }

  isUpdatingEmail.value = true

  try {
    await confirmUserAttribute({ userAttributeKey: 'email', confirmationCode: code })
    email.value = newEmail.value
    emailVerificationCode.value = ''
    emailChangeStep.value = 'complete'
    emailChangeMessage.value = 'Your email has been verified and updated. Use it the next time you sign in.'
  } catch (error) {
    emailChangeError.value = emailErrorMessage(error, 'We could not verify the new email.')
  } finally {
    isUpdatingEmail.value = false
  }
}

const resendEmailCode = async () => {
  if (isResendingEmailCode.value) return

  emailChangeMessage.value = ''
  emailChangeError.value = ''
  isResendingEmailCode.value = true

  try {
    await sendUserAttributeVerificationCode({ userAttributeKey: 'email' })
    emailChangeMessage.value = 'A new verification code was sent.'
  } catch (error) {
    emailChangeError.value = emailErrorMessage(error, 'We could not send another code.')
  } finally {
    isResendingEmailCode.value = false
  }
}

const handleLogout = async () => {
  await signOut()
  router.push('/login')
}

const downloadAccountData = async () => {
  if (isExportingData.value) return

  isExportingData.value = true
  dataExportMessage.value = ''
  dataExportError.value = ''

  try {
    const session = await fetchAuthSession()
    const idToken = session.tokens?.idToken?.toString()

    if (!idToken) throw new Error('Your session has expired. Please sign in again.')

    const fetchRecords = async (path, property) => {
      const response = await fetchWithTimeout(`${API_URL}${path}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      })
      const result = await response.json()

      if (!response.ok) throw new Error(result.message || `${property} could not be loaded.`)
      return Array.isArray(result) ? result : (result[property] ?? [])
    }

    const results = await Promise.allSettled([
      fetchRecords('/workouts', 'workouts'),
      fetchRecords('/nutrition', 'nutrition'),
      loadBodyProgress(),
      loadWeeklyPlan(),
      loadCoachConversation(),
      getWorkoutTemplateKey().then(loadWorkoutTemplates),
      getMealTemplateKey().then(loadMealTemplates),
      syncHydrationHistory(username.value),
    ])
    const warnings = []
    const resultValue = (index, fallback, label) => {
      const result = results[index]

      if (result.status === 'fulfilled') return result.value
      warnings.push(`${label} could not be included.`)
      return fallback
    }
    const exportData = {
      format: 'RepVelta account export',
      version: 1,
      exportedAt: new Date().toISOString(),
      account: {
        username: username.value,
        email: email.value,
        profile: {
          displayName: displayName.value,
          weeklyWorkoutGoal: weeklyWorkoutGoal.value,
          dailyCalorieGoal: dailyCalorieGoal.value,
        },
      },
      workouts: resultValue(0, [], 'Workout history'),
      nutrition: resultValue(1, [], 'Nutrition history'),
      bodyProgress: resultValue(2, { metrics: [], goal: null }, 'Body progress'),
      weeklyPlan: resultValue(3, null, 'Weekly plan'),
      coachConversation: resultValue(4, [], 'AI Coach conversation'),
      workoutTemplates: resultValue(5, [], 'Workout templates'),
      mealTemplates: resultValue(6, [], 'Meal templates'),
      hydration: resultValue(7, [], 'Hydration history'),
      warnings,
    }
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json;charset=utf-8',
    })
    const downloadUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = downloadUrl
    link.download = `repvelta-account-data-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(downloadUrl)
    dataExportMessage.value = warnings.length
      ? `Your data file was downloaded with ${warnings.length} warning${warnings.length === 1 ? '' : 's'}. See the warnings field in the file.`
      : 'Your account data was downloaded successfully.'
  } catch (error) {
    dataExportError.value = error.message || 'Your account data could not be downloaded.'
  } finally {
    isExportingData.value = false
  }
}

const handleDeleteAccount = async () => {
  const confirmed = window.confirm(
    'Delete your RepVelta account and all cloud and device data permanently, including workouts, nutrition, body metrics, hydration, templates, plans, and AI Coach history? This cannot be undone.',
  )

  if (!confirmed) return

  isDeletingAccount.value = true
  pageError.value = ''

  try {
    await deleteCurrentProfilePreferences()
    await Promise.all([
      clearCurrentUserActivityDrafts(),
      clearCurrentUserBodyMetrics(),
      clearCoachConversation(),
      clearCurrentUserHydration(),
      clearCurrentUserMealTemplates(),
      clearCurrentUserWeeklyPlanCache(),
      clearCurrentUserWorkoutTemplates(),
    ])
    await deleteUser()
    router.push('/register')
  } catch (error) {
    pageError.value = error.message || 'We could not delete your account.'
  } finally {
    isDeletingAccount.value = false
  }
}

onMounted(() => {
  loadAccount()
  window.addEventListener('repvelta-profile-updated', handleProfileUpdated)
})

onBeforeUnmount(() => {
  window.removeEventListener('repvelta-profile-updated', handleProfileUpdated)
})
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

        <div class="account-subnav" aria-label="Account settings">
            <RouterLink
              :to="{ path: '/account', query: { section: 'profile' } }"
              :class="['account-subnav-item', { active: currentSection === 'profile' }]"
            >
              Profile and goals
            </RouterLink>

            <RouterLink
              :to="{ path: '/account', query: { section: 'password' } }"
              :class="['account-subnav-item', { active: currentSection === 'password' }]"
            >
              Change password
            </RouterLink>

            <RouterLink
              :to="{ path: '/account', query: { section: 'delete' } }"
              :class="['account-subnav-item danger-subnav-item', { active: currentSection === 'delete' }]"
            >
              Delete account
            </RouterLink>
        </div>
      </div>

      <div>
        <div class="sidebar-card">
          <div class="sidebar-card-icon">✦</div>
          <h3>Your account.<br />Your goals.</h3>
          <p>Keep your personal settings and security details up to date.</p>
        </div>

        <button type="button" class="logout-button" @click="handleLogout">
          Logout
        </button>
      </div>
    </aside>

    <section class="main-content">
      <header class="topbar">
        <div>
          <p class="eyebrow">ACCOUNT SETTINGS</p>
          <h1>My Account</h1>
          <p>Manage your profile, goals, and account security.</p>
        </div>

        <RouterLink to="/dashboard" class="back-link">← Back to Dashboard</RouterLink>
      </header>

      <div v-if="isLoading" class="state-card">Loading your account...</div>

      <div v-else-if="pageError" class="alert error-alert">{{ pageError }}</div>

      <template v-else>
        <section class="account-summary">
          <UserAvatar :label="displayName || email || 'RepVelta Member'" :size="68" />
          <div>
            <h2>{{ displayName || 'RepVelta Member' }}</h2>
            <p>{{ email }}</p>
          </div>
        </section>

        <section class="settings-panel">
          <article v-if="currentSection === 'profile'" class="settings-card profile-card">
            <div class="card-heading">
              <div>
                <p class="eyebrow">PREFERENCES</p>
                <h2>Profile and goals</h2>
              </div>
              <span class="card-icon">◎</span>
            </div>

            <form class="settings-form" @submit.prevent="saveProfile">
              <div class="form-group">
                <label for="displayName">Display name</label>
                <input id="displayName" v-model="displayName" type="text" maxlength="40" placeholder="Your name" />
              </div>

              <div class="form-group">
                <label>Email address</label>
                <input :value="email" type="email" disabled />
                <small>This is your current verified sign-in email.</small>
              </div>

              <div class="email-management">
                <button
                  v-if="!showEmailChange"
                  type="button"
                  class="secondary-button"
                  @click="showEmailChange = true"
                >
                  Change email address
                </button>

                <div v-else class="email-change-panel">
                  <div class="email-change-heading">
                    <div>
                      <strong>Change sign-in email</strong>
                      <span>A verification code may be sent to the new address.</span>
                    </div>
                    <button type="button" @click="resetEmailChange">Cancel</button>
                  </div>

                  <label v-if="emailChangeStep === 'email'" class="email-change-field">
                    <span>New email address</span>
                    <input
                      v-model="newEmail"
                      type="email"
                      autocomplete="email"
                      placeholder="new@example.com"
                      @keydown.enter.prevent="requestEmailChange"
                    />
                  </label>

                  <label v-else-if="emailChangeStep === 'code'" class="email-change-field">
                    <span>Verification code</span>
                    <input
                      v-model="emailVerificationCode"
                      type="text"
                      inputmode="numeric"
                      autocomplete="one-time-code"
                      maxlength="12"
                      placeholder="Enter the code"
                      @keydown.enter.prevent="confirmEmailChange"
                    />
                  </label>

                  <p v-if="emailChangeMessage" class="email-change-message">
                    {{ emailChangeMessage }}
                  </p>
                  <p v-if="emailChangeError" class="email-change-message email-change-error" role="alert">
                    {{ emailChangeError }}
                  </p>

                  <div class="email-change-actions">
                    <button
                      v-if="emailChangeStep === 'email'"
                      type="button"
                      class="primary-button"
                      :disabled="isUpdatingEmail"
                      @click="requestEmailChange"
                    >
                      {{ isUpdatingEmail ? 'Sending...' : 'Send verification code' }}
                    </button>
                    <template v-else-if="emailChangeStep === 'code'">
                      <button
                        type="button"
                        class="primary-button"
                        :disabled="isUpdatingEmail"
                        @click="confirmEmailChange"
                      >
                        {{ isUpdatingEmail ? 'Verifying...' : 'Verify and update email' }}
                      </button>
                      <button
                        type="button"
                        class="secondary-button"
                        :disabled="isResendingEmailCode"
                        @click="resendEmailCode"
                      >
                        {{ isResendingEmailCode ? 'Sending...' : 'Send a new code' }}
                      </button>
                    </template>
                    <button
                      v-else
                      type="button"
                      class="primary-button"
                      @click="resetEmailChange"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>

              <div class="goal-grid">
                <div class="form-group">
                  <label for="workoutGoal">Weekly workout goal</label>
                  <input id="workoutGoal" v-model.number="weeklyWorkoutGoal" type="number" min="1" max="14" />
                </div>

                <div class="form-group">
                  <label for="calorieGoal">Daily calorie goal</label>
                  <input id="calorieGoal" v-model.number="dailyCalorieGoal" type="number" min="500" max="10000" step="50" />
                </div>
              </div>

              <p v-if="profileMessage" class="form-message">{{ profileMessage }}</p>

              <button type="submit" class="primary-button" :disabled="isSavingProfile">
                {{ isSavingProfile ? 'Saving...' : 'Save preferences' }}
              </button>
            </form>
          </article>

          <article v-else-if="currentSection === 'password'" class="settings-card security-card">
            <div class="card-heading">
              <div>
                <p class="eyebrow">SECURITY</p>
                <h2>Change password</h2>
              </div>
              <span class="card-icon">◇</span>
            </div>

            <form class="settings-form" @submit.prevent="changePassword">
              <div class="form-group">
                <label for="currentPassword">Current password</label>
                <input id="currentPassword" v-model="currentPassword" type="password" autocomplete="current-password" />
              </div>

              <div class="form-group">
                <label for="newPassword">New password</label>
                <input id="newPassword" v-model="newPassword" type="password" autocomplete="new-password" />
              </div>

              <div class="form-group">
                <label for="confirmPassword">Confirm new password</label>
                <input id="confirmPassword" v-model="confirmPassword" type="password" autocomplete="new-password" />
              </div>

              <p v-if="passwordError" class="form-message error-text">{{ passwordError }}</p>
              <p v-if="passwordMessage" class="form-message">{{ passwordMessage }}</p>

              <button type="submit" class="primary-button" :disabled="isSavingPassword">
                {{ isSavingPassword ? 'Updating...' : 'Update password' }}
              </button>
            </form>
          </article>

          <template v-else>
          <section class="data-export-card">
            <div>
              <p class="eyebrow">YOUR DATA</p>
              <h2>Download account data</h2>
              <p>Save a JSON copy of your profile, activity records, plans, templates, hydration, and AI Coach conversation before deleting your account.</p>
              <p v-if="dataExportMessage" class="export-message">{{ dataExportMessage }}</p>
              <p v-if="dataExportError" class="export-message export-error">{{ dataExportError }}</p>
            </div>
            <button
              type="button"
              class="export-data-button"
              :disabled="isExportingData"
              @click="downloadAccountData"
            >
              {{ isExportingData ? 'Preparing download...' : 'Download my data' }}
            </button>
          </section>

          <section class="danger-card">
            <div>
              <p class="eyebrow">DANGER ZONE</p>
              <h2>Delete account</h2>
              <p>Permanently delete your profile, workouts, nutrition records, body data, plans, hydration history, workout and meal templates, AI Coach conversation, Cognito account, and sign-in access. Your account cannot be restored after deletion.</p>
            </div>
            <button
              type="button"
              class="danger-button"
              :disabled="isDeletingAccount"
              @click="handleDeleteAccount"
            >
              {{ isDeletingAccount ? 'Deleting...' : 'Delete my account' }}
            </button>
          </section>
          </template>
        </section>
      </template>
    </section>
  </main>
</template>

<style scoped>
* { box-sizing: border-box; }
.app-shell { min-height: 100vh; display: grid; grid-template-columns: 270px 1fr; background: #f1f5f2; color: #172033; font-family: Inter, Arial, Helvetica, sans-serif; }
.sidebar { min-height: 100vh; padding: 36px 28px; border-right: 1px solid #dfe8e2; background: #fffefd; display: flex; flex-direction: column; justify-content: space-between; }
.brand { display: flex; align-items: center; gap: 12px; margin-bottom: 46px; font-size: 1.5rem; font-weight: 800; }
.brand-mark { width: 42px; height: 42px; border-radius: 12px; background: #cbed63; color: #17352c; display: grid; place-items: center; font-weight: 900; }
.nav-menu { display: flex; flex-direction: column; gap: 10px; }
.nav-item { display: flex; align-items: center; gap: 13px; padding: 14px 16px; border-radius: 12px; color: #52615d; font-size: 1.06rem; font-weight: 550; text-decoration: none; }
.nav-item span { min-width: 18px; text-align: center; }
.nav-item:hover { background: #eef4ef; }
.nav-item.router-link-exact-active { background: #dff09b; color: #17352c; font-weight: 750; }
.account-subnav { margin: -2px 0 4px 25px; padding: 3px 0 3px 18px; border-left: 2px solid #dfe8e2; display: flex; flex-direction: column; gap: 3px; }
.account-subnav-item { padding: 9px 11px; border-radius: 9px; color: #66736e; font-size: .92rem; font-weight: 650; line-height: 1.25; text-decoration: none; transition: background .2s ease, color .2s ease; }
.account-subnav-item:hover { background: #eef4ef; color: #315e51; }
.account-subnav-item.active { background: #eaf4c7; color: #17352c; font-weight: 800; }
.danger-subnav-item.active { background: #fee4e0; color: #8f251b; }
.sidebar-card { padding: 22px; border: 1px solid #d4e4d9; border-radius: 18px; background: #e5f0e8; }
.sidebar-card-icon { margin-bottom: 14px; font-size: 1.35rem; }
.sidebar-card h3 { margin: 0; font-size: 1.4rem; line-height: 1.12; }
.sidebar-card p { margin: 13px 0 0; color: #536760; font-size: 1rem; line-height: 1.55; }
.logout-button { width: 100%; min-height: 48px; margin-top: 18px; padding: 13px 16px; border: 0; border-radius: 10px; background: transparent; color: #52615d; font-size: 1.12rem; font-weight: 700; cursor: pointer; }
.logout-button:hover { background: #eef4ef; }
.main-content { width: 100%; max-width: 1500px; margin: 0 auto; padding: 42px 50px 60px; }
.topbar { display: flex; align-items: center; justify-content: space-between; gap: 30px; margin-bottom: 30px; }
.eyebrow { margin: 0; color: #65717f; font-size: .95rem; font-weight: 800; letter-spacing: .1em; }
.topbar h1 { margin: 6px 0 8px; font-size: 2.6rem; }
.topbar > div > p:last-child { margin: 0; color: #596574; font-size: 1.1rem; line-height: 1.55; }
.back-link { padding: 12px 16px; border: 1px solid #dbe4de; border-radius: 12px; background: #fffefd; color: #315e51; font-size: 1rem; font-weight: 750; text-decoration: none; }
.state-card, .alert { padding: 24px; border-radius: 16px; background: #fffefd; font-size: 1.05rem; }
.error-alert { border: 1px solid #efc8c3; background: #fff2f0; color: #a52b20; }
.account-summary { display: flex; align-items: center; gap: 18px; margin-bottom: 24px; padding: 24px 28px; border: 1px solid #d4e4d9; border-radius: 20px; background: linear-gradient(135deg, #e5f0e8 0%, #eef5df 100%); }
.avatar { width: 64px; height: 64px; border-radius: 18px; background: #cbed63; color: #17352c; display: grid; place-items: center; font-size: 1.6rem; font-weight: 900; }
.account-summary h2 { margin: 0; font-size: 1.5rem; }
.account-summary p { margin: 6px 0 0; color: #52615d; font-size: 1.02rem; }
.settings-panel { width: 100%; max-width: 1040px; min-width: 0; }
.settings-card { padding: 28px; border: 1px solid #e2e7e4; border-radius: 20px; background: #fffefd; }
.card-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; margin-bottom: 24px; }
.card-heading h2 { margin: 6px 0 0; font-size: 1.45rem; }
.card-icon { width: 44px; height: 44px; border-radius: 14px; background: #dcefea; color: #315e51; display: grid; place-items: center; font-size: 1.2rem; font-weight: 900; }
.settings-form { display: flex; flex-direction: column; gap: 18px; }
.goal-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.form-group { display: flex; flex-direction: column; gap: 8px; }
.form-group label { font-size: 1rem; font-weight: 750; }
.form-group input { width: 100%; min-height: 52px; padding: 13px 15px; border: 1px solid #dce2df; border-radius: 12px; outline: none; background: #fff; color: #172033; font-size: 1rem; }
.form-group input:focus { border-color: #91ae3e; box-shadow: 0 0 0 3px rgba(203, 237, 99, .25); }
.form-group input:disabled { background: #f3f5f3; color: #68736f; }
.form-group small { color: #68736f; font-size: .92rem; line-height: 1.45; }
.secondary-button { width: fit-content; min-height: 44px; padding: 9px 14px; border: 1px solid #c9d6ce; border-radius: 10px; background: #fff; color: #315e51; font: inherit; font-size: .92rem; font-weight: 800; cursor: pointer; }
.secondary-button:hover:not(:disabled) { border-color: #96b349; background: #f1f7dc; }
.secondary-button:disabled { opacity: .6; cursor: wait; }
.email-management { margin-top: -7px; }
.email-change-panel { padding: 18px; border: 1px solid #d3ddd7; border-radius: 14px; background: #f7faf8; }
.email-change-heading { margin-bottom: 14px; }
.email-change-heading strong { color: #24483d; font-size: 1rem; }
.email-change-heading strong::after { display: block; margin-top: 4px; color: #65736d; content: 'A verification code will be sent before the new address becomes active.'; font-size: .86rem; font-weight: 500; line-height: 1.45; }
.email-change-field { display: grid; gap: 7px; color: #52615d; font-size: .9rem; font-weight: 800; }
.email-change-field input { min-height: 48px; padding: 11px 13px; border: 1px solid #ccd8d1; border-radius: 10px; background: #fff; color: #172033; font: inherit; }
.email-change-field input:focus { border-color: #91ae3e; outline: 3px solid rgba(203, 237, 99, .25); }
.email-change-message { margin: 13px 0 0; padding: 10px 12px; border-radius: 9px; background: #e8f3e4; color: #315e51; font-size: .9rem; font-weight: 700; line-height: 1.45; }
.email-change-error { background: #fff2f0; color: #a52b20; }
.email-change-actions { margin-top: 15px; display: flex; flex-wrap: wrap; gap: 9px; }
.email-change-actions .primary-button { width: auto; min-height: 44px; padding: 9px 15px; }
.form-message { margin: 0; padding: 12px 14px; border-radius: 10px; background: #edf5e9; color: #315e51; font-size: .98rem; line-height: 1.5; }
.error-text { background: #fff2f0; color: #a52b20; }
.primary-button { min-height: 52px; padding: 13px 20px; border: 0; border-radius: 12px; background: #cbed63; color: #17352c; font-size: 1rem; font-weight: 850; cursor: pointer; }
.primary-button:disabled { opacity: .65; cursor: wait; }
.data-export-card { margin-bottom: 20px; padding: 28px; display: flex; align-items: center; justify-content: space-between; gap: 24px; border: 1px solid #cddfd6; border-radius: 20px; background: linear-gradient(135deg, #fffefd, #eaf3ed); }
.data-export-card h2 { margin: 6px 0 8px; font-size: 1.35rem; }
.data-export-card > div > p:nth-of-type(2) { max-width: 700px; margin: 0; color: #586a63; font-size: 1rem; line-height: 1.55; }
.export-data-button { flex: 0 0 auto; min-height: 48px; padding: 11px 17px; border: 1px solid #8daa9a; border-radius: 12px; background: #fff; color: #315e51; font: inherit; font-size: .96rem; font-weight: 800; cursor: pointer; }
.export-data-button:hover:not(:disabled) { border-color: #779f45; background: #f0f7db; }
.export-data-button:disabled { opacity: .6; cursor: wait; }
.data-export-card .export-message { margin: 12px 0 0; padding: 9px 11px; border-radius: 9px; background: #e8f3e4; color: #315e51; font-size: .9rem; font-weight: 700; }
.data-export-card .export-error { background: #fff2f0; color: #a52b20; }
.danger-card { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 28px; border: 1px solid #efc8c3; border-radius: 20px; background: #fff9f8; }
.danger-card h2 { margin: 6px 0 8px; font-size: 1.35rem; }
.danger-card > div > p:last-child { margin: 0; color: #6f5f5d; font-size: 1rem; }
.danger-button { flex: 0 0 auto; padding: 13px 18px; border: 1px solid #c74435; border-radius: 12px; background: #fff; color: #a52b20; font-size: 1rem; font-weight: 800; cursor: pointer; }
.danger-button:hover { background: #fff0ee; }
.danger-button:disabled { opacity: .6; cursor: wait; }
@media (max-width: 1000px) { .app-shell { grid-template-columns: 1fr; } .sidebar { display: none; } }
@media (max-width: 650px) { .main-content { padding: 24px 16px 40px; } .topbar { align-items: flex-start; } .back-link { display: none; } .goal-grid { grid-template-columns: 1fr; } .danger-card, .data-export-card { align-items: flex-start; flex-direction: column; } .danger-button, .export-data-button { width: 100%; }.email-change-actions { flex-direction: column; }.email-change-actions button { width: 100% !important; } }
</style>
