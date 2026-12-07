import {
  deleteUserData,
  isUserDataCloudEnabled,
  loadUserDataPrefix,
  saveUserData,
} from './userData.js'

const cloud = {
  enabled: isUserDataCloudEnabled,
  load: loadUserDataPrefix,
  save: saveUserData,
  remove: deleteUserData,
}

const getStorage = () => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export const createTemplateLibrary = ({ prefix, normalise }, api = cloud) => {
  const cloudKey = `${prefix}#library`
  const queues = new Map()
  const owner = (key) => key.slice(key.lastIndexOf(':') + 1)

  const enqueue = (key, operation) => {
    const previous = queues.get(key) ?? Promise.resolve()
    const task = previous.catch(() => {}).then(operation)
    queues.set(key, task)
    const release = () => {
      if (queues.get(key) === task) queues.delete(key)
    }
    void task.then(release, release)
    return task
  }

  const read = (storage, key) => {
    const raw = storage.getItem(key)
    try {
      const value = JSON.parse(raw)
      return {
        raw,
        templates: normalise(Array.isArray(value) ? value : value?.templates),
        pending: value?.pending === true,
      }
    } catch {
      return { raw, templates: [], pending: false }
    }
  }

  const load = (key) => {
    const storage = getStorage()
    return storage && key ? read(storage, key).templates : []
  }

  const upload = async (storage, key, snapshot) => {
    await api.save(cloudKey, snapshot.templates, owner(key))
    // A newer edit may have arrived while this upload was running.
    if (storage.getItem(key) === snapshot.raw) {
      storage.setItem(key, JSON.stringify(snapshot.templates))
    }
  }

  const save = (key, templates) => {
    const storage = getStorage()
    if (!storage || !key) return []

    const saved = normalise(templates)
    const enabled = api.enabled()
    storage.setItem(key, JSON.stringify(enabled ? { templates: saved, pending: true } : saved))
    if (enabled) {
      void enqueue(key, async () => {
        const snapshot = read(storage, key)
        if (snapshot.pending) await upload(storage, key, snapshot)
      }).catch(() => {})
    }
    return saved
  }

  const sync = async (key) => {
    const storage = getStorage()
    if (!storage || !key || !api.enabled()) return load(key)

    return enqueue(key, async () => {
      const snapshot = read(storage, key)
      try {
        if (snapshot.pending) {
          // Pending local edits win, including an empty library after deletion.
          await upload(storage, key, snapshot)
        } else {
          const items = await api.load(prefix, owner(key))
          if (storage.getItem(key) !== snapshot.raw) return load(key)

          const remote = items.find((item) => item.key === cloudKey)
          if (Array.isArray(remote?.value)) {
            storage.setItem(key, JSON.stringify(normalise(remote.value)))
          } else if (!remote && snapshot.templates.length) {
            await upload(storage, key, snapshot)
          }
        }
      } catch {
        // Keep any pending edit so the next sync can retry it.
      }
      return load(key)
    })
  }

  const clear = async (key) => {
    await enqueue(key, async () => {
      getStorage()?.removeItem(key)
      if (api.enabled()) await api.remove(cloudKey, owner(key)).catch(() => {})
    })
  }

  return { load, save, sync, clear }
}
