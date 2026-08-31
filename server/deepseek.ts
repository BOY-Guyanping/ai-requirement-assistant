const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions'

const SYSTEM_PROMPT =
  '你是一名资深软件架构师。请根据需求输出结构清晰、可执行的中文技术方案，包括目标、架构、模块、数据流、风险和实施步骤。'

export class DeepSeekError extends Error {
  readonly kind: 'upstream' | 'invalid-response'

  constructor(kind: 'upstream' | 'invalid-response') {
    super(
      kind === 'upstream'
        ? 'DeepSeek request failed'
        : 'DeepSeek returned an invalid response',
    )
    this.name = 'DeepSeekError'
    this.kind = kind
  }
}

export async function generateTechnicalSolution(
  requirement: string,
  options: { apiKey: string; fetchImpl?: typeof fetch },
): Promise<string> {
  const fetchImpl = options.fetchImpl ?? fetch
  let response: Response

  try {
    response = await fetchImpl(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: requirement },
        ],
      }),
    })
  } catch {
    throw new DeepSeekError('upstream')
  }

  if (!response.ok) {
    throw new DeepSeekError('upstream')
  }

  const payload: unknown = await response.json().catch(() => null)
  const content = readAssistantContent(payload)
  if (!content) {
    throw new DeepSeekError('invalid-response')
  }

  return content
}

function readAssistantContent(payload: unknown): string | null {
  if (!isRecord(payload) || !Array.isArray(payload.choices)) {
    return null
  }

  const firstChoice: unknown = payload.choices[0]
  if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) {
    return null
  }

  const content: unknown = firstChoice.message.content
  return typeof content === 'string' && content.trim() ? content : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
