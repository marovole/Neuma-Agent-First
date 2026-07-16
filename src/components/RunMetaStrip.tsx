import { Clock3, Cpu, Fingerprint } from 'lucide-react'
import type { RunMeta } from '../../shared/types'

interface RunMetaStripProps {
  meta: RunMeta
}

export function RunMetaStrip({ meta }: RunMetaStripProps) {
  const totalTokens = meta.usage.totalTokens

  return (
    <div className="run-meta">
      <span title={meta.responseModel}>
        <Cpu size={12} />
        {meta.responseModel}
      </span>
      <span>
        <Clock3 size={12} />
        {(meta.latencyMs / 1000).toFixed(1)}s
      </span>
      {totalTokens ? <span>{totalTokens.toLocaleString()} tokens</span> : null}
      <span>
        {meta.temperature === undefined
          ? '供应商默认温度'
          : `T ${meta.temperature.toFixed(1)}`}
      </span>
      <span title={`Prompt hash: ${meta.promptHash || 'none'}`}>
        <Fingerprint size={12} />
        {meta.promptVersion}
      </span>
    </div>
  )
}
