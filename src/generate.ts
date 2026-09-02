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

  const result = formatStructuredResult(payload)
  if (!result) {
    throw new Error('生成失败，请稍后重试。')
  }

  return result
}

function readStringProperty(
  payload: unknown,
  property: string,
): string | null {
  if (typeof payload !== 'object' || payload === null) {
    return null
  }

  const value: unknown = (payload as Record<string, unknown>)[property]
  return typeof value === 'string' && value.trim() ? value : null
}

function formatStructuredResult(payload: unknown): string | null {
  const summary = readStringProperty(payload, 'summary')
  const questions = readStringArray(payload, 'questions')
  const technicalPlan = readStringArray(payload, 'technical_plan')
  const risks = readStringArray(payload, 'risks')

  if (!summary || !questions || !technicalPlan || !risks) {
    return null
  }

  return [
    `需求概要\n${summary}`,
    `待澄清问题\n${formatList(questions)}`,
    `技术方案\n${formatList(technicalPlan)}`,
    `风险点\n${formatList(risks)}`,
  ].join('\n\n')
}

function readStringArray(payload: unknown, property: string): string[] | null {
  if (typeof payload !== 'object' || payload === null) {
    return null
  }

  const value: unknown = (payload as Record<string, unknown>)[property]
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
    ? value
    : null
}

function formatList(items: string[]): string {
  return items.map((item, index) => `${index + 1}. ${item}`).join('\n')
}
