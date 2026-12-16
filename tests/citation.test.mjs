import test from 'node:test'
import assert from 'node:assert/strict'
import { findHits, hostTarget } from '../src/readers/pdf/useSearch.ts'

test('跨行引用保留真实页码和字符偏移', () => {
  assert.deepEqual(findHits('前言 2.1\n规 范', '2.1规范', 12), [{page:12,start:3,end:10}])
})
test('重复和缺失引文不能认定唯一命中', () => {
  assert.equal(findHits('条款 条款','条款',4).length,2)
  assert.equal(findHits('','条款',4).length,0)
})

test('恢复页码和条款定位分别校验版本、范围与文本', () => {
  const jump = { type: 'fa-viewer:jump', version: 'v', page: 2 }
  assert.deepEqual(hostTarget(jump, 'v', 3), { page: 2, text: '' })
  assert.equal(hostTarget(jump, 'old', 3), undefined)
  assert.equal(hostTarget(jump, 'v', 1), undefined)
  assert.equal(hostTarget({ ...jump, page: 1.5 }, 'v', 3), undefined)
  const locate = { ...jump, type: 'fa-viewer:locate' }
  assert.equal(hostTarget(locate, 'v', 3), undefined)
  assert.deepEqual(hostTarget({ ...locate, text: '条款' }, 'v', 3), { page: 2, text: '条款' })
})
