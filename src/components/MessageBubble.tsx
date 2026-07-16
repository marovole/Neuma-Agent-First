import { Bot, UserRound } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import type { ChatMessage } from '../../shared/types'
import { RunMetaStrip } from './RunMetaStrip'

interface MessageBubbleProps {
  message: ChatMessage
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isAssistant = message.role === 'assistant'

  return (
    <article className={`message-row ${message.role}`}>
      <div className="message-avatar" aria-hidden="true">
        {isAssistant ? <Bot size={17} /> : <UserRound size={17} />}
      </div>
      <div className="message-content">
        <div className="message-author">{isAssistant ? '灵知AI' : '测试用户'}</div>
        <div className="markdown-body">
          <ReactMarkdown>{message.content}</ReactMarkdown>
        </div>
        {message.meta ? <RunMetaStrip meta={message.meta} /> : null}
      </div>
    </article>
  )
}
