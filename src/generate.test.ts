import assert from 'node:assert/strict'
import test from 'node:test'
import { requestTechnicalSolution } from './generate.ts'

test('posts the requirement and returns the generated result', async () => {
  let recordedUrl = ''
  let recordedInit: RequestInit | undefined
  const fetchImpl: typeof fetch = async (input, init) => {
    recordedUrl = String(input)
    recordedInit = init
    return Response.json({ result: '技术方案' })
  }

  const result = await requestTechnicalSolution('设计登录系统', fetchImpl)

  assert.equal(result, '技术方案')
  assert.equal(recordedUrl, '/api/generate')
  assert.equal(recordedInit?.method, 'POST')
  assert.equal(
    new Headers(recordedInit?.headers).get('Content-Type'),
    'application/json',
  )
  assert.deepEqual(JSON.parse(String(recordedInit?.body)), {
    requirement: '设计登录系统',
  })
})

test('preserves a safe error message returned by the API', async () => {
  const fetchImpl: typeof fetch = async () =>
    Response.json(
      { error: 'AI 服务暂时不可用，请稍后重试。' },
      { status: 502 },
    )

  await assert.rejects(
    requestTechnicalSolution('需求', fetchImpl),
    { message: 'AI 服务暂时不可用，请稍后重试。' },
  )
})

test('uses a generic error for a network failure', async () => {
  const fetchImpl: typeof fetch = async () => {
    throw new TypeError('network details')
  }

  await assert.rejects(requestTechnicalSolution('需求', fetchImpl), {
    message: '生成失败，请稍后重试。',
  })
})

test('uses a generic error for malformed JSON', async () => {
  const fetchImpl: typeof fetch = async () =>
    new Response('not json', {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })

  await assert.rejects(requestTechnicalSolution('需求', fetchImpl), {
    message: '生成失败，请稍后重试。',
  })
})

test('uses a generic error when a successful response has no result', async () => {
  const fetchImpl: typeof fetch = async () => Response.json({ result: '' })

  await assert.rejects(requestTechnicalSolution('需求', fetchImpl), {
    message: '生成失败，请稍后重试。',
  })
})
