import test from 'node:test'
import assert from 'node:assert/strict'
import { pageBoxes } from '../src/readers/pdf/useSearch.ts'
import { bounds, turn } from '../src/readers/pdf/region.ts'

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
