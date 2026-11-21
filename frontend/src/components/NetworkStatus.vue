<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const isOnline = ref(true)
const showRestored = ref(false)
let restoredTimer = null

const handleOffline = () => {
  clearTimeout(restoredTimer)
  showRestored.value = false
  isOnline.value = false
}

const handleOnline = () => {
  const wasOffline = !isOnline.value
  isOnline.value = true

  if (wasOffline) {
    showRestored.value = true
    clearTimeout(restoredTimer)
    restoredTimer = setTimeout(() => {
      showRestored.value = false
    }, 4000)
  }
}

onMounted(() => {
  isOnline.value = navigator.onLine
  window.addEventListener('offline', handleOffline)
  window.addEventListener('online', handleOnline)
})

onBeforeUnmount(() => {
  clearTimeout(restoredTimer)
  window.removeEventListener('offline', handleOffline)
  window.removeEventListener('online', handleOnline)
})
</script>

<template>
  <Transition name="network-message">
    <div v-if="!isOnline" class="network-status offline" role="alert">
      <strong>You are offline</strong>
      <span>Unsaved cloud changes may not be available until your connection returns.</span>
    </div>
    <div v-else-if="showRestored" class="network-status restored" role="status">
      <strong>Connection restored</strong>
      <span>You can continue saving your activity.</span>
    </div>
  </Transition>
</template>

<style scoped>
.network-status { position: fixed; z-index: 2000; top: 16px; left: 50%; width: min(520px, calc(100% - 28px)); padding: 13px 17px; display: flex; align-items: center; justify-content: center; gap: 9px; border-radius: 13px; transform: translateX(-50%); box-shadow: 0 14px 36px rgba(26, 47, 40, .2); font-family: Inter, Arial, Helvetica, sans-serif; font-size: .9rem; }
.network-status strong { white-space: nowrap; }
.network-status span { line-height: 1.4; }
.offline { border: 1px solid #e8c08d; background: #fff3df; color: #6f431a; }
.restored { border: 1px solid #c6d99b; background: #f1f8d9; color: #294f35; }
.network-message-enter-active, .network-message-leave-active { transition: opacity .2s ease, transform .2s ease; }
.network-message-enter-from, .network-message-leave-to { opacity: 0; transform: translate(-50%, -12px); }
@media (max-width: 600px) {
  .network-status { top: 10px; align-items: flex-start; flex-direction: column; gap: 2px; }
}
</style>
