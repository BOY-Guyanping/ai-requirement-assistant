import { useState } from 'react'
import './App.css'
import { requestTechnicalSolution } from './generate'
import { getRequirementError } from './result'

function App() {
  const [requirement, setRequirement] = useState('')
  const [result, setResult] = useState('尚未生成技术方案。')
  const [isLoading, setIsLoading] = useState(false)

  const handleGenerate = async () => {
    const requirementError = getRequirementError(requirement)
    if (requirementError) {
      setResult(requirementError)
      return
    }

    setIsLoading(true)
    try {
      setResult(await requestTechnicalSolution(requirement))
    } catch (error) {
      setResult(
        error instanceof Error ? error.message : '生成失败，请稍后重试。',
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="app-shell">
      <section className="assistant-card" aria-labelledby="page-title">
        <header className="card-header">
          <p className="eyebrow">AI Requirement Assistant</p>
          <h1 id="page-title">需求技术方案助手</h1>
          <p className="description">
            输入你的产品或业务需求，后续将在这里生成对应的技术方案。
          </p>
        </header>

        <div className="field-group">
          <label htmlFor="requirement">需求内容</label>
          <textarea
            id="requirement"
            value={requirement}
            onChange={(event) => setRequirement(event.target.value)}
            placeholder="例如：为内部团队设计一个支持单点登录的知识库系统……"
            rows={8}
          />
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={isLoading}
        >
          {isLoading ? '正在生成…' : '生成技术方案'}
        </button>

        <section
          className="result-panel"
          aria-labelledby="result-title"
          aria-live="polite"
          aria-busy={isLoading}
        >
          <h2 id="result-title">生成结果</h2>
          <p>{result}</p>
        </section>
      </section>
    </main>
  )
}

export default App
