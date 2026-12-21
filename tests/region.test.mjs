import test from 'node:test'
import assert from 'node:assert/strict'
import { enclosingRect, textRanges } from '../src/readers/pdf/annotations.ts'
import { pageBoxes } from '../src/readers/pdf/useSearch.ts'
import { bounds, turn, linkedPosition, pageArea } from '../src/readers/pdf/region.ts'

test('页面旋转和缩放后坐标可逆，矩形仍包含点击位置', () => {
  for (const angle of [0, 90, 180, 270]) {
    const [x,y] = turn(.25,.5,angle)
    const [l,t,w,h] = bounds([.125,.375,.5,.625],angle)
    for (const scale of [.5,1,2]) {
      assert.ok(l*scale<x*scale && x*scale<(l+w)*scale && t*scale<y*scale && y*scale<(t+h)*scale)
      assert.deepEqual(turn(x,y,360-angle),[.25,.5])
    }
  }
})

test('跨页坐标按页绘制，单页坐标仅作用于目标页', () => {
  const first = [[.2,.3,.5,.4]]
  const next = [[.1,.2,.8,.3], [.1,.6,.8,.8]]
  const location = { page: 30, text: '', boxes: first, boxesByPage: {30:first,31:next} }
  assert.equal(pageBoxes(location,30),first)
  assert.equal(pageBoxes(location,31),next)
  assert.equal(pageBoxes(location,32),undefined)
  assert.equal(pageBoxes({page:30,boxes:first},31),undefined)
  assert.equal(pageBoxes({page:30,boxes:first},30),first)
  assert.equal(pageBoxes(undefined,30),undefined)
})

test('不同起点跨页联动，保留页内偏移并限制在文档范围', () => {
  assert.deepEqual(linkedPosition(13.75, .5, 35), { page: 15, offset: .25 })
  assert.deepEqual(linkedPosition(11.25, -.5, 33), { page: 11, offset: .75 })
  assert.deepEqual(linkedPosition(1, -3, 33), { page: 1, offset: 0 })
  assert.deepEqual(linkedPosition(30, 4, 33), { page: 33, offset: 1 })
})

test('双原文收起时暂停定位，重新展开后使用实际页面尺寸', () => {
  assert.equal(pageArea(560, 32, 16), undefined)
  assert.equal(pageArea(0, 0, 16), undefined)
  assert.equal(pageArea(16, 606, 8), undefined)
  assert.deepEqual(pageArea(560, 606, 16), { width: 528, height: 574 })
})

test('原文字词只定位唯一文本，重复或缺失时由区域标记接管', () => {
  const mark = { text: '地面水', ranges: [[1,2]], color: 'red' }
  assert.deepEqual(textRanges('导则地面水环境', mark), [[3,4]])
  assert.deepEqual(textRanges('地面水地面水', mark), [])
  assert.deepEqual(textRanges('地表水', mark), [])
})

test('无解析坐标时多行文字共用一个范围框', () => {
  assert.deepEqual(enclosingRect([[20, 5, 40, 8], [10, 16, 30, 7]]), [10, 5, 50, 18])
})
