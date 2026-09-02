import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import test from 'node:test'
import type { Server } from 'node:http'
import { createApp } from './app.ts'
import { DeepSeekError } from './deepseek.ts'

type Generate = (requirement: string) => Promise<string>

async function startApp(options?: { apiKey?: string; generate?: Generate }) {
  const server = await new Promise<Server>((resolve, reject) => {
    const listeningServer = createApp(options).listen(
      0,
      '127.0.0.1',
      (error?: Error) => {
        if (error) {
          reject(error)
          return
        }
        resolve(listeningServer)
      },
    )
  })
  const address = server.address() as AddressInfo

  return {
    postJson: (body: unknown) =>
      fetch(`http://127.0.0.1:${address.port}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

test('rejects a blank requirement without calling the generator', async (t) => {
  let generateCalls = 0
  const running = await startApp({
    apiKey: 'key',
    generate: async () => {
      generateCalls += 1
      return 'unexpected'
    },
  })
  t.after(running.close)

  const response = await running.postJson({ requirement: '   ' })

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), {
    error: '请提供有效的需求内容。',
  })
  assert.equal(generateCalls, 0)
})

test('parses and directly returns a generated JSON solution', async (t) => {
  const requirements: string[] = []
  const running = await startApp({
    apiKey: 'key',
    generate: async (requirement) => {
      requirements.push(requirement)
      return JSON.stringify({
        summary: '需求概要',
        questions: ['待澄清问题1'],
        technical_plan: ['技术方案1'],
        risks: ['风险点1'],
      })
    },
  })
  t.after(running.close)

  const response = await running.postJson({
    requirement: '  设计登录系统  ',
  })

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    summary: '需求概要',
    questions: ['待澄清问题1'],
    technical_plan: ['技术方案1'],
    risks: ['风险点1'],
  })
  assert.deepEqual(requirements, ['设计登录系统'])
})

test('logs the raw model response and returns a clear error for invalid JSON', async (t) => {
  const rawResponse = '这不是 JSON'
  const loggedValues: unknown[][] = []
  const originalConsoleError = console.error
  console.error = (...values: unknown[]) => {
    loggedValues.push(values)
  }
  t.after(() => {
    console.error = originalConsoleError
  })

  const running = await startApp({
    apiKey: 'key',
    generate: async () => rawResponse,
  })
  t.after(running.close)

  const response = await running.postJson({ requirement: '需求' })

  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), {
    error: 'AI 服务返回的内容不是有效 JSON，无法生成结构化结果。',
  })
  assert.deepEqual(loggedValues, [
    ['DeepSeek 原始返回内容：', rawResponse],
  ])
})

test('returns a safe configuration error when the API key is missing', async (t) => {
  const running = await startApp()
  t.after(running.close)

  const response = await running.postJson({ requirement: '需求' })
  const body = await response.json()

  assert.equal(response.status, 500)
  assert.deepEqual(body, { error: '服务端尚未配置 DeepSeek API Key。' })
  assert.doesNotMatch(JSON.stringify(body), /Authorization|Bearer/)
})

test('maps an upstream failure to a safe gateway error', async (t) => {
  const running = await startApp({
    apiKey: 'server-secret',
    generate: async () => {
      throw new DeepSeekError('upstream')
    },
  })
  t.after(running.close)

  const response = await running.postJson({ requirement: '需求' })
  const body = await response.json()

  assert.equal(response.status, 502)
  assert.deepEqual(body, { error: 'AI 服务暂时不可用，请稍后重试。' })
  assert.doesNotMatch(JSON.stringify(body), /server-secret/)
})

test('maps missing assistant content to a safe internal error', async (t) => {
  const running = await startApp({
    apiKey: 'server-secret',
    generate: async () => {
      throw new DeepSeekError('invalid-response')
    },
  })
  t.after(running.close)

  const response = await running.postJson({ requirement: '需求' })
  const body = await response.json()

  assert.equal(response.status, 500)
  assert.deepEqual(body, { error: 'AI 服务返回了无效结果，请稍后重试。' })
  assert.doesNotMatch(JSON.stringify(body), /server-secret/)
})
