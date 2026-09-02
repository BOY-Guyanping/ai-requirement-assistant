import express, { type Express } from 'express'
import {
  DeepSeekError,
  generateTechnicalSolution,
} from './deepseek.ts'

type Generate = (requirement: string) => Promise<string>

type AppOptions = {
  apiKey?: string
  generate?: Generate
}

export function createApp(options: AppOptions = {}): Express {
  const app = express()
  app.use(express.json())

  app.post('/api/generate', async (request, response) => {
    const requirement: unknown = request.body?.requirement
    if (typeof requirement !== 'string' || !requirement.trim()) {
      response.status(400).json({ error: '请提供有效的需求内容。' })
      return
    }

    if (!options.apiKey) {
      response.status(500).json({
        error: '服务端尚未配置 DeepSeek API Key。',
      })
      return
    }

    const generate =
      options.generate ??
      ((value: string) =>
        generateTechnicalSolution(value, { apiKey: options.apiKey as string }))

    try {
      const result = await generate(requirement.trim())
      let parsedResult: unknown

      try {
        parsedResult = JSON.parse(result)
      } catch {
        console.error('DeepSeek 原始返回内容：', result)
        response.status(500).json({
          error: 'AI 服务返回的内容不是有效 JSON，无法生成结构化结果。',
        })
        return
      }

      response.json(parsedResult)
    } catch (error) {
      if (error instanceof DeepSeekError && error.kind === 'upstream') {
        response.status(502).json({
          error: 'AI 服务暂时不可用，请稍后重试。',
        })
        return
      }

      if (error instanceof DeepSeekError && error.kind === 'invalid-response') {
        response.status(500).json({
          error: 'AI 服务返回了无效结果，请稍后重试。',
        })
        return
      }

      response.status(500).json({ error: '生成技术方案时发生内部错误。' })
    }
  })

  return app
}
