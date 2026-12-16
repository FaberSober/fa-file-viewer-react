import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { loadEntry } from '../src/readers/zip/zipEntry.ts'

test('取消已发出的 ZIP 请求后忽略迟到的结果', async () => {
  const published = []
  let resolve, firstSignal
  const cancel = loadEntry(0, (_, signal) => {
    firstSignal = signal
    return new Promise(done => { resolve = done })
  }, value => published.push(value))
  await setImmediate()
  cancel()
  assert.equal(firstSignal.aborted, true)
  loadEntry(2, async index => ({ content: index }), value => published.push(value))
  await setImmediate()
  resolve({ content: 0 })
  await setImmediate()
  assert.deepEqual(published, [{ content: 2 }])
})

test('卸载前取消取件、业务错误、网络失败和重试成功', async () => {
  let calls = 0
  const published = []
  const run = () => loadEntry(1, async () => {
    if (++calls === 1) return { error: '文件损坏' }
    if (calls === 2) throw Error('offline')
    return { content: 'ready' }
  }, value => published.push(value))
  run()()
  for (let i = 0; i < 3; i++) {
    run()
    await setImmediate()
  }
  assert.equal(calls, 3)
  assert.deepEqual(published, [{ error: '文件损坏' }, { error: '无法读取文件，请检查网络。' }, { content: 'ready' }])
})
