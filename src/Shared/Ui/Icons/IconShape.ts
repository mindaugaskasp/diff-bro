type Coordinate = number | string

interface PathShape {
  readonly t: 'path'
  readonly d: string
  readonly isSolid?: boolean
}

interface RectShape {
  readonly t: 'rect'
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly rx: number
}

interface CircleShape {
  readonly t: 'circle'
  readonly cx: Coordinate
  readonly cy: Coordinate
  readonly r: Coordinate
  readonly isSolid?: boolean
}

interface LineShape {
  readonly t: 'line'
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

export type IconShape = PathShape | RectShape | CircleShape | LineShape
