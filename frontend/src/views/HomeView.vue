<script setup>
import { ref, onMounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { getCurrentUser, signOut } from 'aws-amplify/auth'
import BrandMark from '../components/BrandMark.vue'

const router = useRouter()

const isLoggedIn = ref(false)

onMounted(async () => {
  try {
    await getCurrentUser()
    isLoggedIn.value = true
  } catch {
    isLoggedIn.value = false
  }
})

const handleLogout = async () => {
  await signOut()
  isLoggedIn.value = false
  router.push('/login')
}
</script>

<template>
  <main class="home">
    <div class="home-brand"><BrandMark /><span>Movement, made visible.</span></div>
    <h1>RepVelta</h1>

    <p>Track your fitness. Understand your nutrition. See your progress.</p>

    <div class="actions">
      <template v-if="!isLoggedIn">
        <RouterLink class="button" to="/login">
          Login
        </RouterLink>

        <RouterLink class="button" to="/register">
          Create Account
        </RouterLink>
      </template>

      <button
        v-else
        type="button"
        @click="handleLogout"
      >
        Logout
      </button>
    </div>

    <nav class="home-legal-links" aria-label="Legal information">
      <RouterLink to="/privacy">Privacy Policy</RouterLink>
      <span aria-hidden="true">·</span>
      <RouterLink to="/terms">Terms of Use</RouterLink>
    </nav>
  </main>
</template>

<style scoped>
.home {
  min-height: 100vh;
  display: grid;
  place-content: center;
  padding: 48px 24px;
  background: linear-gradient(135deg, #edf5df 0%, #eef4f1 52%, #e8f1f5 100%);
  color: #17352c;
  font-family: Inter, Arial, Helvetica, sans-serif;
  text-align: center;
}

.home h1 {
  margin: 0;
  font-size: clamp(3.2rem, 7vw, 5.5rem);
  letter-spacing: -0.05em;
}

.home-brand { margin: 0 auto 20px; display: inline-flex; align-items: center; gap: 12px; color: #52615d; font-size: .95rem; font-weight: 750; letter-spacing: .02em; }

.home > p {
  max-width: 720px;
  margin: 22px auto 34px;
  color: #52615d;
  font-size: clamp(1.15rem, 2vw, 1.4rem);
  line-height: 1.6;
}

.actions {
  display: flex;
  justify-content: center;
  gap: 12px;
}

.button,
.actions button {
  min-width: 150px;
  padding: 14px 22px;
  border: 0;
  background: #cbed63;
  color: #17352c;
  font-size: 1.05rem;
  font-weight: 800;
  text-decoration: none;
  border-radius: 12px;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(121, 168, 50, 0.18);
}

.home-legal-links { margin-top: 28px; display: flex; justify-content: center; gap: 9px; color: #91a09a; font-size: .88rem; }
.home-legal-links a { color: #617169; font-weight: 700; text-decoration: none; }
.home-legal-links a:hover { color: #173f34; text-decoration: underline; }
</style>
