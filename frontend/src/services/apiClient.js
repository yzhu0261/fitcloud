const DEFAULT_TIMEOUT_MS = 20000

export const fetchWithTimeout = async (resource, options = {}) => {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal: externalSignal,
    ...fetchOptions
  } = options
  const controller = new AbortController()
  const abortFromExternalSignal = () => controller.abort(externalSignal?.reason)

  if (externalSignal) {
    if (externalSignal.aborted) controller.abort(externalSignal.reason)
    else externalSignal.addEventListener('abort', abortFromExternalSignal, { once: true })
  }

  const timeoutId = setTimeout(() => controller.abort('timeout'), timeoutMs)

  try {
    return await fetch(resource, { ...fetchOptions, signal: controller.signal })
  } catch (error) {
    if (controller.signal.aborted && !externalSignal?.aborted) {
      throw new Error('The request took too long. Check your connection and try again.', {
        cause: error,
      })
    }

    if (error instanceof TypeError) {
      throw new Error(
        'The service could not be reached. Check your internet connection and try again.',
        { cause: error },
      )
    }

    throw error
  } finally {
    clearTimeout(timeoutId)
    externalSignal?.removeEventListener('abort', abortFromExternalSignal)
  }
}
