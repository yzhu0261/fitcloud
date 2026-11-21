import { createRouter, createWebHistory } from 'vue-router'

import HomeView from '../views/HomeView.vue'
import LoginView from '../views/LoginView.vue'
import RegisterView from '../views/RegisterView.vue'
import DashboardView from '../views/DashboardView.vue'
import { getCurrentUser } from 'aws-amplify/auth'
import WorkoutView from '../views/WorkoutView.vue'
import ProgressView from '../views/ProgressView.vue'
import AccountView from '../views/AccountView.vue'
import CoachView from '../views/CoachView.vue'
import PlanView from '../views/PlanView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),

  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: {
        guestOnly: true,
      },
    },
    {
      path: '/register',
      name: 'register',
      component: RegisterView,
      meta: {
        guestOnly: true,
      },
    },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      component: () => import('../views/ForgotPasswordView.vue'),
      meta: {
        guestOnly: true,
      },
    },
    {
      path: '/privacy',
      name: 'privacy',
      component: () => import('../views/PrivacyView.vue'),
    },
    {
      path: '/terms',
      name: 'terms',
      component: () => import('../views/TermsView.vue'),
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: DashboardView,
      meta: {
        requiresAuth: true,
      },
    },
    {
      path: '/workout',
      name: 'workout',
      component: WorkoutView,
      meta: {
        requiresAuth: true,
      },
    },
    {
      path: '/nutrition',
      name: 'nutrition',
      component: () => import('../views/NutritionView.vue'),
      meta: {
        requiresAuth: true,
      },
    },
    {
      path: '/progress',
      name: 'progress',
      component: ProgressView,
      meta: {
        requiresAuth: true,
      },
    },
    {
      path: '/body',
      name: 'body-metrics',
      component: () => import('../views/BodyMetricsView.vue'),
      meta: {
        requiresAuth: true,
      },
    },
    {
      path: '/account',
      name: 'account',
      component: AccountView,
      meta: {
        requiresAuth: true,
      },
    },
    {
      path: '/coach',
      name: 'coach',
      component: CoachView,
      meta: {
        requiresAuth: true,
      },
    },
    {
      path: '/plan',
      name: 'plan',
      component: PlanView,
      meta: {
        requiresAuth: true,
      },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('../views/NotFoundView.vue'),
    },
  ],
})

router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth && !to.meta.guestOnly) return

  const isAuthenticated = await getCurrentUser()
    .then(() => true)
    .catch(() => false)

  if (to.meta.requiresAuth && !isAuthenticated) {
    return {
      name: 'login',
      query: { redirect: to.fullPath },
    }
  }

  if (to.meta.guestOnly && isAuthenticated) {
    return { name: 'dashboard' }
  }
})

export default router
