import { writeFileSync } from 'node:fs'
import { toMdAst } from '../src/services/markdown/parse.js'

const samples: [string, string][] = [
  ['标准粗体', '这是**粗体**文字'],
  ['内侧空格', '这是** 空格粗体 **文字'],
  ['全角星号', '这是＊＊全角粗体＊＊文字'],
  ['跨行粗体', '这是**第一行\n第二行**文字'],
  ['含行内代码', '这是**带`代码`的粗体**文字'],
  ['粗体后接标点', '**注意：**这里要小心'],
  ['奇数个星号', '**甲**乙**'],
  ['三颗星', '***粗斜体***'],
  ['多个粗体', '**甲**和**乙**'],
  ['粗体在列表里', '- 项目 **加粗** 内容'],
  ['粗体在引用里', '> 引用 **加粗** 内容'],
  ['粗体在标题里', '## 标题 **加粗**'],
  ['粗体加链接', '**看[这里](https://x.com)**'],
  ['行尾粗体', '文字\n**单独一行加粗**\n文字'],
  ['粗体与代码块并存', '**加粗**\n\n```\ncode **not bold**\n```'],
  ['全角空格内侧', '这是**　全角空格　**文字'],
  ['表格单元格', '| **甲** | **乙** |\n| --- | --- |\n| 1 | 2 |'],
  ['粗体内含公式', '**公式 $x$ 加粗**'],
  ['公式相邻', '公式 $x+y$ 然后**粗体**'],
  ['引用标记紧邻', '**粗体**[citation:1]'],
  ['嵌套粗体', '**外层**中间**再加**'],
  ['粗体内多行列表', '**第一点\n- 第二点\n- 第三点**'],
  ['括号包裹', '（**内容**）'],
  ['连续粗体', '**甲****乙**'],
  ['零宽字符', '**\u200b粗体\u200b**'],
  ['粗体后接全角逗号', '**甲**、**乙**、**丙**'],
  ['粗体内含冒号空格', '**注意：** 后面的内容'],
  ['粗体前有空行', '\n\n**整段加粗**\n\n'],
  ['列表项以粗体开头', '- **小标题**：内容'],
  ['粗体与链接混排', '**甲** [链接](https://x.com) **乙**'],
]

const walk = (node: any, out: { strong: number; text: string[] }) => {
  if (node.type === 'strong') out.strong += 1
  if (node.type === 'text') out.text.push(node.value)
  if (node.type === 'code' || node.type === 'inlineCode') return
  for (const child of node.children ?? []) walk(child, out)
}

const rows = []
for (const [label, input] of samples) {
  const ast = toMdAst(input, { sources: undefined, disableLink: false })
  const out = { strong: 0, text: [] as string[] }
  walk(ast, out)
  const leftovers = out.text.filter((t) => /(?:\*\*|＊＊)/.test(t))
  rows.push({ label, strong: out.strong, leftover: leftovers.length > 0, leftovers: leftovers.slice(0, 2) })
}
writeFileSync('tmp/parse-report.json', JSON.stringify(rows, null, 1), 'utf8')
console.log(rows.map((r) => `${r.leftover ? '❌' : '✅'} ${r.label}  strong=${r.strong}${r.leftover ? '  残留: ' + JSON.stringify(r.leftovers) : ''}`).join('\n'))
