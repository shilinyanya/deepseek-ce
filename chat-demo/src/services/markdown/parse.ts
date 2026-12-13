import type { Node as MdAstNode, Nodes, Parent, RootContent, Root, Text } from 'mdast'
import { findAndReplace } from 'mdast-util-find-and-replace'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { mathFromMarkdown } from 'mdast-util-math'
import { gfm } from 'micromark-extension-gfm'
import { math } from 'micromark-extension-llm-math'
import type { Source } from '../chat/view.js'

/** 正文里的 [citation:N]，已换成对应来源 */
export interface CitationNode extends MdAstNode {
  type: 'citation'
  source: Source
}

declare module 'mdast' {
  interface RootContentMap {
    citation: CitationNode
  }

  interface PhrasingContentMap {
    citation: CitationNode
  }
}

const text = (value: string): Text => ({ type: 'text', value })

/**
 * 解析前先把「模型常见但解析器不认」的粗体写法归一化：
 * - 全角星号 `＊＊粗体＊＊` → `**粗体**`
 * - 定界符内侧带空格 `** 粗体 **` / `**　粗体　**` → `**粗体**`
 *
 * 代码块和行内代码整段跳过，避免把代码里的星号改掉。
 * 这一层在**源码**上做，所以跨行、跨行内节点的写法也能救回来，
 * 比只在文本节点上补要稳。
 */
const normalizeBoldSource = (input: string): string =>
  input
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)/g)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part
            .replace(/＊＊/g, '**')
            .replace(/\*\*[ \t\u3000]+/g, '**')
            .replace(/[ \t\u3000]+\*\*/g, '**')
    )
    .join('')

/**
 * 解析正文，并把渲染器不单独处理的节点提前换掉，渲染时无需再读原文：
 * - 传入 sources 时，[citation:N] 换成角标节点，找不到来源的直接去掉
 * - disableLink 时链接只保留文字
 * - 删除线保留原样的 ~ 定界符，脚注、引用式链接与定义显示原文
 */
export function toMdAst(
  input: string,
  { sources, disableLink }: { sources: Source[] | undefined; disableLink: boolean }
): Root {
  const ast = fromMarkdown(normalizeBoldSource(input), {
    extensions: [
      // codeIndented 语法导致有前导空格的列表无法正常渲染
      { ...gfm(), disable: { null: ['codeIndented'] } },
      math({ singleDollarTextMath: true }),
    ],
    mdastExtensions: [gfmFromMarkdown(), mathFromMarkdown()],
  })
  if (sources) {
    const sourcesByIndex = new Map(sources.map((source) => [source.index, source]))
    findAndReplace(
      ast,
      [
        /\[citation:(\d+)\]/g,
        (_: string, index: string): CitationNode | '' => {
          const source = sourcesByIndex.get(Number(index))
          return source ? { type: 'citation', source } : ''
        },
      ],
      { ignore: ['linkReference'] }
    )
  }
  const raw = (node: Nodes) => input.slice(node.position?.start.offset, node.position?.end.offset)
  /**
   * 解析器只认标准 `**粗体**`。模型和输入法常见两种变体会原样漏成星号：
   *   1. 全角星号 `＊＊粗体＊＊`
   *   2. 定界符内侧带空格 `** 粗体 **`
   * 这里在**文本节点**上补齐（代码块是 code/inlineCode 节点，不会走到这里，所以不会误伤代码）。
   */
  const bolded = (value: string): Nodes[] | null => {
    if (!value.includes('*') && !value.includes('＊')) {
      return null
    }
    const pattern = /(?:\*\*|＊＊)[ \t]*([^\n]+?)[ \t]*(?:\*\*|＊＊)/g
    const parts: Nodes[] = []
    let last = 0
    let match: RegExpExecArray | null
    while ((match = pattern.exec(value)) !== null) {
      if (match.index > last) {
        parts.push(text(value.slice(last, match.index)))
      }
      parts.push({ type: 'strong', children: [text(match[1])] })
      last = match.index + match[0].length
    }
    if (parts.length === 0) {
      return null
    }
    if (last < value.length) {
      parts.push(text(value.slice(last)))
    }
    return parts
  }
  // 先处理子节点，再按需把当前节点换成若干节点
  const simplify = (node: Nodes): Nodes[] => {
    if ('children' in node) {
      ;(node as Parent).children = node.children.flatMap(simplify) as RootContent[]
    }
    switch (node.type) {
      case 'text':
        return bolded(node.value) ?? [node]
      case 'link':
        return disableLink ? node.children : [node]
      case 'delete': {
        // 解析器保证首尾定界符等长
        const delimiter = raw(node).match(/^~+/)?.[0] ?? ''
        return [text(delimiter), ...node.children, text(delimiter)]
      }
      case 'footnoteReference':
      case 'imageReference':
      case 'linkReference':
        return [text(raw(node))]
      case 'footnoteDefinition':
      case 'definition':
        return [{ type: 'paragraph', children: [text(raw(node))] }]
      default:
        return [node]
    }
  }
  simplify(ast)
  // 兜底：解析完还残留在文本里的 `**` / `＊＊`，说明这对定界符根本配不上
  //（例如跨了列表项、或者中间有别的块）。与其把一串星号直接怼给用户看，
  // 不如把分隔符去掉——宁可少一处加粗，也别显示原始标记。
  stripStrayDelimiters(ast)
  return ast
}

/** 去掉文本节点里没被解析成粗体的星号定界符 */
const stripStrayDelimiters = (node: Nodes): void => {
  if (node.type === 'text') {
    if (/(?:\*\*|＊＊)/.test(node.value)) {
      node.value = node.value.replace(/(?:\*\*|＊＊)/g, '')
    }
    return
  }
  if ('children' in node) {
    for (const child of (node as Parent).children) {
      stripStrayDelimiters(child as Nodes)
    }
  }
}
