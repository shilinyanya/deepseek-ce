import { useCallback, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

/**
 * 双击 / 双点：两次触发间隔小于 gap 毫秒算一次双击。
 * 移动端不能只靠 dblclick（WebView 里常被双击缩放吞掉），所以自己数时间。
 * 点在按钮、链接、输入框上时不算，避免和控件本身的操作打架。
 */
export const useDoubleTap = (handler: () => void, gap = 320) => {
  const last = useRef(0)
  return useCallback(
    (event: ReactPointerEvent) => {
      if ((event.target as HTMLElement).closest('button, a, input, textarea')) {
        return
      }
      const now = Date.now()
      if (now - last.current < gap) {
        last.current = 0
        handler()
        return
      }
      last.current = now
    },
    [handler, gap]
  )
}
