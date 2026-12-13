import { getVisibleMessages, normalizeSession, revealMessage } from '../src/services/chat/branches.js'
import type { Session } from '../src/services/chat/types.js'

const msg = (id: string, role: 'user' | 'assistant', parentId: string | null, text: string): any => ({
  id,
  role,
  createdAt: 0,
  parentId,
  content: role === 'user' ? text : undefined,
  blocks: role === 'assistant' ? [{ type: 'text', text }] : [],
  status: 'done',
  prefix: true,
  model: 'deepseek-flash',
  files: [],
})

const session = normalizeSession({
  id: 's',
  title: 't',
  createdAt: 0,
  updatedAt: 0,
  rootMessageId: 'u1',
  messages: [
    msg('u1', 'user', null, '问题一'),
    { ...msg('a1', 'assistant', 'u1', '旧回答：终止条件'), selectedChildId: 'u2' },
    msg('a2', 'assistant', 'u1', '新回答：重生成的内容'),
    msg('u2', 'user', 'a1', '问题二'),
  ].map((m: any) => m),
} as Session)

// 当前可见路径：u1 → a1（a1.selectedChildId = u2）
const before = getVisibleMessages(session).map((m) => m.id)
console.log('切换前可见路径:', before.join(' → '))

const revealed = revealMessage(session, 'a2')
const after = getVisibleMessages(revealed).map((m) => m.id)
console.log('reveal(a2) 之后:', after.join(' → '))
console.log('a2 是否进入可见路径:', after.includes('a2'))

const back = revealMessage(revealed, 'a1')
const after2 = getVisibleMessages(back).map((m) => m.id)
console.log('reveal(a1) 之后:', after2.join(' → '))
console.log('能切回来:', after2.includes('a1'))

const deep = revealMessage(session, 'u2')
console.log('reveal(深层 u2):', getVisibleMessages(deep).map((m) => m.id).join(' → '))

const missing = revealMessage(session, 'not-exist')
console.log('不存在的消息保持原样:', getVisibleMessages(missing).map((m) => m.id).join(' → '))
