<template>
  <div class="app-shell">
    <!-- Sidebar navigation. -->
    <aside class="sidebar">
      <div>
        <div class="brand">
          <BrandMark />
          <span>RepVelta</span>
        </div>

        <AppNavigation />
      </div>

      <div class="sidebar-bottom">
        <div class="motivation-card">
          <p>Train. Track. Improve.</p>
          <span>Build better habits with RepVelta.</span>
        </div>

        <button class="logout-button" @click="handleLogout">
          Logout
        </button>
      </div>
    </aside>

    <!-- Main content. -->
    <main class="main-content">
      <!-- Page header. -->
      <header class="topbar">
        <div>
          <p class="eyebrow">DAILY NUTRITION</p>
          <h1>{{ isSelectedToday ? "Today's Nutrition" : `Nutrition for ${selectedDateLabel}` }}</h1>
          <p class="subtitle">
            {{ isSelectedToday ? 'Track your meals and daily nutrients.' : 'Review or add meals for a previous date.' }}
          </p>
        </div>

        <div class="topbar-tools">
          <DateNavigator v-model="selectedNutritionDate" :max="today" />
          <UserProfileBadge />
        </div>
      </header>

      <!-- Display today's nutrition summary. -->
      <section class="nutrition-summary">
        <article class="summary-card blue-card">
          <p>Calories</p>
          <h2>{{ totalCalories }}</h2>
          <span>kcal</span>
        </article>

        <article class="summary-card yellow-card">
          <p>Protein</p>
          <h2>{{ totalProtein }}</h2>
          <span>g</span>
        </article>

        <article class="summary-card lime-card">
          <p>Carbs</p>
          <h2>{{ totalCarbs }}</h2>
          <span>g</span>
        </article>

        <article class="summary-card pink-card">
          <p>Fat</p>
          <h2>{{ totalFat }}</h2>
          <span>g</span>
        </article>
      </section>

      <section class="calorie-goal-card" aria-labelledby="calorie-goal-heading">
        <div class="goal-copy">
          <p class="eyebrow">DAILY GOAL</p>
          <h2 id="calorie-goal-heading">Calorie target</h2>
          <p>{{ calorieGoalMessage }}</p>
        </div>
        <div class="goal-stats">
          <strong>{{ totalCalories.toLocaleString('en-AU') }}</strong>
          <span>of {{ dailyCalorieGoal.toLocaleString('en-AU') }} kcal</span>
        </div>
        <div
          class="goal-progress"
          role="progressbar"
          :aria-label="`${calorieGoalProgress}% of daily calorie target`"
          :aria-valuenow="calorieGoalProgress"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <span :style="{ width: `${calorieGoalProgress}%` }"></span>
        </div>
        <p class="goal-note">
          Includes {{ savedFoodsForDate.length }} saved and {{ foods.length }} pending food{{ savedFoodsForDate.length + foods.length === 1 ? '' : 's' }} for {{ isSelectedToday ? 'today' : selectedDateLabel }}.
        </p>
      </section>

      <section class="macro-balance-card" aria-labelledby="macro-balance-heading">
        <div class="macro-balance-heading">
          <div>
            <p class="eyebrow">MACRO BALANCE</p>
            <h2 id="macro-balance-heading">Calories by macronutrient</h2>
            <p>See how protein, carbohydrates, and fat contribute to this date's intake.</p>
          </div>

          <div
            class="macro-ring"
            :class="{ 'macro-ring-empty': totalMacroCalories === 0 }"
            :style="macroChartStyle"
            role="img"
            :aria-label="macroChartLabel"
          >
            <div>
              <strong>{{ totalMacroCalories.toLocaleString('en-AU') }}</strong>
              <span>estimated kcal</span>
            </div>
          </div>
        </div>

        <div v-if="totalMacroCalories > 0" class="macro-breakdown">
          <article v-for="macro in macroBreakdown" :key="macro.key" class="macro-row">
            <div class="macro-row-heading">
              <span class="macro-label">
                <i :style="{ backgroundColor: macro.colour }" aria-hidden="true"></i>
                {{ macro.label }}
              </span>
              <strong>{{ macro.grams }} g · {{ macro.calories }} kcal · {{ macro.percentage }}%</strong>
            </div>
            <div
              class="macro-progress"
              role="progressbar"
              :aria-label="`${macro.label}: ${macro.percentage}% of estimated macro calories`"
              :aria-valuenow="macro.percentage"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <span :style="{ width: `${macro.percentage}%`, backgroundColor: macro.colour }"></span>
            </div>
          </article>
        </div>

        <p v-else class="macro-empty">
          Add a food with protein, carbohydrates, or fat to see the daily balance.
        </p>

        <p class="macro-note">
          Estimated from 4 kcal per gram of protein or carbohydrate and 9 kcal per gram of fat.
          It may differ from the entered calorie total because of rounding, fibre, or food labels.
        </p>
      </section>

      <section class="nutrition-week-card" aria-labelledby="nutrition-week-heading">
        <div class="nutrition-week-heading">
          <div>
            <p class="eyebrow">7-DAY VIEW</p>
            <h2 id="nutrition-week-heading">Nutrition consistency</h2>
            <p>The seven days ending {{ selectedDateLabel }}, compared with your calorie target.</p>
          </div>

          <div class="nutrition-week-stats">
            <span><strong>{{ weeklyLoggedDays }}</strong> days logged</span>
            <span><strong>{{ weeklyAverageCalories.toLocaleString('en-AU') }}</strong> avg kcal</span>
          </div>
        </div>

        <div
          class="nutrition-week-chart"
          :style="{ '--goal-position': `${weeklyGoalLinePosition}%` }"
          :aria-label="weeklyNutritionChartLabel"
          role="img"
        >
          <div class="week-goal-label" aria-hidden="true">
            Goal {{ dailyCalorieGoal.toLocaleString('en-AU') }}
          </div>
          <article
            v-for="day in weeklyNutritionDays"
            :key="day.date"
            :class="['nutrition-week-day', { selected: day.isSelected }]"
          >
            <span class="week-calories">{{ day.calories ? day.calories.toLocaleString('en-AU') : '—' }}</span>
            <div class="week-bar-track" aria-hidden="true">
              <span
                :class="{ reached: day.calories >= dailyCalorieGoal }"
                :style="{ height: `${day.barPercentage}%` }"
              ></span>
            </div>
            <strong>{{ day.weekday }}</strong>
            <small>{{ day.dayNumber }}</small>
          </article>
        </div>

        <p class="nutrition-week-note">
          Average uses logged days only. The selected day includes foods waiting to be saved.
        </p>
      </section>

      <section class="hydration-card" aria-labelledby="hydration-heading">
        <div class="hydration-visual" aria-hidden="true">
          <span>H<sub>2</sub>O</span>
        </div>

        <div class="hydration-content">
          <div class="hydration-heading-row">
            <div>
              <p class="eyebrow">HYDRATION</p>
              <h2 id="hydration-heading">Daily water</h2>
              <p>
                {{ hydrationIntakeMl.toLocaleString('en-AU') }} of
                {{ hydrationGoalMl.toLocaleString('en-AU') }} ml for
                {{ isSelectedToday ? 'today' : selectedDateLabel }}
              </p>
            </div>

            <strong>{{ hydrationProgress }}%</strong>
          </div>

          <div
            class="hydration-progress"
            role="progressbar"
            :aria-label="`${hydrationProgress}% of daily water target`"
            :aria-valuenow="hydrationProgress"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <span :style="{ width: `${hydrationProgress}%` }"></span>
          </div>

          <div class="hydration-controls">
            <div class="water-actions" aria-label="Update water intake">
              <button type="button" @click="addWater(250)">+ 250 ml</button>
              <button type="button" @click="addWater(500)">+ 500 ml</button>
              <button
                type="button"
                class="water-undo"
                :disabled="hydrationIntakeMl === 0"
                @click="removeWater(250)"
              >
                Undo 250 ml
              </button>
            </div>

            <label class="water-goal-control">
              <span>Daily goal</span>
              <span class="water-goal-input">
                <input
                  v-model.number="hydrationGoalMl"
                  type="number"
                  min="500"
                  max="10000"
                  step="250"
                  @change="saveHydrationGoal"
                />
                <small>ml</small>
              </span>
            </label>
          </div>

          <p class="hydration-note" aria-live="polite">
            {{ hydrationNotice || 'Saved on this device for the selected date.' }}
          </p>
        </div>
      </section>

      <!-- Add Food form. -->
      <section id="add-food" class="content-card">
        <div class="section-heading">
          <div>
            <p class="eyebrow">MEAL TRACKER</p>
            <h2>Add Food</h2>
          </div>
        </div>

        <div v-if="mealTemplates.length" class="meal-template-library">
          <div class="meal-template-heading">
            <div>
              <strong>Your saved meals</strong>
              <span>Load a complete meal, then adjust any food before saving.</span>
            </div>
            <small>{{ mealTemplates.length }}/8 saved templates</small>
          </div>
          <div class="meal-template-list">
            <article v-for="template in mealTemplates" :key="template.id">
              <div>
                <strong>{{ template.title }}</strong>
                <span>{{ template.foods.length }} food{{ template.foods.length === 1 ? '' : 's' }} · {{ mealTemplateCalories(template) }} kcal</span>
              </div>
              <div class="meal-template-actions">
                <button type="button" @click="applyMealTemplate(template)">Add meal</button>
                <button type="button" class="delete-meal-template" @click="deleteMealTemplate(template)">Delete</button>
              </div>
            </article>
          </div>
        </div>

        <div class="food-form">
          <div class="form-group food-name-field">
            <label>Food Name</label>
            <input
              v-model="foodName"
              type="text"
              placeholder="e.g. Chicken Breast"
            />
          </div>

          <div class="form-group">
            <label>Calories</label>
            <input
              v-model="calories"
              type="number"
              min="0"
              placeholder="kcal"
            />
          </div>

          <div class="form-group">
            <label>Protein</label>
            <input
              v-model="protein"
              type="number"
              min="0"
              placeholder="g"
            />
          </div>

          <div class="form-group">
            <label>Carbs</label>
            <input
              v-model="carbs"
              type="number"
              min="0"
              placeholder="g"
            />
          </div>

          <div class="form-group">
            <label>Fat</label>
            <input
              v-model="fat"
              type="number"
              min="0"
              placeholder="g"
            />
          </div>

          <div class="food-form-actions">
            <button
              type="button"
              class="add-button"
              @click="addFood"
            >
              {{ editingPendingFoodIndex >= 0 ? 'Update Food' : 'Add Food' }}
            </button>
            <button
              v-if="editingPendingFoodIndex >= 0"
              type="button"
              class="cancel-food-edit-button"
              @click="cancelPendingFoodEdit"
            >
              Cancel
            </button>
          </div>
        </div>

        <div class="food-suggestions">
          <div class="suggestion-heading">
            <div>
              <strong>{{ recentFoodPresets.length ? 'Recently logged' : 'Quick foods' }}</strong>
              <span>Values are editable before adding</span>
            </div>
            <small v-if="!recentFoodPresets.length">Approximate values per listed serving</small>
          </div>
          <div class="suggestion-list">
            <button
              v-for="preset in suggestedFoods"
              :key="preset.foodName.toLowerCase()"
              type="button"
              :class="{ selected: foodName === preset.foodName }"
              @click="chooseFood(preset)"
            >
              <span>{{ preset.foodName }}</span>
              <small>{{ preset.calories }} kcal</small>
            </button>
          </div>
        </div>

        <p v-if="formError" class="form-error">
          {{ formError }}
        </p>
      </section>

      <!-- Display foods added to today's meals. -->
      <section id="todays-meals" class="content-card meals-card">
        <div class="section-heading">
          <div>
            <p class="eyebrow">TODAY</p>
            <h2>{{ isSelectedToday ? "Today's Meals" : `Meals for ${selectedDateLabel}` }}</h2>
          </div>

          <div class="meal-heading-actions">
            <span class="food-count">
              {{ foods.length }} {{ foods.length === 1 ? 'food' : 'foods' }}
            </span>
            <button
              v-if="foods.length"
              type="button"
              class="save-meal-template-button"
              :disabled="editingPendingFoodIndex >= 0"
              @click="showMealTemplateForm = !showMealTemplateForm; mealTemplateError = ''"
            >
              {{ showMealTemplateForm ? 'Cancel template' : 'Save as meal' }}
            </button>
            <button
              v-if="foods.length"
              type="button"
              class="clear-meals-button"
              @click="clearPendingMeals"
            >
              Clear pending meals
            </button>
          </div>
        </div>

        <div v-if="showMealTemplateForm" class="save-meal-template-form">
          <label>
            <span>Meal template name</span>
            <input
              v-model="mealTemplateName"
              type="text"
              maxlength="40"
              placeholder="e.g. Post-workout meal"
              @keydown.enter.prevent="savePendingMealTemplate"
            />
          </label>
          <button type="button" @click="savePendingMealTemplate">Save meal template</button>
          <p v-if="mealTemplateError" role="alert">{{ mealTemplateError }}</p>
        </div>

        <p v-if="mealActionNotice" class="meal-action-notice" aria-live="polite">
          {{ mealActionNotice }}
        </p>

        <p v-if="nutritionDraftNotice" class="draft-notice" aria-live="polite">
          {{ nutritionDraftNotice }}
        </p>

        <div v-if="foods.length === 0" class="empty-state">
          <p>No food added yet.</p>
          <span>Add your first meal using the form above.</span>
        </div>

        <div v-else class="meal-list">
          <article
            v-for="(eachFood, index) in foods"
            :key="index"
            class="meal-item"
          >
            <div>
              <h3>{{ eachFood.foodName }}</h3>

              <p class="meal-calories">
                {{ eachFood.calories }} kcal
              </p>

              <p class="meal-macros">
                Protein {{ eachFood.protein }}g ·
                Carbs {{ eachFood.carbs }}g ·
                Fat {{ eachFood.fat }}g
              </p>
            </div>

            <div class="meal-item-actions">
              <button type="button" class="edit-meal-button" @click="startEditingPendingFood(index)">
                Edit
              </button>
              <button
                type="button"
                class="remove-button"
                @click="removeFood(index)"
              >
                Remove
              </button>
            </div>
          </article>
        </div>

        <button
          class="save-btn"
          :disabled="foods.length === 0 || isSaving || editingPendingFoodIndex >= 0"
          @click="saveNutrition"
        >
          {{ isSaving ? 'Saving…' : editingPendingFoodIndex >= 0 ? 'Update the food above first' : 'Save Nutrition' }}
        </button>

        <p v-if="saveMessage" class="save-message">
          {{ saveMessage }}
        </p>
      </section>

      <!-- Display saved nutrition history from AWS. -->
      <section class="content-card history-card">
        <div class="section-heading">
          <div>
            <p class="eyebrow">HISTORY</p>
            <h2>Nutrition History</h2>
          </div>

          <span class="food-count">
            {{ filteredNutritionHistory.length }}{{ hasHistoryFilters ? ` of ${nutritionHistory.length}` : '' }} records
          </span>
        </div>

        <div v-if="nutritionHistory.length" class="history-filters" aria-label="Filter nutrition history">
          <label class="history-search">
            <span>Search</span>
            <input v-model="historySearch" type="search" placeholder="Food name" />
          </label>
          <label>
            <span>From</span>
            <input v-model="historyDateFrom" type="date" />
          </label>
          <label>
            <span>To</span>
            <input v-model="historyDateTo" type="date" />
          </label>
          <button v-if="hasHistoryFilters" type="button" @click="clearHistoryFilters">Clear</button>
        </div>

        <div v-if="isLoadingHistory" class="empty-state" aria-live="polite">
          <div class="history-spinner"></div>
          <p>Loading nutrition history...</p>
        </div>

        <div v-else-if="historyError" class="history-error" role="alert">
          <p>{{ historyError }}</p>
          <button type="button" @click="loadNutrition">Try again</button>
        </div>

        <!-- Show this message when the user has no saved nutrition records. -->
        <div v-else-if="nutritionHistory.length === 0" class="empty-state">
          <p>No nutrition history yet.</p>
          <span>Saved nutrition records will appear here.</span>
        </div>

        <div v-else-if="filteredNutritionHistory.length === 0" class="empty-state">
          <p>No nutrition records match these filters.</p>
          <button type="button" class="clear-filter-button" @click="clearHistoryFilters">Clear filters</button>
        </div>

        <!-- Display each saved nutrition record. -->
        <div v-else class="history-list">
          <article
            v-for="record in displayedNutritionHistory"
            :key="record.nutritionId"
            class="history-item"
          >
            <!-- Display the record date and delete button. -->
            <div class="history-header">
              <h3>{{ record.date }}</h3>

              <div class="history-actions">
                <button
                  v-if="editingNutritionId !== record.nutritionId"
                  type="button"
                  class="repeat-history-button"
                  :disabled="Boolean(deletingNutritionId)"
                  @click="repeatNutritionRecord(record)"
                >
                  Log again
                </button>
                <button
                  v-if="editingNutritionId !== record.nutritionId"
                  type="button"
                  class="edit-history-button"
                  :disabled="Boolean(deletingNutritionId)"
                  @click="startEditingNutrition(record)"
                >
                  Edit
                </button>
                <button
                  type="button"
                  class="delete-history-button"
                  :disabled="Boolean(deletingNutritionId)"
                  @click="startDeletingNutrition(record.nutritionId)"
                >
                  Delete
                </button>
              </div>
            </div>

            <div
              v-if="nutritionPendingDelete === record.nutritionId"
              class="delete-confirmation"
              role="alert"
            >
              <p>
                <strong>Delete this nutrition record?</strong>
                <span>This cannot be undone.</span>
              </p>
              <button
                type="button"
                :disabled="Boolean(deletingNutritionId)"
                @click="nutritionPendingDelete = ''"
              >
                Cancel
              </button>
              <button
                type="button"
                class="confirm-delete-button"
                :disabled="Boolean(deletingNutritionId)"
                @click="deleteNutrition(record.nutritionId)"
              >
                {{ deletingNutritionId === record.nutritionId ? 'Deleting…' : 'Delete' }}
              </button>
            </div>

            <form
              v-if="editingNutritionId === record.nutritionId"
              class="edit-nutrition-form"
              @submit.prevent="updateNutrition"
            >
              <label class="edit-date-field">
                Date
                <input v-model="editNutritionDraft.date" type="date" />
              </label>

              <div
                v-for="(food, index) in editNutritionDraft.foods"
                :key="index"
                class="edit-food-grid"
              >
                <input v-model.trim="food.foodName" type="text" aria-label="Food name" placeholder="Food name" />
                <input v-model.number="food.calories" type="number" min="0" max="10000" aria-label="Calories" placeholder="Calories" />
                <input v-model.number="food.protein" type="number" min="0" max="1000" step="0.1" aria-label="Protein" placeholder="Protein" />
                <input v-model.number="food.carbs" type="number" min="0" max="2000" step="0.1" aria-label="Carbs" placeholder="Carbs" />
                <input v-model.number="food.fat" type="number" min="0" max="1000" step="0.1" aria-label="Fat" placeholder="Fat" />
                <button type="button" class="remove-edit-food" @click="removeEditFood(index)">Remove</button>
              </div>

              <button type="button" class="add-edit-food" @click="addEditFood">+ Add food</button>

              <div class="edit-form-actions">
                <button type="button" :disabled="isUpdatingNutrition" @click="cancelEditingNutrition">Cancel</button>
                <button type="submit" class="save-edit-button" :disabled="isUpdatingNutrition">
                  {{ isUpdatingNutrition ? 'Saving…' : 'Save changes' }}
                </button>
              </div>
            </form>

            <template v-else>
              <!-- Display every food stored inside this nutrition record. -->
              <div
                v-for="(food, index) in record.foods"
                :key="index"
                class="history-food"
              >
                <span>{{ food.foodName }}</span>

                <span>
                  {{ food.calories }} kcal ·
                  P {{ food.protein }}g ·
                  C {{ food.carbs }}g ·
                  F {{ food.fat }}g
                </span>
              </div>
            </template>
          </article>

          <div v-if="filteredNutritionHistory.length > HISTORY_PAGE_SIZE" class="history-pagination">
            <span>Showing {{ displayedNutritionHistory.length }} of {{ filteredNutritionHistory.length }}</span>
            <button
              v-if="displayedNutritionHistory.length < filteredNutritionHistory.length"
              type="button"
              @click="nutritionHistoryLimit += HISTORY_PAGE_SIZE"
            >
              Load more
            </button>
            <button v-else type="button" @click="nutritionHistoryLimit = HISTORY_PAGE_SIZE">
              Show less
            </button>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { fetchAuthSession, getCurrentUser, signOut } from 'aws-amplify/auth'
