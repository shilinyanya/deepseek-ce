import { createContext, useContext } from 'react'
import { create } from 'zustand'

/** 渲染更新后请求滚到底部；用户上滑离开底部时由列表忽略 */
export const ScrollToBottomContext = createContext<() => void>(() => {})

export const useScrollToBottom = () => useContext(ScrollToBottomContext)

/**
 * 滚动命令：顶栏在 MessageList 外面，用 Context 传会拿不到真实实现，
 * 所以由 MessageList 挂载时把命令注册进来，顶栏直接调用。
 */
export const useScrollCommands = create<{ toTop: () => void }>(() => ({ toTop: () => {} }))
