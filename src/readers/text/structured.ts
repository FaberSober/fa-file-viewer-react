import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import python from 'highlight.js/lib/languages/python'
import go from 'highlight.js/lib/languages/go'
import java from 'highlight.js/lib/languages/java'
import sql from 'highlight.js/lib/languages/sql'
import json from 'highlight.js/lib/languages/json'

const md = new MarkdownIt({ html: false, linkify: false, maxNesting: 20 })
md.disable(['link','image','autolink'])
for (const [name, lang] of Object.entries({ js: javascript, ts: typescript, py: python, go, java, sql, json })) {
  hljs.registerLanguage(name, lang)
}

// Keep numeric literals and duplicate keys intact while indenting valid JSON.
function indent(text: string) {
  JSON.parse(text)
  let depth = 0
  const newline = () => '\n' + '  '.repeat(depth)
  return text.replace(/"(?:\\.|[^"\\])*"|\s+|[{}[\],:]/g, token => {
    if (token.startsWith('"')) return token
    if (token === '{' || token === '[') {
      if (++depth > 64) throw Error('depth')
      return token + newline()
    }
    if (token === '}' || token === ']') { depth--; return newline() + token }
    return token === ',' ? ',' + newline() : token === ':' ? ': ' : ''
  })
}

export function renderText(ext: string, text: string) {
  if (text.length > 100000) return null
  if (ext === 'md') return md.render(text)
  if (!hljs.getLanguage(ext)) return null
  if (ext === 'json') text = indent(text)
  return hljs.highlight(text, { language: ext }).value
}
