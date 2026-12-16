import assert from 'node:assert/strict'
import test from 'node:test'
import { activeBookmark, readOutline } from '../src/readers/pdf/outline.ts'

test('空目录与同页条目', async () => {
  const empty = await readOutline({ getOutline: async () => null }, new AbortController().signal)
  assert.equal(empty.bookmarks.length, 0)
  assert.equal(activeBookmark([{page:1},{page:2},{page:2},{page:4}], 3), 2)
})

test('命名目标和页索引可跳转，外链、损坏引用和越界目标不可跳转', async () => {
  const doc = {
    numPages: 8,
    getOutline: async () => [
      { title: '标题', dest: 'intro' }, { title: '链接', url: 'https://example.org/', dest: [1] },
      { title: '损坏', dest: [{ num: -1 }] }, { title: '越界', dest: [8] }, { title: '正文', dest: [5] },
    ],
    getDestination: async id => id === 'intro' ? [{ num: 7 }] : null,
    getPageIndex: async ref => { if (ref.num === 7) return 2; throw Error('invalid') },
  }
  const { bookmarks } = await readOutline(doc, new AbortController().signal)
  assert.deepEqual(bookmarks.map(item => item.page), [3, undefined, undefined, undefined, 6])
  assert.equal(activeBookmark(bookmarks, 1), -1)
  assert.equal(activeBookmark(bookmarks, 5), 0)
  await assert.rejects(readOutline(doc, AbortSignal.abort()), { name: 'AbortError' })
})