import UserProfileBadge from '../components/UserProfileBadge.vue'
import BrandMark from '../components/BrandMark.vue'
import AppNavigation from '../components/AppNavigation.vue'
import DateNavigator from '../components/DateNavigator.vue'
import { apiEndpoint } from '../config/appConfig'
import { fetchWithTimeout } from '../services/apiClient'
import { loadCurrentProfilePreferences } from '../services/profilePreferences'
import { loadHydration, saveHydration, syncHydrationHistory } from '../services/hydration'
import {
  getMealTemplateKey,
  loadMealTemplates,
  saveMealTemplates,
  syncMealTemplates,
} from '../services/mealTemplates'
import {
  clearActivityDraft,
  getActivityDraftKey,
  loadActivityDraft,
  saveActivityDraft,
} from '../services/activityDrafts'

const router = useRouter()
const route = useRoute()

const FOOD_PRESETS = [
  { foodName: 'Chicken Breast (100 g)', calories: 165, protein: 31, carbs: 0, fat: 3.6 },
  { foodName: 'Cooked White Rice (1 cup)', calories: 205, protein: 4.3, carbs: 44.5, fat: 0.4 },
  { foodName: 'Eggs (2 large)', calories: 144, protein: 12.6, carbs: 0.7, fat: 9.5 },
  { foodName: 'Banana (1 medium)', calories: 105, protein: 1.3, carbs: 27, fat: 0.4 },
  { foodName: 'Oats (50 g)', calories: 190, protein: 6.5, carbs: 33, fat: 3.5 },
  { foodName: 'Greek Yogurt (200 g)', calories: 118, protein: 20, carbs: 7, fat: 0.8 },
  { foodName: 'Salmon (100 g)', calories: 208, protein: 20, carbs: 0, fat: 13 },
  { foodName: 'Whey Protein (1 scoop)', calories: 120, protein: 24, carbs: 3, fat: 2 },
]
const HISTORY_PAGE_SIZE = 6

