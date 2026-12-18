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
