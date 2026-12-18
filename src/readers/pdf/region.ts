// Coordinates are fractions of the displayed page before user rotation.
export function turn(x: number, y: number, angle: number) {
  switch (angle % 360) {
    case 90: return [1 - y, x]
    case 180: return [1 - x, 1 - y]
    case 270: return [y, 1 - x]
    default: return [x, y]
  }
}

export function bounds([x, y, r, b]: number[], angle: number) {
  const [a, c] = turn(x, y, angle)
  const [d, e] = turn(r, b, angle)
  return [Math.min(a, d), Math.min(c, e), Math.abs(a - d), Math.abs(c - e)]
}

// 原点与偏移均以页为单位，整数为页索引，小数为页内比例。
export function linkedPosition(origin: number, distance: number, total: number) {
  const position = Math.max(0, Math.min(total, origin + distance))
  const index = Math.min(total - 1, Math.floor(position))
  return { page: index + 1, offset: position - index }
}

// 分栏收起后可能只剩内边距，必须等内容区恢复后再按页内坐标定位。
export function pageArea(clientWidth: number, clientHeight: number, padding: number) {
  const width = clientWidth - 2 * padding
  const height = clientHeight - 2 * padding
  return width > 0 && height > 0 ? { width, height } : undefined
}
