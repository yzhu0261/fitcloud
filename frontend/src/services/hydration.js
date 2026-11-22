import { getCurrentUser } from 'aws-amplify/auth'
import {
  isUserDataCloudEnabled,
  loadUserDataPrefix,
  saveUserData,
} from './userData.js'

const HYDRATION_PREFIX = 'repvelta:hydration'

export const hydrationUpdatedEvent = 'repvelta:hydration-updated'

const normaliseHydration = (value = {}) => {
  const intake = Number(value.intakeMl)
  const goal = Number(value.goalMl)

  return {
    intakeMl: Number.isFinite(intake) && intake >= 0 && intake <= 20000 ? intake : 0,
    goalMl: Number.isFinite(goal) && goal >= 500 && goal <= 10000 ? goal : 2000,
  }
}

export const getHydrationStorageKey = (username, date) => {
  if (!username || !date) return ''
  return `${HYDRATION_PREFIX}:${username}:${date}`
}

export const loadHydration = (username, date) => {
  const key = getHydrationStorageKey(username, date)

  if (!key) return normaliseHydration()

  try {
    return normaliseHydration(JSON.parse(localStorage.getItem(key) || 'null'))
  } catch {
    localStorage.removeItem(key)
    return normaliseHydration()
  }
}

const loadStoredHydration = (username, date) => {
  const key = getHydrationStorageKey(username, date)

  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null') || {}
    return { ...normaliseHydration(value), updatedAt: String(value.updatedAt || '') }
  } catch {
    return { ...normaliseHydration(), updatedAt: '' }
  }
}

export const loadHydrationHistory = (username) => {
  if (!username) return []

  const keyPrefix = `${HYDRATION_PREFIX}:${username}:`
  const records = []

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)

    if (!key?.startsWith(keyPrefix)) continue

    const date = key.slice(keyPrefix.length)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue

    records.push({ date, ...loadHydration(username, date) })
  }

  return records.sort((a, b) => a.date.localeCompare(b.date))
}

export const saveHydration = (username, date, hydration) => {
  const key = getHydrationStorageKey(username, date)
  const savedHydration = normaliseHydration(hydration)

  if (!key) return savedHydration

  const record = { ...savedHydration, updatedAt: new Date().toISOString() }
  localStorage.setItem(key, JSON.stringify(record))

  if (isUserDataCloudEnabled()) {
    void saveUserData(`hydration#${date}`, record).catch(() => {})
  }
  window.dispatchEvent(
    new CustomEvent(hydrationUpdatedEvent, {
      detail: { username, date, ...savedHydration },
    }),
  )

  return savedHydration
}

export const syncHydrationHistory = async (username) => {
  if (!username || !isUserDataCloudEnabled()) return loadHydrationHistory(username)

  try {
    const cloudItems = await loadUserDataPrefix('hydration')
    const cloudDates = new Set()
    const pendingUploads = []

    cloudItems.forEach((item) => {
      const date = String(item.key || '').replace(/^hydration#/, '')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return

      cloudDates.add(date)
      const local = loadStoredHydration(username, date)
      const cloud = {
        ...normaliseHydration(item.value),
        updatedAt: String(item.value?.updatedAt || item.updatedAt || ''),
      }

      if (local.updatedAt && local.updatedAt > cloud.updatedAt) {
        pendingUploads.push(saveUserData(`hydration#${date}`, local))
      } else {
        localStorage.setItem(getHydrationStorageKey(username, date), JSON.stringify(cloud))
      }
    })

    loadHydrationHistory(username).forEach((record) => {
      if (cloudDates.has(record.date)) return
      const local = loadStoredHydration(username, record.date)
      pendingUploads.push(saveUserData(`hydration#${record.date}`, local))
    })

    await Promise.allSettled(pendingUploads)
  } catch {
    // Local hydration remains available when cloud sync is temporarily unavailable.
  }

  return loadHydrationHistory(username)
}

export const clearCurrentUserHydration = async () => {
  const user = await getCurrentUser()
  const keyPrefix = `${HYDRATION_PREFIX}:${user.username}:`
  const keysToRemove = []

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (key?.startsWith(keyPrefix)) keysToRemove.push(key)
  }

  keysToRemove.forEach((key) => localStorage.removeItem(key))
}