// Store the user's food input.
const foodName = ref('')
const calories = ref('')
const protein = ref('')
const carbs = ref('')
const fat = ref('')
const dailyCalorieGoal = ref(2000)
const hydrationGoalMl = ref(2000)
const hydrationIntakeMl = ref(0)
const hydrationUsername = ref('')
const hydrationNotice = ref('')

// Store food records added to today's meals.
const foods = ref([])
const editingPendingFoodIndex = ref(-1)
const nutritionDraftKey = ref('')
const nutritionDraftNotice = ref('')
const mealTemplates = ref([])
const mealTemplateKey = ref('')
const showMealTemplateForm = ref(false)
const mealTemplateName = ref('')
const mealTemplateError = ref('')

// Store nutrition records loaded from the backend.
const nutritionHistory = ref([])
const historySearch = ref('')
const historyDateFrom = ref('')
const historyDateTo = ref('')
const mealActionNotice = ref('')
const nutritionHistoryLimit = ref(HISTORY_PAGE_SIZE)

const toLocalDate = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const requestedNutritionDate = () => {
  const date = typeof route.query.date === 'string' ? route.query.date : ''
  const currentDate = toLocalDate(new Date())
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= currentDate ? date : currentDate
}

const today = computed(() => toLocalDate(new Date()))
const selectedNutritionDate = ref(requestedNutritionDate())
const isSelectedToday = computed(() => selectedNutritionDate.value === today.value)
const selectedDateLabel = computed(() => {
  const parsed = new Date(`${selectedNutritionDate.value}T00:00:00`)

  if (Number.isNaN(parsed.getTime())) return selectedNutritionDate.value

  return new Intl.DateTimeFormat('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
})

const sortedNutritionHistory = computed(() =>
  [...nutritionHistory.value].sort((a, b) =>
    String(b.date ?? '').localeCompare(String(a.date ?? '')),
  ),
)

const filteredNutritionHistory = computed(() => {
  const search = historySearch.value.trim().toLowerCase()

  return sortedNutritionHistory.value.filter((record) => {
    const matchesSearch =
      !search ||
      (record.foods ?? []).some((food) =>
        String(food.foodName ?? '').toLowerCase().includes(search),
      )
    const matchesStart = !historyDateFrom.value || record.date >= historyDateFrom.value
    const matchesEnd = !historyDateTo.value || record.date <= historyDateTo.value

    return matchesSearch && matchesStart && matchesEnd
  })
})

const displayedNutritionHistory = computed(() =>
  filteredNutritionHistory.value.slice(0, nutritionHistoryLimit.value),
)

const hasHistoryFilters = computed(() =>
  Boolean(historySearch.value || historyDateFrom.value || historyDateTo.value),
)

const clearHistoryFilters = () => {
  historySearch.value = ''
  historyDateFrom.value = ''
  historyDateTo.value = ''
}

const savedFoodsForDate = computed(() =>
  nutritionHistory.value
    .filter((record) => record.date === selectedNutritionDate.value)
    .flatMap((record) => record.foods ?? []),
)

const selectedDateFoods = computed(() => [...savedFoodsForDate.value, ...foods.value])

const recentFoodPresets = computed(() => {
  const seen = new Set()

  return [...nutritionHistory.value]
    .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
    .flatMap((record) => record.foods ?? [])
    .filter((food) => {
      const key = String(food.foodName || '').trim().toLowerCase()

      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, 6)
})

const suggestedFoods = computed(() =>
  recentFoodPresets.value.length ? recentFoodPresets.value : FOOD_PRESETS.slice(0, 6),
)

const chooseFood = (preset) => {
  foodName.value = preset.foodName
  calories.value = preset.calories
  protein.value = preset.protein
  carbs.value = preset.carbs
  fat.value = preset.fat
  formError.value = ''
}

const repeatNutritionRecord = (record) => {
  const recordFoods = Array.isArray(record.foods) ? record.foods : []

  if (!recordFoods.length) {
    mealActionNotice.value = 'This nutrition record does not contain any foods to copy.'
    return
  }

  const copiedFoods = recordFoods
    .filter((food) => String(food.foodName || '').trim())
    .map((food) => ({
      foodName: food.foodName,
      calories: Number(food.calories) || 0,
      protein: Number(food.protein) || 0,
      carbs: Number(food.carbs) || 0,
      fat: Number(food.fat) || 0,
    }))

  if (!copiedFoods.length) {
    mealActionNotice.value = 'This nutrition record does not contain any valid foods to copy.'
    return
  }

  foods.value.push(...copiedFoods)
  formError.value = ''
  saveMessage.value = ''
  mealActionNotice.value = `${copiedFoods.length} food${copiedFoods.length === 1 ? '' : 's'} copied to the selected date. Review the list before saving.`
  requestAnimationFrame(() => {
    document.getElementById('todays-meals')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

const mealTemplateCalories = (template) =>
  template.foods.reduce((total, food) => total + Number(food.calories || 0), 0)

const refreshMealTemplates = async () => {
  const key = mealTemplateKey.value
  if (key) mealTemplates.value = await syncMealTemplates(key)
}

const initializeMealTemplates = async () => {
  try {
    const key = await getMealTemplateKey()
    mealTemplates.value = loadMealTemplates(key)
    mealTemplates.value = await syncMealTemplates(key)
    mealTemplateKey.value = key
  } catch {
    mealTemplateKey.value = ''
    mealTemplates.value = []
  }
}

const savePendingMealTemplate = () => {
  mealTemplateError.value = ''
  const name = mealTemplateName.value.trim()

  if (!mealTemplateKey.value) {
    mealTemplateError.value = 'Meal templates are not available yet. Refresh and try again.'
    return
  }
  if (!name) {
    mealTemplateError.value = 'Enter a name for this meal template.'
    return
  }
  if (!foods.value.length) {
    mealTemplateError.value = 'Add at least one food before saving a meal template.'
    return
  }
  if (mealTemplates.value.some((template) => template.title.toLowerCase() === name.toLowerCase())) {
    mealTemplateError.value = 'A meal template with this name already exists.'
    return
  }

  const template = {
    id: `meal-${Date.now()}`,
    title: name,
    foods: foods.value.map((food) => ({ ...food })),
  }

  mealTemplates.value = saveMealTemplates(mealTemplateKey.value, [
    template,
    ...mealTemplates.value,
  ])
  mealTemplateName.value = ''
  showMealTemplateForm.value = false
  mealActionNotice.value = `${template.title} was saved to your meal templates.`
}

const applyMealTemplate = (template) => {
  foods.value.push(...template.foods.map((food) => ({ ...food })))
  mealActionNotice.value = `${template.foods.length} food${template.foods.length === 1 ? '' : 's'} added from ${template.title}. Review them before saving.`
  requestAnimationFrame(() => {
    document.getElementById('todays-meals')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

const deleteMealTemplate = (template) => {
  if (!mealTemplateKey.value) return
  const confirmed = window.confirm(`Delete the “${template.title}” meal template?`)

  if (!confirmed) return

  mealTemplates.value = saveMealTemplates(
    mealTemplateKey.value,
    mealTemplates.value.filter((item) => item.id !== template.id),
  )
  mealActionNotice.value = `${template.title} was deleted. Saved nutrition history was not changed.`
}

// Calculate the total nutrition values from today's food records.
const totalCalories = computed(() => {
  return selectedDateFoods.value.reduce((total, food) => {
    return total + Number(food.calories)
  }, 0)
})

const totalProtein = computed(() => {
  return selectedDateFoods.value.reduce((total, food) => {
    return total + Number(food.protein)
  }, 0)
})

const totalCarbs = computed(() => {
  return selectedDateFoods.value.reduce((total, food) => {
    return total + Number(food.carbs)
  }, 0)
})

const totalFat = computed(() => {
  return selectedDateFoods.value.reduce((total, food) => {
    return total + Number(food.fat)
  }, 0)
})

const macroBreakdown = computed(() => {
  const values = [
    { key: 'protein', label: 'Protein', grams: totalProtein.value, calories: Math.round(totalProtein.value * 4), colour: '#e5ad3d' },
    { key: 'carbs', label: 'Carbohydrates', grams: totalCarbs.value, calories: Math.round(totalCarbs.value * 4), colour: '#91b943' },
    { key: 'fat', label: 'Fat', grams: totalFat.value, calories: Math.round(totalFat.value * 9), colour: '#d9859f' },
  ]
  const total = values.reduce((sum, macro) => sum + macro.calories, 0)

  return values.map((macro) => ({
    ...macro,
    percentage: total > 0 ? Math.round((macro.calories / total) * 100) : 0,
  }))
})

const totalMacroCalories = computed(() =>
  macroBreakdown.value.reduce((sum, macro) => sum + macro.calories, 0),
)

const macroChartStyle = computed(() => {
  if (totalMacroCalories.value === 0) return {}

  const [protein, carbs] = macroBreakdown.value
  const proteinEnd = protein.percentage
  const carbsEnd = Math.min(100, proteinEnd + carbs.percentage)

  return {
    background: `conic-gradient(#e5ad3d 0 ${proteinEnd}%, #91b943 ${proteinEnd}% ${carbsEnd}%, #d9859f ${carbsEnd}% 100%)`,
  }
})

const macroChartLabel = computed(() => {
  if (totalMacroCalories.value === 0) return 'No macronutrient calories recorded'

  return macroBreakdown.value
    .map((macro) => `${macro.label} ${macro.percentage}%`)
    .join(', ')
})

const weeklyNutritionDays = computed(() => {
  const end = new Date(`${selectedNutritionDate.value}T12:00:00`)
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(end)
    date.setDate(end.getDate() - (6 - index))
    const dateKey = toLocalDate(date)
    const dayFoods = dateKey === selectedNutritionDate.value
      ? selectedDateFoods.value
      : nutritionHistory.value
          .filter((record) => record.date === dateKey)
          .flatMap((record) => record.foods ?? [])
    const caloriesForDay = Math.round(
      dayFoods.reduce((sum, food) => sum + Number(food.calories || 0), 0),
    )

    return {
      date: dateKey,
      weekday: new Intl.DateTimeFormat('en-AU', { weekday: 'short' }).format(date),
      dayNumber: date.getDate(),
      calories: caloriesForDay,
      isSelected: dateKey === selectedNutritionDate.value,
    }
  })
  const scaleMaximum = Math.max(
    dailyCalorieGoal.value,
    ...days.map((day) => day.calories),
    1,
  )

  return days.map((day) => ({
    ...day,
    barPercentage: Math.min(100, Math.round((day.calories / scaleMaximum) * 100)),
  }))
})

const weeklyLoggedDays = computed(
  () => weeklyNutritionDays.value.filter((day) => day.calories > 0).length,
)

const weeklyAverageCalories = computed(() => {
  const loggedDays = weeklyNutritionDays.value.filter((day) => day.calories > 0)
  if (!loggedDays.length) return 0

  return Math.round(
    loggedDays.reduce((sum, day) => sum + day.calories, 0) / loggedDays.length,
  )
})

const weeklyGoalLinePosition = computed(() => {
  const scaleMaximum = Math.max(
    dailyCalorieGoal.value,
    ...weeklyNutritionDays.value.map((day) => day.calories),
    1,
  )

  return Math.round((dailyCalorieGoal.value / scaleMaximum) * 100)
})

const weeklyNutritionChartLabel = computed(() => {
  const summary = weeklyNutritionDays.value
    .map((day) => `${day.weekday} ${day.dayNumber}: ${day.calories} calories`)
    .join(', ')

  return `Seven-day calorie chart. Daily target ${dailyCalorieGoal.value} calories. ${summary}`
})

const calorieGoalProgress = computed(() =>
  Math.min(100, Math.round((totalCalories.value / dailyCalorieGoal.value) * 100)),
)

const calorieGoalMessage = computed(() => {
  const difference = dailyCalorieGoal.value - totalCalories.value

  if (difference > 0) return `${difference.toLocaleString('en-AU')} kcal remaining for this date`
  if (difference < 0) return `${Math.abs(difference).toLocaleString('en-AU')} kcal above your target`
  return 'Daily target reached'
})

const hydrationProgress = computed(() => {
  const goal = Number(hydrationGoalMl.value)

  if (!Number.isFinite(goal) || goal <= 0) return 0
  return Math.min(100, Math.round((hydrationIntakeMl.value / goal) * 100))
})

const persistHydration = () => {
  if (!hydrationUsername.value) return

  const saved = saveHydration(hydrationUsername.value, selectedNutritionDate.value, {
    intakeMl: hydrationIntakeMl.value,
    goalMl: hydrationGoalMl.value,
  })

  hydrationIntakeMl.value = saved.intakeMl
  hydrationGoalMl.value = saved.goalMl
}

const loadHydrationForDate = () => {
  hydrationNotice.value = ''

  const saved = loadHydration(hydrationUsername.value, selectedNutritionDate.value)
  hydrationIntakeMl.value = saved.intakeMl
  hydrationGoalMl.value = saved.goalMl
}

const initializeHydration = async () => {
  try {
    const user = await getCurrentUser()
    hydrationUsername.value = user.username
    await syncHydrationHistory(user.username)
    loadHydrationForDate()
  } catch {
    hydrationUsername.value = ''
  }
}

const addWater = (amount) => {
  hydrationIntakeMl.value = Math.min(20000, hydrationIntakeMl.value + amount)
  hydrationNotice.value = `${amount} ml added for ${isSelectedToday.value ? 'today' : selectedDateLabel.value}.`
  persistHydration()
}

const removeWater = (amount) => {
  const previousIntake = hydrationIntakeMl.value
  hydrationIntakeMl.value = Math.max(0, hydrationIntakeMl.value - amount)

  if (previousIntake === hydrationIntakeMl.value) return
  hydrationNotice.value = 'The most recent 250 ml was removed.'
  persistHydration()
}

const saveHydrationGoal = () => {
  const goal = Number(hydrationGoalMl.value)

  if (!Number.isFinite(goal)) {
    hydrationGoalMl.value = 2000
  } else {
    hydrationGoalMl.value = Math.min(10000, Math.max(500, Math.round(goal / 250) * 250))
  }

  hydrationNotice.value = `Daily water goal updated to ${hydrationGoalMl.value.toLocaleString('en-AU')} ml.`
  persistHydration()
}

const loadCalorieGoal = async () => {
  try {
    const profile = await loadCurrentProfilePreferences()
    const savedGoal = Number(profile.dailyCalorieGoal)

    if (Number.isFinite(savedGoal) && savedGoal >= 500 && savedGoal <= 10000) {
      dailyCalorieGoal.value = savedGoal
    }
  } catch {
    dailyCalorieGoal.value = 2000
  }
}

// Store validation error messages.
const formError = ref('')

// Store the success message after saving nutrition data.
const saveMessage = ref('')
const isLoadingHistory = ref(true)
const historyError = ref('')
const isSaving = ref(false)
const deletingNutritionId = ref('')
const nutritionPendingDelete = ref('')
const editingNutritionId = ref('')
const editNutritionDraft = ref(null)
const isUpdatingNutrition = ref(false)

// Sign the current user out and return to the login page.
const handleLogout = async () => {
  await signOut()
  router.push('/login')
}

// Add a food record to today's meals.
const addFood = () => {
  formError.value = ''

  // Clear the previous save message when starting a new nutrition record.
  saveMessage.value = ''

  const nutrientValues = [calories.value, protein.value, carbs.value, fat.value]
  const hasInvalidNutrients = nutrientValues.some(
    (value) => value === '' || !Number.isFinite(Number(value)) || Number(value) < 0,
  )

  if (!String(foodName.value).trim() || hasInvalidNutrients) {
    formError.value = 'Enter a food name and valid nutrition values of 0 or more.'
    return
  }

  const pendingFood = {
    foodName: String(foodName.value).trim(),
    calories: Number(calories.value),
    protein: Number(protein.value),
    carbs: Number(carbs.value),
    fat: Number(fat.value),
  }

  if (editingPendingFoodIndex.value >= 0) {
    foods.value.splice(editingPendingFoodIndex.value, 1, pendingFood)
    mealActionNotice.value = `${pendingFood.foodName} was updated in the pending meals.`
    editingPendingFoodIndex.value = -1
  } else {
    foods.value.push(pendingFood)
  }

  // Clear the form after adding the food.
  foodName.value = ''
  calories.value = ''
  protein.value = ''
  carbs.value = ''
  fat.value = ''
}

const startEditingPendingFood = (index) => {
  const pendingFood = foods.value[index]

  if (!pendingFood) return

  editingPendingFoodIndex.value = index
  foodName.value = pendingFood.foodName
  calories.value = pendingFood.calories
  protein.value = pendingFood.protein
  carbs.value = pendingFood.carbs
  fat.value = pendingFood.fat
  formError.value = ''
  requestAnimationFrame(() => {
    document.getElementById('add-food')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

const cancelPendingFoodEdit = () => {
  editingPendingFoodIndex.value = -1
  foodName.value = ''
  calories.value = ''
  protein.value = ''
  carbs.value = ''
  fat.value = ''
  formError.value = ''
}

// Remove a food record from today's meals.
const removeFood = (index) => {
  foods.value.splice(index, 1)

  if (editingPendingFoodIndex.value === index) {
    cancelPendingFoodEdit()
  } else if (editingPendingFoodIndex.value > index) {
    editingPendingFoodIndex.value -= 1
  }
}

const clearPendingMeals = () => {
  if (!foods.value.length) return

  const confirmed = window.confirm(
    'Clear every pending food for the selected date? Saved nutrition history will not be affected.',
  )

  if (!confirmed) return

  cancelPendingFoodEdit()
  foods.value = []
  clearActivityDraft(nutritionDraftKey.value)
  nutritionDraftNotice.value = ''
  saveMessage.value = ''
  mealActionNotice.value = 'Pending meals cleared. Your saved nutrition history was not changed.'
}

const startEditingNutrition = (record) => {
  editingNutritionId.value = record.nutritionId
  editNutritionDraft.value = {
    date: record.date,
    foods: (record.foods ?? []).map((food) => ({ ...food })),
  }
  nutritionPendingDelete.value = ''
  historyError.value = ''
}

const cancelEditingNutrition = () => {
  editingNutritionId.value = ''
  editNutritionDraft.value = null
}

const addEditFood = () => {
  editNutritionDraft.value.foods.push({
    foodName: '',
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  })
}

const removeEditFood = (index) => {
  editNutritionDraft.value.foods.splice(index, 1)
}

const startDeletingNutrition = (nutritionId) => {
  cancelEditingNutrition()
  nutritionPendingDelete.value = nutritionId
}

const updateNutrition = async () => {
  if (!editingNutritionId.value || isUpdatingNutrition.value) return

  historyError.value = ''
  saveMessage.value = ''

  const draft = editNutritionDraft.value
  const hasInvalidFood = draft.foods.some(
    (food) =>
      !String(food.foodName || '').trim() ||
      [food.calories, food.protein, food.carbs, food.fat].some(
        (value) => !Number.isFinite(Number(value)) || Number(value) < 0,
      ),
  )

  if (!draft.date || draft.foods.length === 0 || hasInvalidFood) {
    historyError.value = 'A nutrition record needs a date and valid food details.'
    return
  }

  isUpdatingNutrition.value = true

  try {
    const session = await fetchAuthSession()
    const idToken = session.tokens?.idToken?.toString()

    if (!idToken) throw new Error('Your session has expired. Please sign in again.')

    const response = await fetchWithTimeout(
      apiEndpoint('nutrition'),
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nutritionId: editingNutritionId.value,
          ...draft,
        }),
      },
    )
    const result = await response.json()

    if (!response.ok) {
      throw new Error(result.message || 'The nutrition record could not be updated.')
    }

    nutritionHistory.value = nutritionHistory.value.map((record) =>
      record.nutritionId === editingNutritionId.value ? result : record,
    )
    cancelEditingNutrition()
    saveMessage.value = 'Nutrition record updated successfully.'
  } catch (error) {
    historyError.value = error.message || 'The nutrition record could not be updated.'
  } finally {
    isUpdatingNutrition.value = false
  }
}

// Load the current user's saved nutrition records from AWS.
const loadNutrition = async () => {
  isLoadingHistory.value = true
  historyError.value = ''

  try {
    const session = await fetchAuthSession()
    const idToken = session.tokens?.idToken?.toString()

    if (!idToken) throw new Error('Your session has expired. Please sign in again.')

    const response = await fetchWithTimeout(
      apiEndpoint('nutrition'),
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${idToken}` },
      },
    )
    const result = await response.json()

    if (!response.ok) {
      throw new Error(result.message || 'Your nutrition history could not be loaded.')
    }

    nutritionHistory.value = Array.isArray(result) ? result : (result.nutrition ?? [])
  } catch (error) {
    historyError.value = error.message || 'Your nutrition history could not be loaded.'
  } finally {
    isLoadingHistory.value = false
  }
}

const initializeNutritionDraft = async () => {
  try {
    const key = await getActivityDraftKey('nutrition')
    const draft = loadActivityDraft(key)

    nutritionDraftKey.value = key

    if (foods.value.length) {
      saveActivityDraft(key, { date: selectedNutritionDate.value, foods: foods.value })
      return
    }

    if (
      typeof draft?.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(draft.date) &&
      draft.date <= today.value
    ) {
      selectedNutritionDate.value = draft.date
    }

    if (Array.isArray(draft?.foods) && draft.foods.length) {
      foods.value = draft.foods.map((food) => ({ ...food }))
      nutritionDraftNotice.value = 'Your unsaved nutrition draft was restored on this device.'
    }
  } catch {
    nutritionDraftKey.value = ''
  }
}

watch(
  [foods, selectedNutritionDate],
  ([currentFoods, currentDate]) => {
    if (!nutritionDraftKey.value) return

    if (currentFoods.length) {
      const saved = saveActivityDraft(nutritionDraftKey.value, {
        date: currentDate,
        foods: currentFoods,
      })

      if (saved && !nutritionDraftNotice.value) {
        nutritionDraftNotice.value = 'Pending meals and their date are saved automatically on this device.'
      }
    } else {
      clearActivityDraft(nutritionDraftKey.value)
      nutritionDraftNotice.value = ''
    }
  },
  { deep: true },
)

watch(selectedNutritionDate, () => {
  if (hydrationUsername.value) loadHydrationForDate()
})

watch([historySearch, historyDateFrom, historyDateTo], () => {
  nutritionHistoryLimit.value = HISTORY_PAGE_SIZE
})

// Load saved nutrition records when the Nutrition page opens.
onMounted(() => {
  window.addEventListener('online', refreshMealTemplates)
  initializeNutritionDraft()
  initializeHydration()
  initializeMealTemplates()
  loadNutrition()
  loadCalorieGoal()
})
onUnmounted(() => window.removeEventListener('online', refreshMealTemplates))

const saveNutrition = async () => {
  if (isSaving.value || foods.value.length === 0) return

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(selectedNutritionDate.value) ||
    selectedNutritionDate.value > today.value
  ) {
    formError.value = 'Please choose today or an earlier date.'
    return
  }

  isSaving.value = true
  formError.value = ''
  saveMessage.value = ''

  try {
    const session = await fetchAuthSession()
    const idToken = session.tokens?.idToken?.toString()

    if (!idToken) throw new Error('Your session has expired. Please sign in again.')

    const response = await fetchWithTimeout(
      apiEndpoint('nutrition'),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          date: selectedNutritionDate.value,
          foods: foods.value,
        }),
      },
    )
    const result = await response.json()

    if (!response.ok) {
      throw new Error(result.message || 'Your nutrition could not be saved.')
    }

    saveMessage.value = 'Nutrition saved successfully!'
    foods.value = []
    editingPendingFoodIndex.value = -1
    mealActionNotice.value = ''
    clearActivityDraft(nutritionDraftKey.value)
    nutritionDraftNotice.value = ''
    await loadNutrition()
  } catch (error) {
    formError.value = error.message || 'Your nutrition could not be saved.'
  } finally {
    isSaving.value = false
  }
}

// Delete one saved nutrition record from AWS.
const deleteNutrition = async (nutritionId) => {
  if (!nutritionId || deletingNutritionId.value) return

  deletingNutritionId.value = nutritionId
  historyError.value = ''
  saveMessage.value = ''

  try {
    const session = await fetchAuthSession()
    const idToken = session.tokens?.idToken?.toString()

    if (!idToken) throw new Error('Your session has expired. Please sign in again.')

    const response = await fetchWithTimeout(
      apiEndpoint(`nutrition/${encodeURIComponent(nutritionId)}`),
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      },
    )

    if (!response.ok) {
      const result = await response.json().catch(() => ({}))
      throw new Error(result.message || 'The nutrition record could not be deleted.')
    }

    nutritionPendingDelete.value = ''
    saveMessage.value = 'Nutrition record deleted successfully.'
    await loadNutrition()
  } catch (error) {
    historyError.value = error.message || 'The nutrition record could not be deleted.'
  } finally {
    deletingNutritionId.value = ''
  }
}
</script>

<style scoped>
/* Page layout */
.app-shell {
  min-height: 100vh;
  display: flex;
  background: #f1f5f2;
  color: #172033;
  font-family: Inter, Arial, Helvetica, sans-serif;
}

/* Sidebar */
.sidebar {
  width: 270px;
  flex: 0 0 270px;
  min-height: 100vh;
  background: #fffefd;
  padding: 36px 28px;
  border-right: 1px solid #dfe8e2;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 1.5rem;
  font-weight: 800;
  margin-bottom: 46px;
}

.brand-logo {
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #cbed63;
  color: #17352c;
  border-radius: 12px;
  font-weight: 800;
}

.nav-menu {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.nav-item {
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

.sidebar-bottom {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.motivation-card {
  background: #e5f0e8;
  padding: 22px;
  border: 1px solid #d4e4d9;
  border-radius: 16px;
}

.motivation-card p {
  margin: 0 0 6px;
  font-weight: 700;
  font-size: 1.15rem;
}

.motivation-card span {
  color: #536760;
  font-size: 1rem;
  line-height: 1.5;
}

.logout-button {
  width: 100%;
  min-height: 48px;
  border: none;
  background: transparent;
  padding: 13px 16px;
  cursor: pointer;
  color: #52615d;
  font-size: 1.12rem;
  font-weight: 700;
}

/* Main content */
.main-content {
  flex: 1;
  width: 100%;
  max-width: 1500px;
  margin: 0 auto;
  padding: 42px 50px 60px;
}

/* Page header */
.topbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 24px;
  margin-bottom: 34px;
}

.topbar h1 {
  margin: 4px 0 6px;
  font-size: 2.6rem;
}

.eyebrow {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  color: #687083;
}

.subtitle {
  margin: 0;
  color: #687083;
  font-size: 1.1rem;
  line-height: 1.55;
}

.topbar-tools {
  display: flex;
  align-items: center;
  gap: 12px;
}

.account-pill {
  display: flex;
  flex-direction: column;
  background: #fffefd;
  padding: 12px 18px;
  border-radius: 14px;
  color: inherit;
  text-decoration: none;
  transition: border-color 0.2s ease, transform 0.2s ease;
  border: 1px solid #e7e9ed;
}

.account-pill:hover {
  border-color: #b8ca75;
  transform: translateY(-1px);
}

.account-pill span {
  font-weight: 700;
  font-size: 1rem;
}

.account-pill small {
  margin-top: 2px;
  color: #687083;
  font-size: 0.88rem;
}

/* Nutrition summary */
.nutrition-summary {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  margin-bottom: 24px;
}

.summary-card {
  min-height: 180px;
  padding: 26px;
  border-radius: 20px;
}

.summary-card p {
  margin: 0 0 16px;
  font-weight: 700;
  font-size: 1.02rem;
}

.summary-card h2 {
  margin: 0;
  font-size: 3rem;
}

.summary-card span {
  font-size: 0.95rem;
  color: #596174;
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

.pink-card {
  background: #f6dfe7;
}

.calorie-goal-card {
  margin-bottom: 24px;
  padding: 24px 26px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 18px 28px;
  border: 1px solid #d7e4d9;
  border-radius: 20px;
  background: linear-gradient(120deg, #e3f0e7, #f4f8df);
}

.goal-copy h2 {
  margin: 5px 0 6px;
  font-size: 1.45rem;
}

.goal-copy > p:last-child {
  margin: 0;
  color: #52655e;
  font-size: 1rem;
}

.goal-stats {
  display: flex;
  align-items: baseline;
  gap: 7px;
  white-space: nowrap;
}

.goal-stats strong {
  color: #173f34;
  font-size: 2rem;
}

.goal-stats span {
  color: #607069;
  font-size: 0.92rem;
  font-weight: 700;
}

.goal-progress {
  grid-column: 1 / -1;
  height: 12px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(23, 63, 52, 0.1);
}

.goal-progress span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #86ae3d, #cbed63);
  transition: width 0.35s ease;
}

.goal-note {
  grid-column: 1 / -1;
  margin: -7px 0 0;
  color: #68766f;
  font-size: 0.84rem;
}

.macro-balance-card {
  margin-bottom: 24px;
  padding: 26px;
  border: 1px solid #e0e5df;
  border-radius: 20px;
  background: #ffffff;
}

.macro-balance-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
}

.macro-balance-heading h2 {
  margin: 5px 0 6px;
  font-size: 1.45rem;
}

.macro-balance-heading p:last-child {
  max-width: 630px;
  margin: 0;
  color: #607069;
  font-size: 1rem;
}

.macro-ring {
  width: 136px;
  height: 136px;
  flex: 0 0 136px;
  display: grid;
  place-items: center;
  border-radius: 50%;
}

.macro-ring::before {
  content: '';
  grid-area: 1 / 1;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 0 0 1px rgba(29, 58, 48, 0.05);
}

.macro-ring > div {
  z-index: 1;
  grid-area: 1 / 1;
  display: grid;
  justify-items: center;
  gap: 1px;
}

.macro-ring strong {
  color: #193d33;
  font-size: 1.28rem;
}

.macro-ring span {
  color: #708078;
  font-size: 0.68rem;
  font-weight: 750;
}

.macro-ring-empty {
  background: #edf1ee;
}

.macro-breakdown {
  margin-top: 22px;
  display: grid;
  gap: 16px;
}

.macro-row-heading {
  margin-bottom: 7px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}

.macro-label {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: #273c35;
  font-size: 0.98rem;
  font-weight: 800;
}

.macro-label i {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.macro-row-heading strong {
  color: #65736d;
  font-size: 0.88rem;
}

.macro-progress {
  height: 9px;
  overflow: hidden;
  border-radius: 999px;
  background: #edf1ee;
}

.macro-progress span {
  display: block;
  height: 100%;
  border-radius: inherit;
  transition: width 0.35s ease;
}

.macro-empty {
  margin: 22px 0 0;
  padding: 16px;
  border-radius: 12px;
  background: #f3f6f3;
  color: #617169;
  font-weight: 650;
}

.macro-note {
  margin: 18px 0 0;
  color: #7a8781;
  font-size: 0.82rem;
  line-height: 1.5;
}

.nutrition-week-card {
  margin-bottom: 24px;
  padding: 26px;
  overflow: hidden;
  border: 1px solid #dce5e0;
  border-radius: 20px;
  background: linear-gradient(145deg, #ffffff, #f4f8f5);
}

.nutrition-week-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
}

.nutrition-week-heading h2 {
  margin: 5px 0 6px;
  font-size: 1.45rem;
}

.nutrition-week-heading p:last-child {
  margin: 0;
  color: #607069;
  font-size: 1rem;
}

.nutrition-week-stats {
  display: flex;
  gap: 10px;
}

.nutrition-week-stats span {
  min-width: 108px;
  padding: 11px 13px;
  display: grid;
  gap: 2px;
  border: 1px solid #d9e5dc;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.8);
  color: #6d7b75;
  font-size: 0.76rem;
  font-weight: 700;
  white-space: nowrap;
}

.nutrition-week-stats strong {
  color: #24483d;
  font-size: 1.15rem;
}

.nutrition-week-chart {
  position: relative;
  min-height: 235px;
  margin-top: 26px;
  padding: 28px 12px 0;
  display: grid;
  grid-template-columns: repeat(7, minmax(48px, 1fr));
  gap: 12px;
  border-bottom: 1px solid #dde5e0;
}

.week-goal-label {
  position: absolute;
  top: 0;
  right: 12px;
  color: #718079;
  font-size: 0.76rem;
  font-weight: 750;
}

.nutrition-week-day {
  min-width: 0;
  display: grid;
  grid-template-rows: 22px 160px auto auto;
  justify-items: center;
  gap: 5px;
  color: #66756e;
}

.nutrition-week-day.selected {
  color: #173f34;
}

.week-calories {
  overflow: hidden;
  max-width: 100%;
  color: inherit;
  font-size: 0.72rem;
  font-weight: 750;
  text-overflow: ellipsis;
}

.week-bar-track {
  position: relative;
  width: min(42px, 72%);
  height: 160px;
  display: flex;
  align-items: flex-end;
  overflow: visible;
  border-radius: 10px 10px 4px 4px;
  background: #e7eeea;
}

.week-bar-track::after {
  content: '';
  position: absolute;
  z-index: 2;
  right: -6px;
  bottom: var(--goal-position);
  left: -6px;
  border-top: 1px dashed rgba(67, 100, 88, 0.52);
}

.week-bar-track > span {
  width: 100%;
  min-height: 0;
  border-radius: inherit;
  background: linear-gradient(to top, #8dbbba, #b9d9d0);
  transition: height 0.35s ease;
}

.week-bar-track > span.reached {
  background: linear-gradient(to top, #8caf3f, #d0ea71);
}

.nutrition-week-day.selected .week-bar-track {
  box-shadow: 0 0 0 3px rgba(203, 237, 99, 0.36);
}

.nutrition-week-day strong {
  font-size: 0.82rem;
}

.nutrition-week-day small {
  font-size: 0.72rem;
}

.nutrition-week-note {
  margin: 14px 0 0;
  color: #7a8781;
  font-size: 0.82rem;
}

.hydration-card {
  margin-bottom: 24px;
  padding: 24px 26px;
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 24px;
  align-items: center;
  overflow: hidden;
  border: 1px solid #cfe2e2;
  border-radius: 20px;
  background: linear-gradient(120deg, #f8fffe, #e2f2f3);
}

.hydration-visual {
  width: 86px;
  height: 110px;
  display: grid;
  place-items: center;
  border: 3px solid #71aeb2;
  border-radius: 18px 18px 28px 28px;
  background: linear-gradient(to top, #91d5dc 0 52%, rgba(255, 255, 255, 0.75) 52%);
  color: #174b51;
  box-shadow: inset 0 0 0 5px rgba(255, 255, 255, 0.45);
}

.hydration-visual span {
  font-size: 1.35rem;
  font-weight: 850;
  letter-spacing: 0.03em;
}

.hydration-visual sub {
  font-size: 0.65em;
}

.hydration-content {
  min-width: 0;
}

.hydration-heading-row {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: flex-start;
}

.hydration-heading-row h2 {
  margin: 5px 0 5px;
  font-size: 1.45rem;
}

.hydration-heading-row p:last-child {
  margin: 0;
  color: #526c6d;
  font-size: 1rem;
}

.hydration-heading-row > strong {
  color: #226d75;
  font-size: 2rem;
}

.hydration-progress {
  height: 12px;
  margin-top: 17px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(34, 109, 117, 0.12);
}

.hydration-progress span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #65abb2, #8ed9df);
  transition: width 0.3s ease;
}

.hydration-controls {
  margin-top: 16px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
}

.water-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.water-actions button {
  min-height: 42px;
  padding: 9px 14px;
  border: 1px solid #9ac8cb;
  border-radius: 11px;
  background: #ffffff;
  color: #205c62;
  font: inherit;
  font-size: 0.94rem;
  font-weight: 780;
  cursor: pointer;
}

.water-actions button:hover:not(:disabled) {
  background: #dff3f4;
}

.water-actions .water-undo {
  border-color: #d2dedd;
  color: #617473;
}

.water-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.water-goal-control {
  display: grid;
  gap: 5px;
  color: #526c6d;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.water-goal-input {
  display: flex;
  align-items: center;
  border: 1px solid #b8d4d5;
  border-radius: 11px;
  background: #ffffff;
}

.water-goal-input input {
  width: 92px;
  min-height: 40px;
  padding: 8px 4px 8px 11px;
  border: 0;
  outline: 0;
  background: transparent;
  color: #173f43;
  font: inherit;
  font-size: 0.95rem;
  font-weight: 750;
}

.water-goal-input small {
  padding-right: 11px;
  color: #708486;
  font-size: 0.78rem;
  text-transform: none;
}

.hydration-note {
  min-height: 1.3em;
  margin: 11px 0 0;
  color: #667c7d;
  font-size: 0.83rem;
}

/* Content cards */
.content-card {
  background: #fffefd;
  padding: 28px;
  border: 1px solid #e7e9ec;
  border-radius: 20px;
  margin-bottom: 24px;
}

.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.section-heading h2 {
  margin: 4px 0 0;
  font-size: 1.4rem;
}

/* Add Food form */
.food-form {
  display: grid;
  grid-template-columns: 2fr repeat(4, 1fr) auto;
  gap: 12px;
  align-items: end;
}

.meal-template-library {
  margin-bottom: 18px;
  padding: 17px;
  border: 1px solid #d8e5dc;
  border-radius: 15px;
  background: #f5f9f6;
}

.meal-template-heading {
  margin-bottom: 12px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.meal-template-heading > div {
  display: grid;
  gap: 3px;
}

.meal-template-heading strong {
  color: #28483e;
  font-size: 1rem;
}

.meal-template-heading span,
.meal-template-heading small {
  color: #718079;
  font-size: .82rem;
}

.meal-template-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.meal-template-list article {
  min-width: 0;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border: 1px solid #d7e2dc;
  border-radius: 12px;
  background: #fff;
}

.meal-template-list article > div:first-child {
  display: grid;
  gap: 4px;
}

.meal-template-list article > div:first-child strong,
.meal-template-list article > div:first-child span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meal-template-list article > div:first-child span {
  color: #718079;
  font-size: .8rem;
}

.meal-template-actions {
  margin-top: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 7px;
}

.meal-template-actions button {
  min-height: 38px;
  padding: 7px 10px;
  border: 1px solid #bad552;
  border-radius: 9px;
  background: #e9f6b9;
  color: #315e51;
  font: inherit;
  font-size: .82rem;
  font-weight: 800;
  cursor: pointer;
}

.meal-template-actions .delete-meal-template {
  border-color: #e3c2bd;
  background: #fff;
  color: #a43a30;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.form-group label {
  font-size: 1rem;
  font-weight: 700;
}

.form-group input {
  width: 100%;
  box-sizing: border-box;
  min-height: 52px;
  padding: 13px 14px;
  border: 1px solid #dfe3e8;
  border-radius: 12px;
  outline: none;
  background: #ffffff;
  color: #172033;
  font-size: 1rem;
}

.form-group input:focus {
  border-color: #a9bc55;
}

.food-suggestions {
  margin-top: 16px;
  padding: 16px;
  border: 1px solid #e4eae6;
  border-radius: 14px;
  background: #f7faf8;
}

.suggestion-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.suggestion-heading > div {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.suggestion-heading strong {
  font-size: 0.95rem;
}

.suggestion-heading span,
.suggestion-heading > small {
  color: #718079;
  font-size: 0.82rem;
}

.suggestion-list {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
}

.suggestion-list button {
  padding: 9px 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid #d8e1dc;
  border-radius: 999px;
  background: #fffefd;
  color: #28483e;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 750;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease;
}

.suggestion-list button:hover,
.suggestion-list button.selected {
  border-color: #9ebc49;
  background: #e9f6b9;
  transform: translateY(-1px);
}

.suggestion-list button small {
  color: #718079;
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
}

.food-form-actions {
  display: flex;
  gap: 8px;
}

.add-button,
.cancel-food-edit-button {
  border: none;
  min-height: 52px;
  padding: 13px 20px;
  border-radius: 12px;
  font: inherit;
  font-weight: 700;
  font-size: 1rem;
  cursor: pointer;
}

.add-button {
  background: #cbed63;
  color: #17352c;
}

.cancel-food-edit-button {
  border: 1px solid #d5ddd8;
  background: #fff;
  color: #52615d;
}

.form-error {
  margin: 14px 0 0;
  color: #b42318;
  font-size: 1rem;
}

/* Today's meals */
.food-count {
  background: #f4f6f8;
  padding: 7px 12px;
  border-radius: 999px;
  font-size: 0.95rem;
  font-weight: 700;
}

.meal-heading-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.save-meal-template-button {
  min-height: 36px;
  padding: 8px 11px;
  border: 1px solid #b5ce65;
  border-radius: 9px;
  background: #eff8cf;
  color: #315e51;
  font: inherit;
  font-size: .86rem;
  font-weight: 800;
  cursor: pointer;
}

.save-meal-template-button:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.save-meal-template-form {
  margin: 0 0 16px;
  padding: 15px;
  display: grid;
  grid-template-columns: minmax(220px, 1fr) auto;
  align-items: end;
  gap: 10px;
  border: 1px solid #d8e5dc;
  border-radius: 13px;
  background: #f5f9f6;
}

.save-meal-template-form label {
  display: grid;
  gap: 6px;
  color: #52615d;
  font-size: .86rem;
  font-weight: 800;
}

.save-meal-template-form input {
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #ccd8d1;
  border-radius: 9px;
  background: #fff;
  color: #172033;
  font: inherit;
}

.save-meal-template-form > button {
  min-height: 44px;
  padding: 9px 14px;
  border: 1px solid #bad552;
  border-radius: 9px;
  background: #e2f58b;
  color: #17352c;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.save-meal-template-form p {
  grid-column: 1 / -1;
  margin: 0;
  color: #a43a30;
  font-size: .88rem;
  font-weight: 700;
}

.clear-meals-button {
  min-height: 36px;
  padding: 8px 11px;
  border: 1px solid #e3c2bd;
  border-radius: 9px;
  background: #fff;
  color: #a43a30;
  font: inherit;
  font-size: .86rem;
  font-weight: 750;
  cursor: pointer;
}

.clear-meals-button:hover {
  background: #fff2ef;
}

.empty-state {
  padding: 32px;
  text-align: center;
  background: #f7f8f9;
  border-radius: 16px;
}

.empty-state p {
  margin: 0 0 5px;
  font-weight: 700;
  font-size: 1.05rem;
}

.empty-state span {
  color: #687083;
  font-size: 1rem;
}

.meal-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.meal-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  background: #f7f8f9;
  border-radius: 16px;
}

.meal-item h3 {
  margin: 0 0 5px;
  font-size: 1.15rem;
}

.meal-item-actions {
  display: flex;
  gap: 8px;
}

.edit-meal-button,
.remove-button {
  border: none;
  background: #ffffff;
  padding: 10px 15px;
  border-radius: 10px;
  cursor: pointer;
  font: inherit;
  font-weight: 700;
  font-size: 0.95rem;
}

.edit-meal-button {
  border: 1px solid #cbd9d0;
  color: #315e51;
}

.meal-calories {
  margin: 0 0 5px;
  font-weight: 700;
  font-size: 1.02rem;
}

.meal-macros {
  margin: 0;
  color: #687083;
  font-size: 1rem;
}

.remove-button {
  color: #a43a30;
}

.save-btn {
  width: 100%;
  margin-top: 20px;
  padding: 14px;
  border: 0;
  border-radius: 12px;
  background: #cbed63;
  color: #17352c;
  font-size: 1.02rem;
  font-weight: 800;
  cursor: pointer;
}

.save-btn:disabled {
  background: #e8ece9;
  color: #919b97;
  cursor: not-allowed;
}

.save-message {
  margin: 14px 0 0;
  color: #315e51;
  font-size: 1rem;
  font-weight: 650;
}

.meal-action-notice {
  margin: 0 0 16px;
  padding: 12px 14px;
  border-radius: 11px;
  background: #edf7d0;
  color: #315e51;
  font-size: .95rem;
  font-weight: 700;
  line-height: 1.45;
}

.draft-notice {
  margin: 0 0 16px;
  padding: 10px 12px;
  border: 1px solid #dce6df;
  border-radius: 10px;
  background: #f5f8f6;
  color: #5d6f68;
  font-size: .9rem;
  line-height: 1.45;
}

/* Nutrition history */
.history-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.history-filters {
  margin: 18px 0 8px;
  padding: 16px;
  border: 1px solid #dfe8e2;
  border-radius: 14px;
  background: #f7faf8;
  display: grid;
  grid-template-columns: minmax(220px, 1fr) repeat(2, minmax(145px, .55fr)) auto;
  gap: 12px;
  align-items: end;
}

.history-filters label { display: flex; flex-direction: column; gap: 7px; color: #52615d; font-size: .88rem; font-weight: 750; }
.history-filters input { width: 100%; min-height: 44px; padding: 10px 12px; border: 1px solid #ccd8d1; border-radius: 10px; background: #fff; color: #172033; font: inherit; }
.history-filters input:focus { outline: 3px solid rgba(203, 237, 99, .32); border-color: #7da23a; }
.history-filters button, .clear-filter-button { min-height: 44px; padding: 10px 15px; border: 1px solid #ccd8d1; border-radius: 10px; background: #fff; color: #315e51; font: inherit; font-weight: 750; cursor: pointer; }
.history-filters button:hover, .clear-filter-button:hover { background: #eaf4c7; }

.history-pagination {
  margin-top: 4px;
  padding-top: 15px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-top: 1px solid #e0e7e3;
  color: #68766f;
  font-size: .9rem;
  font-weight: 700;
}

.history-pagination button {
  min-height: 42px;
  padding: 9px 15px;
  border: 1px solid #b9ccbf;
  border-radius: 10px;
  background: #fff;
  color: #315e51;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.history-pagination button:hover {
  background: #eef7d0;
}

.history-item {
  padding: 20px;
  background: #f7f8f9;
  border-radius: 16px;
}

.history-item h3 {
  margin: 0 0 12px;
  font-size: 1.12rem;
}

.history-food {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  padding: 8px 0;
  color: #687083;
  font-size: 1rem;
}

.history-food + .history-food {
  border-top: 1px solid #e5e7eb;
}

/* Header for each saved nutrition record. */
.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.history-actions {
  display: flex;
  gap: 8px;
}

.repeat-history-button,
.edit-history-button,
.delete-history-button {
  border: 1px solid #d7e1da;
  background: #ffffff;
  padding: 10px 14px;
  border-radius: 10px;
  cursor: pointer;
  font-weight: 700;
  font-size: 0.95rem;
}

.repeat-history-button {
  border-color: #bad552;
  background: #eef8c9;
  color: #315e51;
}

.repeat-history-button:hover:not(:disabled) {
  background: #e2f58b;
}

.edit-history-button {
  color: #315e51;
}

/* Delete button for a saved nutrition record. */
.delete-history-button {
  border-color: #e3c2bd;
  color: #a43a30;
}

.repeat-history-button:disabled,
.delete-history-button:disabled {
  cursor: wait;
  opacity: 0.55;
}

.delete-confirmation {
  margin: 0 0 12px;
  padding: 13px;
  display: flex;
  align-items: center;
  gap: 8px;
  border-radius: 11px;
  background: #fff0ed;
}

.delete-confirmation p {
  margin: 0 auto 0 0;
  display: flex;
  flex-direction: column;
  color: #7e322b;
  font-size: 0.92rem;
}

.delete-confirmation p span {
  margin-top: 2px;
  color: #985f58;
}

.delete-confirmation button {
  padding: 8px 11px;
  border: 1px solid #d8c2be;
  border-radius: 9px;
  background: white;
  color: #5b4c49;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 750;
  cursor: pointer;
}

.delete-confirmation .confirm-delete-button {
  border-color: #a33b31;
  background: #a33b31;
  color: white;
}

.delete-confirmation button:disabled {
  cursor: wait;
  opacity: 0.55;
}

.edit-nutrition-form {
  padding: 16px;
  border: 1px solid #cfddd4;
  border-radius: 14px;
  background: #f6faf7;
}

.edit-date-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
  color: #315e51;
  font-size: 0.9rem;
  font-weight: 750;
}

.edit-nutrition-form input {
  min-width: 0;
  min-height: 42px;
  box-sizing: border-box;
  padding: 9px 10px;
  border: 1px solid #d6dfd9;
  border-radius: 9px;
  background: #fff;
  color: #172033;
  font: inherit;
}

.edit-food-grid {
  display: grid;
  grid-template-columns: 1.6fr repeat(4, 0.7fr) auto;
  gap: 7px;
  margin-top: 8px;
}

.remove-edit-food {
  border: 0;
  background: transparent;
  color: #a43a30;
  font: inherit;
  font-size: 0.84rem;
  font-weight: 750;
  cursor: pointer;
}

.add-edit-food {
  margin-top: 12px;
  padding: 8px 11px;
  border: 1px dashed #9fb5a7;
  border-radius: 9px;
  background: #fff;
  color: #315e51;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 750;
  cursor: pointer;
}

.edit-form-actions {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.edit-form-actions button {
  padding: 9px 13px;
  border: 1px solid #cfd9d2;
  border-radius: 9px;
  background: #fff;
  color: #52615d;
  font: inherit;
  font-weight: 750;
  cursor: pointer;
}

.edit-form-actions .save-edit-button {
  border-color: #cbed63;
  background: #cbed63;
  color: #17352c;
}

.edit-form-actions button:disabled {
  cursor: wait;
  opacity: 0.55;
}

.history-error {
  margin: 16px 0;
  padding: 14px;
  border-radius: 11px;
  background: #fff1f0;
  color: #8f2e25;
}

.history-error p {
  margin: 0 0 10px;
}

.history-error button {
  padding: 8px 12px;
  border: 0;
  border-radius: 8px;
  background: #8f2e25;
  color: white;
  font: inherit;
  font-weight: 750;
  cursor: pointer;
}

.history-spinner {
  width: 30px;
  height: 30px;
  border: 4px solid #dfe8e2;
  border-top-color: #79a337;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Responsive layout */
@media (max-width: 1000px) {
  .nutrition-summary {
    grid-template-columns: repeat(2, 1fr);
  }

  .food-form {
    grid-template-columns: repeat(2, 1fr);
  }

  .food-form-actions {
    grid-column: 1 / -1;
  }

  .history-filters { grid-template-columns: 1fr 1fr; }
  .history-search { grid-column: 1 / -1; }

  .meal-template-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .sidebar {
    display: none;
  }

  .main-content {
    padding: 32px 24px 48px;
  }

  .topbar {
    flex-direction: column;
  }

  .topbar-tools {
    width: 100%;
  }
}

@media (max-width: 600px) {
  .nutrition-summary,
  .food-form {
    grid-template-columns: 1fr;
  }

  .account-pill {
    display: none;
  }

  .main-content {
    padding: 24px 16px 40px;
  }

  .food-form-actions {
    flex-direction: column;
  }

  .food-form-actions button {
    width: 100%;
  }

  .meal-item {
    align-items: flex-start;
    flex-direction: column;
    gap: 14px;
  }

  .meal-item-actions {
    width: 100%;
  }

  .meal-item-actions button {
    flex: 1;
  }

  .meal-heading-actions {
    align-items: flex-end;
    flex-direction: column;
  }

  .meal-template-list,
  .save-meal-template-form {
    grid-template-columns: 1fr;
  }

  .meal-template-heading {
    flex-direction: column;
  }

  .calorie-goal-card {
    grid-template-columns: 1fr;
  }

  .macro-balance-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .macro-ring {
    width: 120px;
    height: 120px;
    flex-basis: 120px;
  }

  .macro-ring::before {
    width: 84px;
    height: 84px;
  }

  .macro-row-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 5px;
  }

  .nutrition-week-heading,
  .nutrition-week-stats {
    flex-direction: column;
  }

  .nutrition-week-stats {
    width: 100%;
  }

  .nutrition-week-stats span {
    width: 100%;
  }

  .nutrition-week-card {
    padding: 22px 16px;
  }

  .nutrition-week-chart {
    margin-right: -8px;
    margin-left: -8px;
    padding-right: 4px;
    padding-left: 4px;
    gap: 5px;
  }

  .week-bar-track {
    width: min(28px, 72%);
  }

  .goal-stats,
  .goal-progress,
  .goal-note {
    grid-column: 1;
  }

  .hydration-card {
    grid-template-columns: 1fr;
  }

  .hydration-visual {
    width: 58px;
    height: 68px;
    border-radius: 13px 13px 19px 19px;
  }

  .hydration-controls {
    align-items: stretch;
    flex-direction: column;
  }

  .water-actions button {
    flex: 1 1 120px;
  }

  .water-goal-control,
  .water-goal-input {
    width: 100%;
  }

  .water-goal-input input {
    flex: 1;
  }

  .suggestion-heading,
  .suggestion-heading > div {
    align-items: flex-start;
    flex-direction: column;
    gap: 4px;
  }

  .suggestion-list button {
    width: 100%;
    justify-content: space-between;
    border-radius: 11px;
  }

  .delete-confirmation {
    align-items: stretch;
    flex-wrap: wrap;
  }

  .delete-confirmation p {
    width: 100%;
  }

  .edit-food-grid {
    grid-template-columns: 1fr 1fr;
  }

  .edit-food-grid input[aria-label='Food name'] {
    grid-column: 1 / -1;
  }

  .history-filters { grid-template-columns: 1fr; }
  .history-search { grid-column: auto; }
}
</style>
