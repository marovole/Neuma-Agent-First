import { useEffect, useState } from 'react'
import type { ChatMessage, ModelSummary, PromptMode } from '../shared/types'
import './App.css'
import { ChatWorkspace } from './components/ChatWorkspace'
import { CompareLab } from './components/CompareLab'
import { ContextPanel } from './components/ContextPanel'
import { Header, type WorkspaceView } from './components/Header'
import { useLocalStorage } from './hooks/useLocalStorage'
import { fetchModels, postChat } from './lib/api'
import { contextForRequest, exampleContext } from './lib/defaults'
import { downloadJson } from './lib/export'

function createConversationId(): string {
  return `chat-${crypto.randomUUID()}`
}

function App() {
  const [view, setView] = useState<WorkspaceView>('chat')
  const [models, setModels] = useState<ModelSummary[]>([])
  const [modelError, setModelError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [chatError, setChatError] = useState('')
  const [context, setContext] = useLocalStorage('neuma-first:context', exampleContext)
  const [messages, setMessages] = useLocalStorage<ChatMessage[]>(
    'neuma-first:messages',
    [],
  )
  const [conversationId, setConversationId] = useLocalStorage(
    'neuma-first:conversation-id',
    createConversationId(),
  )
  const [selectedModelId, setSelectedModelId] = useLocalStorage(
    'neuma-first:model-id',
    '',
  )
  const [promptMode, setPromptMode] = useLocalStorage<PromptMode>(
    'neuma-first:prompt-mode',
    'full',
  )
  const [temperature, setTemperature] = useLocalStorage('neuma-first:temperature', 0.4)

  useEffect(() => {
    let active = true
    fetchModels()
      .then((nextModels) => {
        if (!active) return
        setModels(nextModels)
        setModelError('')
        if (!nextModels.some((model) => model.id === selectedModelId)) {
          const preferred = nextModels[0]
          if (preferred) setSelectedModelId(preferred.id)
        }
      })
      .catch((error) => {
        if (!active) return
        setModelError(error instanceof Error ? error.message : '无法读取模型配置')
      })
    return () => {
      active = false
    }
  }, [selectedModelId, setSelectedModelId])

  const sendMessage = async (content: string) => {
    if (!selectedModelId || isSending) return

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    }
    const requestMessages = [...messages, userMessage]
    setMessages(requestMessages)
    setChatError('')
    setIsSending(true)

    try {
      const response = await postChat({
        conversationId,
        modelId: selectedModelId,
        promptMode,
        temperature,
        messages: requestMessages.map(({ role, content: messageContent }) => ({
          role,
          content: messageContent,
        })),
        context: contextForRequest(context),
      })
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: response.content,
          createdAt: response.meta.createdAt,
          meta: response.meta,
        },
      ])
    } catch (error) {
      setChatError(error instanceof Error ? error.message : '请求失败，请重试。')
    } finally {
      setIsSending(false)
    }
  }

  const newChat = () => {
    if (messages.length > 0 && !window.confirm('清空当前对话并开始新会话？')) {
      return
    }
    setMessages([])
    setConversationId(createConversationId())
    setChatError('')
  }

  const exportSession = () => {
    downloadJson(`neuma-session-${Date.now()}.json`, {
      exportedAt: new Date().toISOString(),
      conversationId,
      selectedModelId,
      promptMode,
      temperature,
      context,
      messages,
    })
  }

  return (
    <div className="app-frame">
      <Header
        view={view}
        onViewChange={setView}
        apiReady={models.length > 0 && !modelError}
      />

      {modelError ? (
        <div className="service-error">
          <strong>本地 API 未连接</strong>
          <span>{modelError}</span>
          <code>pnpm dev</code>
        </div>
      ) : null}

      <div className={`workspace-layout ${view}`}>
        <ContextPanel context={context} onChange={setContext} />
        {view === 'chat' ? (
          <ChatWorkspace
            models={models}
            selectedModelId={selectedModelId}
            onModelChange={setSelectedModelId}
            promptMode={promptMode}
            onPromptModeChange={setPromptMode}
            temperature={temperature}
            onTemperatureChange={setTemperature}
            messages={messages}
            isSending={isSending}
            error={chatError}
            onSend={sendMessage}
            onNewChat={newChat}
            onExport={exportSession}
          />
        ) : (
          <CompareLab
            key={models.map((model) => model.id).join(':')}
            models={models}
            context={context}
            temperature={temperature}
          />
        )}
      </div>
    </div>
  )
}

export default App
