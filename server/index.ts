import 'dotenv/config'
import { createApp } from './app.ts'

const port = Number(process.env.PORT ?? 3001)

createApp({ apiKey: process.env.DEEPSEEK_API_KEY }).listen(port, () => {
  console.log(`API server listening on http://localhost:${port}`)
})
