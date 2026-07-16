import { FlaskConical, MessageCircleMore, Sprout } from 'lucide-react'

export type WorkspaceView = 'chat' | 'compare'

interface HeaderProps {
  view: WorkspaceView
  onViewChange: (view: WorkspaceView) => void
  apiReady: boolean
}

export function Header({ view, onViewChange, apiReady }: HeaderProps) {
  return (
    <header className="app-header">
      <div className="brand-block">
        <span className="brand-mark" aria-hidden="true">
          <Sprout size={19} strokeWidth={1.8} />
        </span>
        <div>
          <div className="brand-title">灵知 · First</div>
          <div className="brand-subtitle">单营养师能力实验室</div>
        </div>
      </div>

      <nav className="view-switcher" aria-label="工作区切换">
        <button
          type="button"
          className={view === 'chat' ? 'active' : ''}
          onClick={() => onViewChange('chat')}
        >
          <MessageCircleMore size={16} />
          用户对话
        </button>
        <button
          type="button"
          className={view === 'compare' ? 'active' : ''}
          onClick={() => onViewChange('compare')}
        >
          <FlaskConical size={16} />
          对比实验
        </button>
      </nav>

      <div className={`api-status ${apiReady ? 'ready' : ''}`}>
        <span aria-hidden="true" />
        {apiReady ? '本地服务已连接' : '正在连接服务'}
      </div>
    </header>
  )
}
