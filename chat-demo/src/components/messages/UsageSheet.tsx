import { useTranslate } from '../../i18n/index.js'
import { costOf, formatAmount, priceFor } from '../../services/chat/pricing.js'
import { getContextWindow } from '../../services/settings.js'
import type { AssistantMessage as AssistantMessageType } from '../../services/chat/types.js'
import { Modal } from '../base/Modal.js'
import styles from './UsageSheet.module.css'

/** 数字写法：满 1000 用 K/M，token 数太长时看不出来 */
const formatTokens = (value: number): string => {
  const tokens = Math.max(Math.round(value), 0)
  const thousands = Math.round(tokens / 1000)
  if (thousands >= 1000) {
    return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  }
  return thousands >= 1 ? `${thousands}K` : String(tokens)
}

/** 一行「单价 / 用量 / 金额」 */
const Line = ({
  label,
  tokens,
  amount,
  priceLabel,
}: {
  label: string
  tokens: number
  amount: number
  priceLabel: string
}) => (
  <div className={styles.line}>
    <div className={styles.lineLabel}>{label}</div>
    <div className={styles.pairs}>
      <div className={styles.pair}>
        <span className={styles.key}>单价</span>
        <span className={styles.value}>{priceLabel}</span>
      </div>
      <div className={styles.pair}>
        <span className={styles.key}>用量</span>
        <span className={styles.value}>{formatTokens(tokens)} tokens</span>
      </div>
      <div className={styles.pair}>
        <span className={styles.key}>金额</span>
        <span className={styles.value}>{formatAmount(amount)} 元</span>
      </div>
    </div>
  </div>
)

/**
 * 单条回答的用量与花费：输入（命中 / 未命中分开算）、输出、以及本轮结束时的上下文占用。
 * 长文档分段阅读这类后台请求的消耗单独列一段，计入总额但不影响上下文占用。
 */
export const UsageSheet = ({
  message,
  onClose,
}: {
  message: AssistantMessageType
  onClose: () => void
}) => {
  const t = useTranslate()
  const usage = message.usage
  const background = message.backgroundUsage
  const price = priceFor(message.model)
  const cost = usage ? costOf(usage, price) : null
  const backgroundCost = background ? costOf(background, price) : null
  const total = (cost?.total ?? 0) + (backgroundCost?.total ?? 0)
  const contextTokens = usage
    ? usage.input_tokens +
      usage.cache_creation_input_tokens +
      usage.cache_read_input_tokens +
      usage.output_tokens
    : 0
  const contextPercent = Math.round((contextTokens / getContextWindow(message.model)) * 100)

  return (
    <Modal
      title={t('usageTitle')}
      closable
      className={styles.sheet}
      mainClassName={styles.sheetMain}
      onClose={onClose}
    >
      {!price || (!cost && !backgroundCost) ? (
        <div className={styles.empty}>{t('usageNoPrice')}</div>
      ) : (
        <>
          <div className={styles.headline}>
            <div className={styles.amount}>{formatAmount(total)} 元</div>
            <div className={styles.note}>{price.offPeak ? t('usageOffPeak') : t('usagePeak')}</div>
          </div>
          {cost ? (
            <div className={styles.card}>
              <Line
                label={t('usageInputMiss')}
                tokens={cost.missTokens}
                amount={cost.missAmount}
                priceLabel={t('usagePricePerMillion', { price: String(price.input) })}
              />
              {cost.hitTokens > 0 ? (
                <Line
                  label={t('usageInputHit')}
                  tokens={cost.hitTokens}
                  amount={cost.hitAmount}
                  priceLabel={t('usagePricePerMillion', { price: String(price.cacheRead) })}
                />
              ) : null}
              <Line
                label={t('usageOutput')}
                tokens={cost.outputTokens}
                amount={cost.outputAmount}
                priceLabel={t('usagePricePerMillion', { price: String(price.output) })}
              />
            </div>
          ) : null}
          {backgroundCost ? (
            <div className={styles.card}>
              <div className={styles.groupTitle}>{t('usageBackgroundTitle')}</div>
              <Line
                label={t('usageInputMiss')}
                tokens={backgroundCost.missTokens}
                amount={backgroundCost.missAmount}
                priceLabel={t('usagePricePerMillion', { price: String(price.input) })}
              />
              {backgroundCost.hitTokens > 0 ? (
                <Line
                  label={t('usageInputHit')}
                  tokens={backgroundCost.hitTokens}
                  amount={backgroundCost.hitAmount}
                  priceLabel={t('usagePricePerMillion', { price: String(price.cacheRead) })}
                />
              ) : null}
              <Line
                label={t('usageOutput')}
                tokens={backgroundCost.outputTokens}
                amount={backgroundCost.outputAmount}
                priceLabel={t('usagePricePerMillion', { price: String(price.output) })}
              />
            </div>
          ) : null}
          <div className={styles.context}>
            {t('usageContextLine', { percent: String(contextPercent) })}
          </div>
        </>
      )}
    </Modal>
  )
}
