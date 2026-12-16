import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import test from 'node:test'

function checkEntry(specifier) {
  const url = new URL(import.meta.resolve(specifier))
  assert.ok(statSync(url).isFile(), specifier)
}

test('宿主可以解析阅读器和工具入口', () => {
  checkEntry('@fa/file-viewer')
  for (const name of ['reader', 'ui', 'outline', 'zip', 'viewer', 'image', 'text', 'media', 'sheet', 'structured', 'workbook', 'sheetSelection']) {
    checkEntry('@fa/file-viewer/' + name)
  }
})

test('保留宿主已有的 CSS 引用路径', () => {
  for (const name of ['appearance', 'reader', 'style', 'pdf', 'sheet', 'media', 'text', 'zip']) {
    checkEntry('@fa/file-viewer/styles/' + name + '.css')
  }
})
