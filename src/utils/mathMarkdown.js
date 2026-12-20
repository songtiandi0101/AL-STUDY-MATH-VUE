// 题目/知识点等文本的 Markdown + LaTeX（KaTeX）渲染工具
// 说明：
// 1. 先把 LaTeX 公式渲染成安全 HTML 占位符，再交给 marked 解析 Markdown，避免 \_ * \\ 等被 Markdown 语法破坏
// 2. Markdown 解析前先转义 HTML 实体，防止 <script>、onerror 等原始 HTML 注入
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { marked } from 'marked'

export const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

// 把 \( \) 和 \[ \] 统一成 $ $ / $$ $$
export const cleanDelimiters = (text) => {
  if (!text) return ''
  return String(text)
    .replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$')
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, tex) => `\n\n$$${tex}$$\n\n`)
}

const renderTex = (tex, displayMode) => {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      output: 'htmlAndMathml'
    })
  } catch (e) {
    return escapeHtml(displayMode ? `$$${tex}$$` : `$${tex}$`)
  }
}

const PLACEHOLDER_PREFIX = '\u0000KATEX_'
const PLACEHOLDER_REG = /\u0000KATEX_(\d+)\u0000/g

// 支持 $$...$$（块级，可跨行）与 $...$（行内，单行内，允许 \$ 转义）
const extractMath = (text) => {
  const formulas = []
  const src = cleanDelimiters(text)
  const out = src.replace(
    /\$\$([\s\S]+?)\$\$|\$((?:[^$\n\\]|\\.)+?)\$/g,
    (m, block, inline) => {
      const display = block !== undefined
      const tex = (display ? block : inline).trim()
      if (!tex) return m
      const id = formulas.length
      formulas.push(renderTex(tex, display))
      return `${PLACEHOLDER_PREFIX}${id}\u0000`
    }
  )
  return { text: out, formulas }
}

const restoreMath = (html, formulas) =>
  html.replace(PLACEHOLDER_REG, (_, id) => formulas[Number(id)] ?? '')

export const markdownToSafeHtml = (text) => marked.parse(escapeHtml(text), { gfm: true, breaks: true })

/**
 * Markdown + LaTeX 渲染
 */
export const renderMarkdownWithMath = (text) => {
  if (!text) return ''
  const { text: md, formulas } = extractMath(text)
  return restoreMath(markdownToSafeHtml(md), formulas)
}

/**
 * 解析专用：按“一个句号一行”展示
 * 按换行把文本拆成多行（自动忽略空行），每行单独按 Markdown + LaTeX 渲染后包成段落
 */
export const renderAnalysisLines = (text) => {
  const src = String(text ?? '').trim()
  if (!src) return ''
  const lines = src.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  return lines
    .map((line) => {
      const { text: md, formulas } = extractMath(line)
      const html = restoreMath(markdownToSafeHtml(md), formulas)
      // 去掉 marked 可能包裹的最外层 <p> 标签，再统一包一层
      return `<p>${html.replace(/^<p>|<\/p>$/g, '')}</p>`
    })
    .join('')
}

/**
 * 公式与推导演化（LaTeX）渲染：
 * - 有 $...$ / $$...$$ / \(...\) / \[...\] 定界符：按 Markdown + LaTeX 渲染
 * - 没有任何定界符：把每行（或空行分隔的块）当作纯公式整体渲染
 */
export const renderFormula = (text) => {
  const src = (text || '').trim()
  if (!src) return ''
  const hasDelimiter = /\$\$[\s\S]+?\$\$|\$[^\s$][^$\n]*?\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/.test(src)
  if (hasDelimiter) {
    return renderMarkdownWithMath(src)
  }
  const blocks = src.split(/\n\s*\n/)
  return blocks
    .map((block) => {
      const tex = block.trim()
      if (!tex) return ''
      const lines = tex.split(/\n/).map((l) => l.trim()).filter(Boolean)
      if (lines.length > 1 && !/\\begin\{/.test(tex)) {
        return renderTex(`\\begin{aligned}${lines.join('\\\\')}\\end{aligned}`, true)
      }
      return renderTex(tex, true)
    })
    .join('\n')
}
