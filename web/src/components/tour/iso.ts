/**
 * Isometric drawing helpers for the architecture tour. World coordinates: x runs to the lower right, y to the lower
 * left, z up. One world unit is one SVG unit along the floor diagonals, and heights are drawn at full scale.
 */
export type Point = readonly [number, number];
export type World = readonly [number, number, number];

/** Where world point 0,0,0 lands in the SVG. */
export const ORIGIN: Point = [330, 110];

export function project([x, y, z]: World): Point {
  return [ORIGIN[0] + x - y, ORIGIN[1] + (x + y) / 2 - z];
}

const round = (value: number) => Math.round(value * 10) / 10;

export function points(...corners: World[]): string {
  return corners.map((corner) => project(corner).map(round).join(",")).join(" ");
}

export function path(...corners: World[]): string {
  return corners.map((corner, index) => (index === 0 ? "M" : "L") + project(corner).map(round).join(",")).join(" ");
}

/** The three faces of a box seen from the front: its top, its right side (x = x + w) and its left side (y = y + d). */
export function box(x: number, y: number, z: number, w: number, d: number, h: number) {
  const top = z + h;
  return {
    top: points([x, y, top], [x + w, y, top], [x + w, y + d, top], [x, y + d, top]),
    right: points([x + w, y, z], [x + w, y + d, z], [x + w, y + d, top], [x + w, y, top]),
    left: points([x, y + d, z], [x + w, y + d, z], [x + w, y + d, top], [x, y + d, top]),
  };
}

/** A point on the left face of a box, as fractions along its width (u) and up its height (v). */
export function onLeftFace(x: number, y: number, z: number, w: number, d: number, h: number, u: number, v: number): Point {
  return project([x + w * u, y + d, z + h * v]);
}

/** A circle of radius r on a horizontal plane is an ellipse twice as wide as it is tall in this projection. */
export function floorEllipse(x: number, y: number, z: number, r: number) {
  const [cx, cy] = project([x, y, z]);
  return { cx: round(cx), cy: round(cy), rx: round(r * Math.SQRT2), ry: round(r * Math.SQRT1_2) };
}

/** An upright cylinder standing on x, y, z: its side as a path, and its top as an ellipse. */
export function cylinder(x: number, y: number, z: number, r: number, h: number) {
  const bottom = floorEllipse(x, y, z, r);
  const top = floorEllipse(x, y, z + h, r);
  const side = `M${bottom.cx - bottom.rx},${top.cy} L${bottom.cx - bottom.rx},${bottom.cy} ` +
    `A${bottom.rx},${bottom.ry} 0 0 0 ${bottom.cx + bottom.rx},${bottom.cy} L${bottom.cx + bottom.rx},${top.cy} Z`;
  return { side, top };
}
