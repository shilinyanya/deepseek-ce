import {
  costOf,
  formatAmount,
  isOffPeak,
  priceFor,
  usePriceOverride,
} from '../src/services/chat/pricing.js'

const usage = {
  input_tokens: 34,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 0,
  output_tokens: 15,
}

const peak = new Date('2026-12-07T02:00:00Z') // 周一 北京 10:00
const offPeak = new Date('2026-12-06T14:00:00Z') // 周日 北京 22:00

const show = (label: string, when: Date) => {
  const price = priceFor('deepseek-flash', when)
  const cost = costOf(usage, price)
  console.log(
    `${label}  时段=${price?.offPeak ? '空闲' : '高峰'}  单价 ${price?.input}/${price?.cacheRead}/${price?.output}  金额 ${formatAmount(cost?.total ?? 0)} 元`
  )
}

console.log('--- 内置官方价 ---')
show('高峰', peak)
show('空闲', offPeak)

console.log('--- 自定义：flash 改成 3 / 0.1 / 12 ---')
usePriceOverride.getState().setText(`# 注释行会被忽略
deepseek-flash = 3 / 0.1 / 12
这行格式不对
deepseek-v4-pro: 10, 0.5, 30`)
show('高峰', peak)
show('空闲', offPeak)
const pro = priceFor('deepseek-v4-pro', peak)
console.log(`pro 高峰（用逗号分隔也能解析）单价 ${pro?.input}/${pro?.cacheRead}/${pro?.output}`)

console.log('--- 未知模型回到 null ---')
console.log('unknown →', priceFor('gpt-x' as never, peak))

console.log('--- 清空后恢复内置 ---')
usePriceOverride.getState().setText('')
show('高峰', peak)
console.log('isOffPeak 周日:', isOffPeak(offPeak))
