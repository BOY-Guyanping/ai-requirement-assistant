import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DeepSeekError,
  generateTechnicalSolution,
} from './deepseek.ts'

test('sends the fixed model, prompt, and server authorization to DeepSeek', async () => {
  let recordedUrl = ''
  let recordedInit: RequestInit | undefined
  const fetchImpl: typeof fetch = async (input, init) => {
    recordedUrl = String(input)
    recordedInit = init
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              role: 'assistant',
              content: '生成结果',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }

  const result = await generateTechnicalSolution('设计登录系统', {
    apiKey: 'server-secret',
    fetchImpl,
  })

  assert.equal(result, '生成结果')
  assert.equal(recordedUrl, 'https://api.deepseek.com/chat/completions')
  assert.equal(recordedInit?.method, 'POST')
  assert.equal(
    new Headers(recordedInit?.headers).get('Authorization'),
    'Bearer server-secret',
  )
  const body = JSON.parse(String(recordedInit?.body)) as {
    model: string
    messages: Array<{ role: string; content: string }>
  }
  assert.equal(body.model, 'deepseek-chat')
  assert.match(body.messages[0]?.content ?? '', /只返回 JSON/)
  assert.match(body.messages[0]?.content ?? '', /technical_plan/)
  assert.match(body.messages[0]?.content ?? '', /不要返回 Markdown/)
  assert.match(body.messages[0]?.content ?? '', /不要使用 ```json 代码块/)
  assert.deepEqual(body.messages.at(-1), {
    role: 'user',
    content: '设计登录系统',
  })
})

test('maps a rejected network request to a safe upstream error', async () => {
  const fetchImpl: typeof fetch = async () => {
    throw new Error('request exposed server-secret')
  }

  await assert.rejects(
    generateTechnicalSolution('需求', {
      apiKey: 'server-secret',
      fetchImpl,
    }),
    (error: unknown) => {
      assert.ok(error instanceof DeepSeekError)
      assert.equal(error.kind, 'upstream')
      assert.doesNotMatch(error.message, /server-secret/)
      return true
    },
  )
})

test('maps a non-success response to a safe upstream error', async () => {
  const fetchImpl: typeof fetch = async () =>
    new Response('upstream body contains server-secret', { status: 429 })

  await assert.rejects(
    generateTechnicalSolution('需求', {
      apiKey: 'server-secret',
      fetchImpl,
    }),
    (error: unknown) => {
      assert.ok(error instanceof DeepSeekError)
      assert.equal(error.kind, 'upstream')
      assert.doesNotMatch(error.message, /server-secret/)
      return true
    },
  )
})

test('rejects a successful response without assistant content', async () => {
  const fetchImpl: typeof fetch = async () =>
    new Response(JSON.stringify({ choices: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })

  await assert.rejects(
    generateTechnicalSolution('需求', { apiKey: 'key', fetchImpl }),
    (error: unknown) => {
      assert.ok(error instanceof DeepSeekError)
      assert.equal(error.kind, 'invalid-response')
      return true
    },
  )
})
