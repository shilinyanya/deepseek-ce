import { readFileSync } from 'node:fs'
import { extractDocumentText } from '../src/services/chat/splitDocument.js'

const path = '../tmp/big-1.5m.docx'
const buf = readFileSync(path)
const file = new File([buf], 'big-1.5m.docx', {
  type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
})
console.log('文件大小 MB', (buf.length / 1048576).toFixed(2))
const t0 = Date.now()
const text = await extractDocumentText(file)
const cost = Date.now() - t0
if (text === null) {
  console.log('❌ 抽取返回 null（解析失败）')
} else {
  console.log(`✅ 抽取成功：${text.length} 字符，耗时 ${cost}ms`)
  console.log('开头:', text.slice(0, 60).replace(/\s+/g, ' '))
  console.log('结尾:', text.slice(-60).replace(/\s+/g, ' '))
}
