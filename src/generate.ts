export async function requestTechnicalSolution(
  requirement: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  let response: Response

  try {
    response = await fetchImpl('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requirement }),
    })
  } catch {
    throw new Error('生成失败，请稍后重试。')
  }

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(readStringProperty(payload, 'error') ?? '生成失败，请稍后重试。')
  }

  const result = readStringProperty(payload, 'result')
  if (!result) {
    throw new Error('生成失败，请稍后重试。')
  }

  return result
}

function readStringProperty(
  payload: unknown,
  property: 'error' | 'result',
): string | null {
  if (typeof payload !== 'object' || payload === null) {
    return null
  }

  const value: unknown = (payload as Record<string, unknown>)[property]
  return typeof value === 'string' && value.trim() ? value : null
}
