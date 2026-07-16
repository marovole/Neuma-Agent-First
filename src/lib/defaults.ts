import type { NutritionContext } from '../../shared/types'

export const emptyContext: NutritionContext = {
  currentGoal: '',
  currentTask: '',
  age: '',
  gender: '',
  lifeStage: '',
  bodyState: '',
  dietaryPattern: '',
  supplements: '',
  conditions: '',
  medications: '',
  allergies: '',
  city: '',
  timezone: '',
  localTime: '',
  season: '',
  familyContext: '',
  workContext: '',
  planVersion: '',
  planStatus: '',
  adoptedActions: '',
  observedResults: '',
  confirmedMemories: '',
  revokedFacts: '',
}

export const exampleContext: NutritionContext = {
  currentGoal: '改善下午精力，同时让腰腹管理更轻松',
  currentTask: '形成一版能从本周开始的营养与生活方式方案',
  age: '48',
  gender: '女',
  lifeStage: '近半年月经不规律，尚未停经',
  bodyState:
    '身高 162 cm，体重 63 kg；近一年腰围有所增加；下午容易疲倦，最近睡眠不稳定',
  dietaryPattern:
    '早餐常是咖啡加面包；午餐多为公司附近外卖；晚餐和家人一起吃中式家常菜；很少吃鱼，喜欢豆制品',
  supplements: '偶尔服用复合维生素，没有固定品牌和剂量',
  conditions: '未提供已确诊慢性病；最近一次体检未录入',
  medications: '未提供长期用药',
  allergies: '无已知食物过敏',
  city: '上海',
  timezone: 'Asia/Shanghai',
  localTime: '',
  season: '7 月，炎热夏季',
  familyContext: '主要负责家庭采购，晚餐通常和伴侣及孩子一起吃，不希望单独做减脂餐',
  workContext: '办公室管理工作，白天连续开会较多，每周约两次加班',
  planVersion: '尚未开始',
  planStatus: '需要第一版方案',
  adoptedActions: '目前没有稳定执行的新动作',
  observedResults: '暂无可归因于方案的结果',
  confirmedMemories: '喜欢豆腐、鸡蛋和家常口味；不愿每天称重食物',
  revokedFacts: '无',
}

export const quickPrompts = [
  '结合我的真实作息，先给我一版本周就能开始的方案。',
  '我下午三四点总是很疲倦，最应该先调整什么？',
  '帮我判断现在吃的补充剂有没有必要，并告诉我还缺什么信息。',
]

export function contextForRequest(
  context: NutritionContext,
): NutritionContext {
  if (context.localTime.trim()) return context

  const timezone = context.timezone.trim() || 'Asia/Shanghai'
  let localTime: string
  try {
    localTime = new Intl.DateTimeFormat('zh-CN', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: timezone,
    }).format(new Date())
  } catch {
    localTime = new Date().toISOString()
  }

  return { ...context, localTime: `${localTime} (${timezone})` }
}
