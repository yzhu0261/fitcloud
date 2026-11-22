import { fetchAuthSession } from 'aws-amplify/auth'
import { USER_DATA_API_URL } from '../config/appConfig.js'
import { fetchWithTimeout } from './apiClient.js'

const authorizationHeader = async () => {
  const session = await fetchAuthSession()
  const idToken = session.tokens?.idToken?.toString()
  if (!idToken) throw new Error('Your session has expired. Please sign in again.')
  return `Bearer ${idToken}`
}

const request = async (query = '', options = {}) => {
  if (!USER_DATA_API_URL) return null

  const response = await fetchWithTimeout(`${USER_DATA_API_URL}${query}`, {
    ...options,
    headers: {
      Authorization: await authorizationHeader(),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const result = response.status === 204 ? {} : await response.json()

  if (!response.ok) throw new Error(result.message || 'User data could not be processed.')
  return result
}

export const isUserDataCloudEnabled = () => Boolean(USER_DATA_API_URL)

export const loadUserDataPrefix = async (prefix) => {
  const result = await request(`?prefix=${encodeURIComponent(prefix)}`)
  return result?.items || []
}

export const saveUserData = async (key, value) => {
  const result = await request('', {
    method: 'PUT',
    body: JSON.stringify({ key, value }),
  })
  return result || { key, value, cloudSynced: false }
}

export const deleteUserData = async (key) => {
  const result = await request(`?key=${encodeURIComponent(key)}`, { method: 'DELETE' })
  return result || { deleted: false, key }
}
