const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions'

const SYSTEM_PROMPT = `你是一名资深软件架构师。请根据用户需求只返回 JSON，且必须严格使用以下结构：
{
  "summary": "需求概要",
  "questions": ["待澄清问题1"],
  "technical_plan": ["技术方案1"],
  "risks": ["风险点1"]
}
不要返回 Markdown，不要使用 \`\`\`json 代码块，不要添加 JSON 之外的任何解释或文字。`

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
