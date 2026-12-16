import { parseBook } from './workbook'

self.onmessage = ({ data: { data, name } }) => {
  try { self.postMessage({ sheets: parseBook(data, name) }) }
  catch (e) { self.postMessage({ error: e instanceof Error && e.message === 'limit' ? '表格超过预览上限' : '无法解析表格' }) }
}
