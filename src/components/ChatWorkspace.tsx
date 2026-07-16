import {
  ArrowUp,
  Download,
  LoaderCircle,
  MessageSquareText,
  Plus,
  SlidersHorizontal,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChatMessage, ModelSummary, PromptMode } from '../../shared/types'
import { quickPrompts } from '../lib/defaults'
import { MessageBubble } from './MessageBubble'

interface ChatWorkspaceProps {
  models: ModelSummary[]
  selectedModelId: string
  onModelChange: (modelId: string) => void
  promptMode: PromptMode
  onPromptModeChange: (mode: PromptMode) => void
  temperature: number
  onTemperatureChange: (temperature: number) => void
  messages: ChatMessage[]
  isSending: boolean
  error: string
  onSend: (content: string) => Promise<void>
  onNewChat: () => void
  onExport: () => void
}

export function ChatWorkspace({
  models,
  selectedModelId,
  onModelChange,
  promptMode,
  onPromptModeChange,
  temperature,
  onTemperatureChange,
  messages,
  isSending,
  error,
  onSend,
  onNewChat,
  onExport,
}: ChatWorkspaceProps) {
  const [draft, setDraft] = useState('')
  const messageScrollRef = useRef<HTMLElement>(null)
  const selectedModel = models.find((model) => model.id === selectedModelId)

  useEffect(() => {
    const container = messageScrollRef.current
    if (!container) return
    if (messages.length === 0) {
      container.scrollTop = 0
      return
    }
    container.scrollTo({
      top: container.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages, isSending])

  const submit = async () => {
    const content = draft.trim()
    if (!content || isSending) return
    setDraft('')
    await onSend(content)
  }

  return (
    <main className="chat-workspace">
      <div className="workspace-toolbar">
        <div className="model-control">
          <span>对话模型</span>
          <select
            value={selectedModelId}
            onChange={(event) => onModelChange(event.target.value)}
            aria-label="选择对话模型"
          >
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.label} {model.configured ? '' : '· 未配置'}
              </option>
            ))}
          </select>
          {selectedModel ? (
            <small className={selectedModel.configured ? 'configured' : ''}>
              {selectedModel.provider} ·{' '}
              {selectedModel.credentialMode === 'none'
                ? '无需 Key，请确认目标服务已启动'
                : selectedModel.configured
                  ? 'API Key 已配置'
                  : '需要 API Key'}
            </small>
          ) : null}
        </div>

        <div className="toolbar-actions">
          <label className="compact-select">
            <SlidersHorizontal size={14} />
            <select
              value={promptMode}
              onChange={(event) => onPromptModeChange(event.target.value as PromptMode)}
              aria-label="选择提示词模式"
            >
              <option value="full">完整提示词</option>
              <option value="bare">无系统提示词</option>
            </select>
          </label>
          <button type="button" title="导出当前会话" onClick={onExport}>
            <Download size={15} />
          </button>
          <button type="button" title="新建会话" onClick={onNewChat}>
            <Plus size={16} />
          </button>
        </div>
      </div>

      <section ref={messageScrollRef} className="message-scroll" aria-live="polite">
        {messages.length === 0 ? (
          <div className="chat-empty">
            <span className="empty-mark" aria-hidden="true">
              <MessageSquareText size={24} />
            </span>
            <p className="section-eyebrow">像一位真正了解你的老朋友</p>
            <h1>先说说，你现在最想解决什么？</h1>
            <p className="empty-copy">
              左侧画像决定回答是否真正个性化。信息不全时，完整提示词仍应给出安全的第一版，而不是把问题都问回来。
            </p>
            <div className="quick-prompts">
              {quickPrompts.map((prompt) => (
                <button key={prompt} type="button" onClick={() => setDraft(prompt)}>
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))
        )}

        {isSending ? (
          <div className="thinking-row">
            <LoaderCircle size={16} className="spin" />
            正在结合画像形成回答…
          </div>
        ) : null}
      </section>

      <div className="composer-wrap">
        {error ? <div className="inline-error">{error}</div> : null}
        <div className="composer">
          <textarea
            rows={2}
            value={draft}
            placeholder="输入你真正想问的问题…"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                void submit()
              }
            }}
          />
          <button
            type="button"
            className="send-button"
            disabled={!draft.trim() || isSending}
            onClick={() => void submit()}
            aria-label="发送消息"
          >
            {isSending ? (
              <LoaderCircle size={18} className="spin" />
            ) : (
              <ArrowUp size={18} />
            )}
          </button>
        </div>
        <div className="composer-footnote">
          <span>Enter 发送 · Shift + Enter 换行</span>
          <label>
            {selectedModel?.supportsTemperature === false
              ? '使用供应商默认温度'
              : `温度 ${temperature.toFixed(1)}`}
            <input
              type="range"
              min="0"
              max="1.2"
              step="0.1"
              value={temperature}
              disabled={selectedModel?.supportsTemperature === false}
              onChange={(event) => onTemperatureChange(Number(event.target.value))}
            />
          </label>
        </div>
      </div>
    </main>
  )
}
