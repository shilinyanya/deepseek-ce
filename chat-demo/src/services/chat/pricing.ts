import { create } from 'zustand'
import type { ChatModel, MessageUsage } from '../api/types.js'

/**
 * 官方价目表（元 / 百万 tokens），取自 API 文档「模型 & 价格」。
 * 这里存的是**高峰时段**单价，空闲时段按官方规则统一 5 折。
 *
 * deepseek-flash          高峰 / 空闲
 *   输入（缓存命中）       0.04 / 0.02
 *   输入（缓存未命中）     2    / 1
 *   输出                   8    / 4
 * deepseek-v4-pro
 *   输入（缓存命中）       0.30 / 0.15
 *   输入（缓存未命中）     9.0  / 4.5
 *   输出                   27.0 / 13.5
 */
export type Price = { input: number; cacheRead: number; output: number }

const PEAK_PRICE: Record<string, Price> = {
  'deepseek-flash': { input: 2, cacheRead: 0.04, output: 8 },
  'deepseek-v4-pro': { input: 9, cacheRead: 0.3, output: 27 },
}

const OFF_PEAK_RATIO = 0.5

/**
 * 峰谷规则（官方）：北京时间**周一至周五**的 **9:00–12:00、14:00–18:00** 为高峰；
 * 其余时段——含周末和中国法定节假日全天——都是空闲时段，按 5 折算。
 *
 * 这两个区间换算成 UTC 正好是 01:00–04:00 和 06:00–10:00，不跨日，
 * 所以直接用 UTC 的小时和星期判断即可。
 * 法定节假日没有内置日历，这里按普通工作日处理（那几天的估算会偏高一点）。
 */
export const isOffPeak = (now: Date = new Date()): boolean => {
  const weekday = now.getUTCDay()
  if (weekday === 0 || weekday === 6) {
    return true
  }
  const hour = now.getUTCHours()
  const peak = (hour >= 1 && hour < 4) || (hour >= 6 && hour < 10)
  return !peak
}

export type PriceContext = {
  /** 单价（元 / 百万 tokens），已按当前时段折算 */
  input: number
  cacheRead: number
  output: number
  offPeak: boolean
}

/**
 * 用户自定义价目（设置里填的文本）。官方调价后不用等新版本，自己改一行就能对上。
 *
 * 语法：每行一个模型，`模型 = 输入 / 缓存命中 / 输出`（高峰价，元 / 百万 tokens）。
 * `:` 或 `,` 也能当分隔符，`#` 之后是注释，格式不对的行直接忽略。
 */
const PRICE_OVERRIDE_KEY = 'chat-demo:price-override'

const parsePriceOverride = (text: string): Record<string, Price> => {
  const result: Record<string, Price> = {}
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.split('#')[0].trim()
    if (!trimmed) {
      continue
    }
    const [name, values] = trimmed.split(/[=:]/)
    if (!name || !values) {
      continue
    }
    const parts = values
      .split(/[/,，]/)
      .map((part) => Number(part.trim()))
      .filter((value) => Number.isFinite(value) && value >= 0)
    if (parts.length !== 3) {
      continue
    }
    result[name.trim()] = { input: parts[0], cacheRead: parts[1], output: parts[2] }
  }
  return result
}

const storedOverride = (): string => {
  try {
    return localStorage.getItem(PRICE_OVERRIDE_KEY) ?? ''
  } catch {
    return ''
  }
}

export const usePriceOverride = create<{
  text: string
  prices: Record<string, Price>
  setText: (text: string) => void
}>((set) => {
  const text = storedOverride()
  return {
    text,
    prices: parsePriceOverride(text),
    setText: (next) => {
      try {
        localStorage.setItem(PRICE_OVERRIDE_KEY, next)
      } catch {
        // 隐私模式写不进去就算了，本次会话仍然生效
      }
      set({ text: next, prices: parsePriceOverride(next) })
    },
  }
})

/** 当前模型在当前时段的单价；未内置且没自定义的模型返回 null */
export const priceFor = (model: ChatModel | null, now: Date = new Date()): PriceContext | null => {
  if (!model) {
    return null
  }
  // 自定义优先，其次内置官方价
  const peak = usePriceOverride.getState().prices[model] ?? PEAK_PRICE[model]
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
  /** 缓存未命中的输入（含首次写入缓存的 token，官方按未命中价计费） */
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
