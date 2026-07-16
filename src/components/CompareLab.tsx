import { Download, EyeOff, FlaskConical, LoaderCircle, Play, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import type {
  CompareResult,
  ModelSummary,
  NutritionContext,
  PromptMode,
} from '../../shared/types'
import { postChat } from '../lib/api'
import { contextForRequest, quickPrompts } from '../lib/defaults'
import { downloadJson } from '../lib/export'
import { RunMetaStrip } from './RunMetaStrip'

interface TestArm {
  modelId: string
  promptMode: PromptMode
}

type ResultMap = Record<'A' | 'B', CompareResult>

interface CompareLabProps {
  models: ModelSummary[]
  context: NutritionContext
  temperature: number
}

function newResult(label: 'A' | 'B', arm: TestArm): CompareResult {
  return {
    id: crypto.randomUUID(),
    label,
    modelId: arm.modelId,
    promptMode: arm.promptMode,
    status: 'idle',
    content: '',
    error: '',
  }
}

export function CompareLab({ models, context, temperature }: CompareLabProps) {
  const defaultModel = models[0]?.id ?? ''
  const secondModel = models[1]?.id ?? defaultModel
  const [question, setQuestion] = useState(quickPrompts[0])
  const [blind, setBlind] = useState(true)
  const [preference, setPreference] = useState<'A' | 'B' | 'tie' | ''>('')
  const [arms, setArms] = useState<Record<'A' | 'B', TestArm>>({
    A: { modelId: defaultModel, promptMode: 'full' },
    B: { modelId: secondModel, promptMode: 'full' },
  })
  const [results, setResults] = useState<ResultMap>({
    A: newResult('A', { modelId: defaultModel, promptMode: 'full' }),
    B: newResult('B', { modelId: secondModel, promptMode: 'full' }),
  })

  const isRunning = Object.values(results).some((result) => result.status === 'loading')
  const canRun = Boolean(question.trim() && arms.A.modelId && arms.B.modelId)
  const modelById = useMemo(
    () => new Map(models.map((model) => [model.id, model])),
    [models],
  )

  const updateArm = (label: 'A' | 'B', patch: Partial<TestArm>) => {
    setArms((previous) => ({
      ...previous,
      [label]: { ...previous[label], ...patch },
    }))
  }

  const runArm = async (label: 'A' | 'B', arm: TestArm) => {
    setResults((previous) => ({
      ...previous,
      [label]: {
        ...newResult(label, arm),
        status: 'loading',
      },
    }))

    try {
      const response = await postChat({
        conversationId: `compare-${crypto.randomUUID()}`,
        modelId: arm.modelId,
        promptMode: arm.promptMode,
        temperature,
        messages: [{ role: 'user', content: question.trim() }],
        context: contextForRequest(context),
      })
      setResults((previous) => ({
        ...previous,
        [label]: {
          ...previous[label],
          status: 'completed',
          content: response.content,
          meta: response.meta,
        },
      }))
    } catch (error) {
      setResults((previous) => ({
        ...previous,
        [label]: {
          ...previous[label],
          status: 'failed',
          error: error instanceof Error ? error.message : '未知错误',
        },
      }))
    }
  }

  const runComparison = async () => {
    if (!canRun || isRunning) return
    setPreference('')
    await Promise.all([runArm('A', arms.A), runArm('B', arms.B)])
  }

  const rate = (label: 'A' | 'B', rating: number) => {
    setResults((previous) => ({
      ...previous,
      [label]: { ...previous[label], rating },
    }))
  }

  const exportRun = () => {
    downloadJson(`neuma-comparison-${Date.now()}.json`, {
      exportedAt: new Date().toISOString(),
      question,
      context,
      temperature,
      blind,
      preference,
      arms,
      results,
    })
  }

  return (
    <main className="compare-workspace">
      <section className="compare-intro">
        <div>
          <p className="section-eyebrow">
            <FlaskConical size={15} />
            控制变量实验
          </p>
          <h1>同一画像、同一问题，比较真正的回答差异</h1>
          <p>
            每个实验臂收到完全相同的运行时画像。你可以比较不同模型，也可以让同一模型分别使用完整提示词与裸模型。
          </p>
        </div>
        <button type="button" className="secondary-button" onClick={exportRun}>
          <Download size={15} />
          导出本轮
        </button>
      </section>

      <section className="experiment-setup">
        <label className="question-field">
          <span>测试问题</span>
          <textarea
            rows={4}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
        </label>

        <div className="arm-config-grid">
          {(['A', 'B'] as const).map((label) => (
            <fieldset key={label}>
              <legend>实验臂 {label}</legend>
              <label>
                <span>模型</span>
                <select
                  value={arms[label].modelId}
                  onChange={(event) =>
                    updateArm(label, { modelId: event.target.value })
                  }
                >
                  {models.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.label} {model.configured ? '' : '· 未配置'}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>系统提示词</span>
                <select
                  value={arms[label].promptMode}
                  onChange={(event) =>
                    updateArm(label, {
                      promptMode: event.target.value as PromptMode,
                    })
                  }
                >
                  <option value="full">完整单营养师提示词</option>
                  <option value="bare">不发送系统提示词</option>
                </select>
              </label>
            </fieldset>
          ))}
        </div>

        <div className="experiment-controls">
          <label className="toggle-control">
            <input
              type="checkbox"
              checked={blind}
              onChange={(event) => setBlind(event.target.checked)}
            />
            <span className="toggle-track" />
            <EyeOff size={15} />
            结果区隐藏模型身份
          </label>
          <button
            type="button"
            className="primary-button"
            disabled={!canRun || isRunning}
            onClick={() => void runComparison()}
          >
            {isRunning ? (
              <LoaderCircle size={17} className="spin" />
            ) : (
              <Play size={16} />
            )}
            {isRunning ? '两路生成中' : '同时运行 A / B'}
          </button>
        </div>
      </section>

      <section className="result-grid">
        {(['A', 'B'] as const).map((label) => {
          const result = results[label]
          const model = modelById.get(result.modelId)
          return (
            <article className="result-card" key={label}>
              <header>
                <div>
                  <span className="arm-badge">{label}</span>
                  <div>
                    <strong>回答 {label}</strong>
                    <small>
                      {blind ? '模型身份已隐藏' : model?.label || result.modelId}
                      {' · '}
                      {result.promptMode === 'full' ? '完整提示词' : '裸模型'}
                    </small>
                  </div>
                </div>
                {result.status === 'completed' ? (
                  <div className="rating" aria-label={`回答 ${label} 评分`}>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        type="button"
                        key={value}
                        className={(result.rating ?? 0) >= value ? 'active' : ''}
                        onClick={() => rate(label, value)}
                        title={`${value} 分`}
                      >
                        <Star size={15} />
                      </button>
                    ))}
                  </div>
                ) : null}
              </header>

              <div className="result-content">
                {result.status === 'idle' ? (
                  <p className="result-placeholder">运行后在这里查看回答。</p>
                ) : null}
                {result.status === 'loading' ? (
                  <p className="result-placeholder">
                    <LoaderCircle size={16} className="spin" />
                    正在生成回答…
                  </p>
                ) : null}
                {result.status === 'failed' ? (
                  <div className="inline-error">{result.error}</div>
                ) : null}
                {result.status === 'completed' ? (
                  <>
                    <div className="markdown-body">
                      <ReactMarkdown>{result.content}</ReactMarkdown>
                    </div>
                    {result.meta ? <RunMetaStrip meta={result.meta} /> : null}
                  </>
                ) : null}
              </div>
            </article>
          )
        })}
      </section>

      {results.A.status === 'completed' && results.B.status === 'completed' ? (
        <section className="preference-panel">
          <div>
            <strong>哪一个更像你要的“精准回答”？</strong>
            <span>先凭内容判断，再关闭盲测查看模型身份。</span>
          </div>
          <div className="preference-buttons">
            {(['A', 'B', 'tie'] as const).map((value) => (
              <button
                type="button"
                key={value}
                className={preference === value ? 'active' : ''}
                onClick={() => setPreference(value)}
              >
                {value === 'tie' ? '难分高下' : `回答 ${value}`}
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  )
}
