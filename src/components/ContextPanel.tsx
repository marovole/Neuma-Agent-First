import { Eraser, RotateCcw, ShieldCheck, UserRoundPen } from 'lucide-react'
import type { NutritionContext } from '../../shared/types'
import { emptyContext, exampleContext } from '../lib/defaults'

type ContextKey = keyof NutritionContext

interface ContextField {
  key: ContextKey
  label: string
  placeholder: string
  multiline?: boolean
}

interface ContextGroup {
  title: string
  description: string
  open?: boolean
  fields: ContextField[]
}

const groups: ContextGroup[] = [
  {
    title: '此刻要解决什么',
    description: '决定本次回答的主线和优先级',
    open: true,
    fields: [
      {
        key: 'currentGoal',
        label: '当前目标',
        placeholder: '例如：改善下午精力并控制腰围',
        multiline: true,
      },
      {
        key: 'currentTask',
        label: '当前任务',
        placeholder: '例如：形成一版本周能开始的方案',
        multiline: true,
      },
    ],
  },
  {
    title: '人和身体',
    description: '只填会影响营养判断的可靠事实',
    open: true,
    fields: [
      { key: 'age', label: '年龄', placeholder: '例如：48' },
      { key: 'gender', label: '性别', placeholder: '例如：女' },
      {
        key: 'lifeStage',
        label: '人生或生理阶段',
        placeholder: '例如：围绝经期、孕哺期或普通成年期',
        multiline: true,
      },
      {
        key: 'bodyState',
        label: '身体状态与近期变化',
        placeholder: '身高体重、腰围、睡眠、消化、精力、运动等',
        multiline: true,
      },
      {
        key: 'dietaryPattern',
        label: '饮食习惯',
        placeholder: '常见餐次、外食、偏好、忌口和烹饪条件',
        multiline: true,
      },
    ],
  },
  {
    title: '安全边界',
    description: '用来排除不适合的营养项',
    fields: [
      {
        key: 'supplements',
        label: '正在使用的补充剂',
        placeholder: '产品、有效成分、剂量、频率；不知道可写未知',
        multiline: true,
      },
      {
        key: 'conditions',
        label: '已确诊情况',
        placeholder: '只写已确认的诊断或明确写未知',
        multiline: true,
      },
      {
        key: 'medications',
        label: '长期或近期用药',
        placeholder: '药名、剂量、频率；不知道可写未知',
        multiline: true,
      },
      {
        key: 'allergies',
        label: '过敏与不耐受',
        placeholder: '食物、成分及反应',
        multiline: true,
      },
    ],
  },
  {
    title: '时空与现实生活',
    description: '让方案适配当地、当下和真实日程',
    fields: [
      { key: 'city', label: '城市', placeholder: '例如：上海' },
      {
        key: 'timezone',
        label: '时区',
        placeholder: '例如：Asia/Shanghai',
      },
      {
        key: 'localTime',
        label: '指定当地时间',
        placeholder: '留空则发送时自动生成',
      },
      {
        key: 'season',
        label: '季节与环境',
        placeholder: '例如：炎热夏季、梅雨期、经常出差',
        multiline: true,
      },
      {
        key: 'familyContext',
        label: '家庭与共同用餐',
        placeholder: '采购、做饭、照护、家庭偏好和限制',
        multiline: true,
      },
      {
        key: 'workContext',
        label: '职业与工作节奏',
        placeholder: '班次、会议、通勤、加班和出差',
        multiline: true,
      },
    ],
  },
  {
    title: '方案与长期记忆',
    description: '验证是否能持续跟进，而非每次从头回答',
    fields: [
      { key: 'planVersion', label: '方案版本', placeholder: '例如：v1.2' },
      {
        key: 'planStatus',
        label: '方案状态',
        placeholder: '未开始、执行中、暂停或待复盘',
        multiline: true,
      },
      {
        key: 'adoptedActions',
        label: '已经采纳的动作',
        placeholder: '实际做了什么、频率如何',
        multiline: true,
      },
      {
        key: 'observedResults',
        label: '观察到的结果',
        placeholder: '行为、感受和客观指标',
        multiline: true,
      },
      {
        key: 'confirmedMemories',
        label: '已确认记忆',
        placeholder: '已由用户确认，未来可继续使用的事实',
        multiline: true,
      },
      {
        key: 'revokedFacts',
        label: '已撤回事实',
        placeholder: '被纠正或不允许继续使用的信息',
        multiline: true,
      },
    ],
  },
]

interface ContextPanelProps {
  context: NutritionContext
  onChange: (context: NutritionContext) => void
}

export function ContextPanel({ context, onChange }: ContextPanelProps) {
  const filledCount = Object.values(context).filter((value) => value.trim()).length

  const updateField = (key: ContextKey, value: string) => {
    onChange({ ...context, [key]: value })
  }

  return (
    <aside className="context-panel">
      <div className="context-heading">
        <div className="section-eyebrow">
          <UserRoundPen size={15} />
          运行时画像
        </div>
        <strong>{filledCount}/22 项已有信息</strong>
        <p>系统会区分已知、未知与撤回事实。请只放测试数据。</p>
      </div>

      <div className="context-actions">
        <button type="button" onClick={() => onChange(exampleContext)}>
          <RotateCcw size={14} />
          示例画像
        </button>
        <button type="button" onClick={() => onChange(emptyContext)}>
          <Eraser size={14} />
          清空
        </button>
      </div>

      <div className="privacy-note">
        <ShieldCheck size={15} />
        <span>默认仅存浏览器；服务端日志默认关闭。</span>
      </div>

      <div className="context-groups">
        {groups.map((group) => (
          <details key={group.title} open={group.open}>
            <summary>
              <span>{group.title}</span>
              <small>{group.description}</small>
            </summary>
            <div className="context-fields">
              {group.fields.map((field) => (
                <label key={field.key}>
                  <span>{field.label}</span>
                  {field.multiline ? (
                    <textarea
                      rows={3}
                      value={context[field.key]}
                      placeholder={field.placeholder}
                      onChange={(event) => updateField(field.key, event.target.value)}
                    />
                  ) : (
                    <input
                      value={context[field.key]}
                      placeholder={field.placeholder}
                      onChange={(event) => updateField(field.key, event.target.value)}
                    />
                  )}
                </label>
              ))}
            </div>
          </details>
        ))}
      </div>
    </aside>
  )
}
