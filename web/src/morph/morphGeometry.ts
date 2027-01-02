import * as THREE from "three";
import { TONE_COLOUR, toneOf, type ClusterLayout } from "@/components/live/clusterLayout";

/** The live view draws each application as a sphere this size, so the solid half of the morph is that view, not a lookalike. */
export const NODE_RADIUS = 0.17;

/** What a wire vertex belongs to; the shader gives each its own weight. */
export const KIND = { node: 0, shell: 1, link: 2 } as const;

const CIRCLE_SEGMENTS = 48;
const MIN_SHELL = 0.5;

export interface Shell {
  project: string;
  centre: [number, number, number];
  radius: number;
}

/** Everything the wire half draws, baked once in the cloud's own frame. */
export interface MorphModel {
  /** Line segments, two vertices each. */
  positions: Float32Array;
  /** One number per vertex: a `KIND`. */
  kinds: Float32Array;
  /** One xyz per application, where its dot stands. */
  centres: Float32Array;
  /** One rgb per application (sRGB, as the live view colours it by health). */
  tones: Float32Array;
  shells: Shell[];
  /** The x range of everything drawn, which is what the front sweeps across. */
  span: { min: number; max: number };
  /** How far everything reaches up and down (y) and towards and away (z), for the scanning sheet. */
  reach: { y: number; z: number };
}

/** "#d6bd91" as three numbers in 0..1, left in sRGB because the shaders write colour straight to the screen. */
export function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

let nodeEdges: Float32Array | null = null;

/** The edges of one application's polyhedron, drawn once and reused: the same mesh the solid half shades. */
function edgesOfNode(): Float32Array {
  if (!nodeEdges) {
    const sphere = new THREE.IcosahedronGeometry(NODE_RADIUS, 1);
    const edges = new THREE.EdgesGeometry(sphere, 1);
    nodeEdges = Float32Array.from(edges.getAttribute("position").array as ArrayLike<number>);
    sphere.dispose();
    edges.dispose();
  }
  return nodeEdges;
}

/** Three crossed rings round a centre: the project, drawn as the space its applications share. */
function shellSegments(centre: [number, number, number], radius: number): number[] {
  const out: number[] = [];
  const ring = (a: 0 | 1 | 2, b: 0 | 1 | 2, i: number) => {
    const angle = (i / CIRCLE_SEGMENTS) * Math.PI * 2;
    const point: [number, number, number] = [...centre];
    point[a] += Math.cos(angle) * radius;
    point[b] += Math.sin(angle) * radius;
    return point;
  };
  for (const [a, b] of [[0, 1], [1, 2], [0, 2]] as const) {
    for (let i = 0; i < CIRCLE_SEGMENTS; i += 1) out.push(...ring(a, b, i), ...ring(a, b, i + 1));
  }
  return out;
}

export function buildModel(layout: ClusterLayout): MorphModel {
  const { points, groups } = layout;
  const edges = edgesOfNode();

  const shells: Shell[] = groups.map((group) => {
    const farthest = Math.max(
      0,
      ...group.members.map((index) => {
        const point = points[index]!;
        return Math.hypot(point.position[0] - group.centre[0], point.position[1] - group.centre[1], point.position[2] - group.centre[2]);
      }),
    );
    return { project: group.project, centre: group.centre, radius: Math.max(MIN_SHELL, farthest * 1.15 + NODE_RADIUS) };
  });

  const shellParts = shells.map((shell) => shellSegments(shell.centre, shell.radius));
  const shellVertices = shellParts.reduce((sum, part) => sum + part.length / 3, 0);
  const vertices = points.length * (edges.length / 3) + shellVertices + points.length * 2;

  const positions = new Float32Array(vertices * 3);
  const kinds = new Float32Array(vertices);
  let at = 0;
  const push = (x: number, y: number, z: number, kind: number) => {
    positions[at * 3] = x;
    positions[at * 3 + 1] = y;
    positions[at * 3 + 2] = z;
    kinds[at] = kind;
    at += 1;
  };

  for (const point of points) {
    for (let i = 0; i < edges.length; i += 3) push(edges[i]! + point.position[0], edges[i + 1]! + point.position[1], edges[i + 2]! + point.position[2], KIND.node);
  }
  for (const part of shellParts) {
    for (let i = 0; i < part.length; i += 3) push(part[i]!, part[i + 1]!, part[i + 2]!, KIND.shell);
  }
  for (const point of points) {
    push(...point.anchor, KIND.link);
    push(...point.position, KIND.link);
  }

  const centres = new Float32Array(points.length * 3);
  const tones = new Float32Array(points.length * 3);
  points.forEach((point, i) => {
    centres.set(point.position, i * 3);
    tones.set(hexToRgb(TONE_COLOUR[toneOf(point.health)]), i * 3);
  });

  const xs = shells.flatMap((shell) => [shell.centre[0] - shell.radius, shell.centre[0] + shell.radius]);
  const ys = shells.map((shell) => Math.abs(shell.centre[1]) + shell.radius);
  const zs = shells.map((shell) => Math.abs(shell.centre[2]) + shell.radius);
  const span = xs.length ? { min: Math.min(...xs), max: Math.max(...xs) } : { min: -1, max: 1 };
  return { positions, kinds, centres, tones, shells, span, reach: { y: Math.max(1, ...ys), z: Math.max(1, ...zs) } };
}
