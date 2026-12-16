import assert from 'node:assert/strict'
import test from 'node:test'
import { utils, write } from '@e965/xlsx'
import { parseBook } from '../src/readers/sheet/workbook.ts'
import { copyText, selectionArea, summarize } from '../src/readers/sheet/sheetSelection.ts'
import { renderText } from '../src/readers/text/structured.ts'

function workbook(sheets, hidden = []) {
  const book = utils.book_new()
  sheets.forEach((sheet, i) => utils.book_append_sheet(book, sheet, 'Sheet' + i))
  hidden.forEach(i => utils.book_set_sheet_visibility(book, i, 1))
  return write(book, { type: 'array', bookType: 'xlsx' })
}

test('交互预览跳过隐藏工作表，保留未计算公式，复制时转义公式前缀', () => {
  const visible = utils.aoa_to_sheet([[1, 2, { t: 'n', f: 'A1+B1' }]])
  const sheets = parseBook(workbook([visible, utils.aoa_to_sheet([['hidden']])], [1]))
  assert.deepEqual(sheets.map(s => s.name), ['Sheet0'])
  assert.deepEqual(sheets[0].rows, [['1', '2', '=A1+B1']])
  const range = selectionArea(sheets[0], { r: 0, c: 2 }, { r: 0, c: 0 })
  assert.equal(copyText(sheets[0].rows, range), "1\t2\t'=A1+B1")
  assert.deepEqual(summarize(sheets[0].rows, range), { count: 3, sum: 3, average: 1.5 })
})

test('限制单表行列、跨表总格数和工作表数量', () => {
  const sparse = end => ({ A1: { t: 'n', v: 1 }, '!ref': 'A1:' + end })
  for (const items of [[sparse('A20001')], [sparse('DY1')], [sparse('J10001'), sparse('J10000')], Array.from({length: 65}, () => sparse('A1'))]) {
    const data = workbook(items)
    assert.throws(() => parseBook(data), /limit/)
  }
})

test('分隔表格保留编号和换行，拒绝超宽表格及损坏的引号', () => {
  const parse = value => parseBook(new TextEncoder().encode(value).buffer, 'a.csv')[0]
  assert.deepEqual(parse('001,"x\ny"').rows, [['001', 'x\ny']])
  assert.throws(() => parse(','.repeat(128)), /limit/)
  assert.throws(() => parse('"x'), /quote/)
})

test('Markdown 与代码按文本处理外部内容，长文回到原文', () => {
  const input = '<script>alert(1)</script>'
  assert.doesNotMatch(renderText('md', input + ' ![img](https://example.org/image.png)'), /<script|<img/)
  assert.doesNotMatch(renderText('js', JSON.stringify(input)), /<script/)
  assert.equal(renderText('md', 'a'.repeat(100001)), null)
  assert.equal(renderText('txt', 'plain'), null)
})
