import { TILT, crossings, graticule, turn, type LineKind } from "./globeMath";

/*
  Draws one frame of the globe on a 2D canvas. Champagne on the side facing the viewer and fading toward the rim, the
  far side as a faint pale blue behind it (it is wire, so you see through), a soft glow just outside the edge. Lines are
  stroked in a handful of depth bands, not one stroke each, so a frame is a few draw calls and not two thousand.
*/

const GOLD = "63, 214, 139"; // the site's accent (styles.css --accent), as the wires and the pins
const FAR = "150, 175, 230";
const FRONT_BANDS = 5;
const FAR_ALPHA = 0.1;

interface Band {
  path: Path2D;
  alpha: number;
}

function bands(): Band[] {
  const list: Band[] = [{ path: new Path2D(), alpha: FAR_ALPHA }];
  for (let index = 0; index < FRONT_BANDS; index += 1) list.push({ path: new Path2D(), alpha: 0.16 + (0.5 * (index + 0.5)) / FRONT_BANDS });
  return list;
}

/** Paints the globe, centred, with a radius of 40% of the canvas width, so the glow round it (to 1.2 radii) ends inside the canvas, not at its edge. `spin` is the turn in radians, `scale` the device pixel ratio. */
export function paintGlobe(context: CanvasRenderingContext2D, width: number, height: number, spin: number, scale: number) {
  const radius = Math.min(width, height) * 0.4;
  const cx = width / 2;
  const cy = height / 2;
  context.clearRect(0, 0, width, height);

  const glow = context.createRadialGradient(cx, cy, radius * 0.96, cx, cy, radius * 1.2);
  glow.addColorStop(0, "rgba(130, 160, 235, 0.2)");
  glow.addColorStop(1, "rgba(130, 160, 235, 0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(cx, cy, radius * 1.2, 0, Math.PI * 2);
  context.fill();

  const regular = bands();
  const equator = bands();
  const byKind: Record<LineKind, Band[]> = { equator, parallel: regular, meridian: regular };

  for (const line of graticule()) {
    const target = byKind[line.kind];
    let previous = turn(line.points[0], spin, TILT);
    for (let index = 1; index < line.points.length; index += 1) {
      const current = turn(line.points[index], spin, TILT);
      const depth = (previous.z + current.z) / 2;
      const band = depth <= 0 ? target[0] : target[1 + Math.min(FRONT_BANDS - 1, Math.floor(depth * FRONT_BANDS))];
      band.path.moveTo(cx + previous.x * radius, cy - previous.y * radius);
      band.path.lineTo(cx + current.x * radius, cy - current.y * radius);
      previous = current;
    }
  }

  context.lineCap = "round";
  context.lineWidth = Math.max(1, scale * 0.9);
  for (const band of regular) {
    context.strokeStyle = `rgba(${band.alpha === FAR_ALPHA ? FAR : GOLD}, ${band.alpha})`;
    context.stroke(band.path);
  }
  context.lineWidth = Math.max(1, scale * 1.4);
  for (const band of equator) {
    context.strokeStyle = `rgba(${band.alpha === FAR_ALPHA ? FAR : GOLD}, ${Math.min(1, band.alpha * 1.5)})`;
    context.stroke(band.path);
  }

  context.lineWidth = Math.max(1, scale);
  context.strokeStyle = `rgba(${GOLD}, 0.5)`;
  context.beginPath();
  context.arc(cx, cy, radius, 0, Math.PI * 2);
  context.stroke();

  for (const point of crossings()) {
    const turned = turn(point, spin, TILT);
    if (turned.z <= 0.04) continue;
    context.fillStyle = `rgba(${GOLD}, ${0.25 + 0.65 * turned.z})`;
    context.beginPath();
    context.arc(cx + turned.x * radius, cy - turned.y * radius, scale * 1.5, 0, Math.PI * 2);
    context.fill();
  }
}
