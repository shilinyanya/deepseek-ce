import type { ChatModel, MessageUsage } from '../api/types.js'

/**
 * 官方价目表（元 / 百万 tokens），此处存**高峰时段**单价。
 * 空闲时段（北京时间 00:30–08:30）按 5 折计算，与官方网页版「按空闲时段价格估算」一致。
 * 只内置官方已知的两个模型；新模型缺价时只显示 token 数，不显示金额，避免报错。
 */
type Price = { input: number; cacheRead: number; output: number }

const PEAK_PRICE: Record<string, Price> = {
  'deepseek-flash': { input: 2, cacheRead: 0.5, output: 8 },
  'deepseek-v4-pro': { input: 4, cacheRead: 1, output: 16 },
}

const OFF_PEAK_RATIO = 0.5

/** 北京时间 00:30–08:30 → UTC 16:30–次日 00:30 */
export const isOffPeak = (now: Date = new Date()): boolean => {
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes()
  return minutes >= 16 * 60 + 30 || minutes < 30
}

export type PriceContext = {
  /** 单价（元 / 百万 tokens），已按当前时段折算 */
  input: number
  cacheRead: number
  output: number
  offPeak: boolean
}

/** 当前模型在当前时段的单价；未内置的模型返回 null */
export const priceFor = (model: ChatModel | null, now: Date = new Date()): PriceContext | null => {
  if (!model) {
    return null
  }
  const peak = PEAK_PRICE[model]
  if (!peak) {
    return null
  }
  const offPeak = isOffPeak(now)
  const ratio = offPeak ? OFF_PEAK_RATIO : 1
  return {
    input: peak.input * ratio,
    cacheRead: peak.cacheRead * ratio,
    output: peak.output * ratio,
    offPeak,
  }
}

export type UsageCost = {
  /** 缓存未命中的输入 */
  missTokens: number
  missAmount: number
  /** 缓存命中的输入 */
  hitTokens: number
  hitAmount: number
  outputTokens: number
  outputAmount: number
  total: number
}

/** 按单价把 usage 折算成金额（元）；单价为空时返回 null */
export const costOf = (usage: MessageUsage, price: PriceContext | null): UsageCost | null => {
  if (!price) {
    return null
  }
  const missTokens = usage.input_tokens + usage.cache_creation_input_tokens
  const hitTokens = usage.cache_read_input_tokens
  const outputTokens = usage.output_tokens
  const missAmount = (missTokens * price.input) / 1_000_000
  const hitAmount = (hitTokens * price.cacheRead) / 1_000_000
  const outputAmount = (outputTokens * price.output) / 1_000_000
  return {
    missTokens,
    missAmount,
    hitTokens,
    hitAmount,
    outputTokens,
    outputAmount,
    total: missAmount + hitAmount + outputAmount,
  }
}

/** 金额显示：按数量级选小数位，避免全是 0.000000 */
export const formatAmount = (amount: number): string => {
  if (amount === 0) {
    return '0'
  }
  if (amount >= 0.01) {
    return amount.toFixed(4)
  }
  if (amount >= 0.0001) {
    return amount.toFixed(6)
  }
  return amount.toFixed(8)
}
