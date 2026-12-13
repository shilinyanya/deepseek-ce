import { IconMenuOutline20, IconNewChatOutline20 } from '../base/icons.js'
import { useTranslate } from '../../i18n/index.js'
import { startNewChat } from '../../services/chat/newChatAction.js'
import { IconButton } from '../base/IconButton.js'
import { AutoReadToggle } from '../speech/AutoReadToggle.js'
import { openMobileSider } from '../sider/mobileSiderState.js'
import { PromptPresetChip } from './PromptPresetChip.js'
import { useDoubleTap } from '../base/useDoubleTap.js'
import { useScrollCommands } from '../messages/scrollContext.js'
import styles from './MobileHeader.module.css'

/** 移动端顶栏：菜单、标题、提示词预设、自动朗读开关、开启新对话 */
export const MobileHeader = ({ title }: { title?: string }) => {
  const t = useTranslate()
  const onDoubleTap = useDoubleTap(() => useScrollCommands.getState().toTop())
  return (
    <div className={styles.header} onPointerUp={onDoubleTap}>
      <IconButton
        size="xl"
        flat
        icon={<IconMenuOutline20 />}
        aria-label={t('expandSiderbarButton')}
        onClick={openMobileSider}
      />
      <div className={styles.title}>{title ?? ''}</div>
      <PromptPresetChip />
      <AutoReadToggle />
      <IconButton
        size="xl"
        flat
        tone="primary"
        icon={<IconNewChatOutline20 />}
        aria-label={t('newChat')}
        onClick={startNewChat}
      />
    </div>
  )
}
