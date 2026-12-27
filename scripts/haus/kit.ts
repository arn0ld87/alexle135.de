/**
 * Building kit for the baked parts of the 3D house. Runs only while baking, never on the website.
 * Every part is stored as plain world-space triangles with texture coordinates in metres.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Obstacle } from '../../src/haus/house-file';
import { surface, type SurfaceName } from '../../src/haus/materials';

export type Vec3 = [number, number, number];

export interface Part {
  surface: SurfaceName;
  tag?: string;
  /** Parts with the same chart name lie in one plane and share one piece of the lightmap. */
  chart?: string;
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
}

/** One-sided rectangular light. `u` and `v` span it, light leaves along u x v. */
export interface AreaLight {
  centre: THREE.Vector3;
  u: THREE.Vector3;
  v: THREE.Vector3;
  color: THREE.Color;
  /** Exponent of the cosine: 0 = soft panel, higher = spotlight. */
  focus: number;
}

interface PartOptions {
  tag?: string;
  chart?: string;
  /** Keep the texture coordinates of the geometry (text, pictures, screens). */
  keepUv?: boolean;
  /** Let the texture run across instead of along the longest side. */
  across?: boolean;
}

interface PlaceOptions extends PartOptions {
  /** Turn around the vertical axis in degrees. */
  turn?: number;
  /** Full rotation in degrees, applied before `turn`. */
  tilt?: Vec3;
}

const RAD = Math.PI / 180;

export class Kit {
  readonly parts: Part[] = [];
  readonly lights: AreaLight[] = [];
  readonly obstacles: Obstacle[] = [];
  private readonly stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private count = 0;

  private get frame(): THREE.Matrix4 {
    return this.stack[this.stack.length - 1];
  }

  /** Build something in its own frame: moved to `at`, then turned by `turn` degrees. */
  at(at: Vec3, turn: number, build: () => void): void {
    const local = new THREE.Matrix4().makeRotationY(turn * RAD).setPosition(...at);
    this.stack.push(this.frame.clone().multiply(local));
    build();
    this.stack.pop();
  }

  /** Like `at`, but tipped by three angles in degrees. */
  tipped(at: Vec3, tilt: Vec3, build: () => void): void {
    this.stack.push(this.frame.clone().multiply(this.place(at, { tilt })));
    build();
    this.stack.pop();
  }

  /** Any finished geometry, see shapes.ts. */
  mesh(
    name: SurfaceName,
    geometry: THREE.BufferGeometry,
    at: Vec3 = [0, 0, 0],
    options: PlaceOptions = {}
  ) {
    this.add(name, geometry, this.place(at, options), options);
  }

  /** Key cap: a small box that tapers towards the top, without an underside. */
  cap(
    name: SurfaceName,
    [w, h, d]: Vec3,
    at: Vec3,
    options: PlaceOptions & { taper?: number } = {}
  ) {
    const t = options.taper ?? 0.76;
    const ring = (y: number, k: number): Vec3[] => [
      [(-w / 2) * k, y, (d / 2) * k],
      [(w / 2) * k, y, (d / 2) * k],
      [(w / 2) * k, y, (-d / 2) * k],
      [(-w / 2) * k, y, (-d / 2) * k],
    ];
    const [low, high] = [ring(0, 1), ring(h, t)];
    const triangles: Vec3[] = [high[0], high[1], high[2], high[0], high[2], high[3]];
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      triangles.push(low[i], low[n], high[n], low[i], high[n], high[i]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(), 3));
    this.add(name, geometry, this.place(at, options), options);
  }

  /** Slightly domed picture tube, `at` is the middle of its front. */
  screenTube(name: SurfaceName, [w, h]: [number, number], bulge: number, at: Vec3) {
    const geometry = new THREE.PlaneGeometry(w, h, 14, 12);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y] = [p.getX(i) / (w / 2), p.getY(i) / (h / 2)];
      p.setZ(i, (-bulge * (x * x + y * y)) / 2);
    }
    geometry.computeVertexNormals();
    this.add(name, geometry, this.place(at, {}), { keepUv: true });
  }

  add(
    name: SurfaceName,
    source: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    options: PartOptions = {}
  ): void {
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const seed = ++this.count;
    const tile = surface(name).tile ?? 1;
    const uv = options.keepUv
      ? Float32Array.from(geometry.attributes.uv.array)
      : metricUv(geometry, tile, seed, options.across ?? false);
    geometry.applyMatrix4(this.frame.clone().multiply(matrix));
    this.parts.push({
      surface: name,
      tag: options.tag,
      chart: options.chart,
      ...withoutSlivers(geometry.attributes.position.array, geometry.attributes.normal.array, uv),
    });
  }

  private place(at: Vec3, { turn = 0, tilt = [0, 0, 0] }: PlaceOptions): THREE.Matrix4 {
    const spin = new THREE.Matrix4().makeRotationY(turn * RAD);
    const lean = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(tilt[0] * RAD, tilt[1] * RAD, tilt[2] * RAD)
    );
    return new THREE.Matrix4()
      .makeTranslation(...at)
      .multiply(spin)
      .multiply(lean);
  }

  /** Box standing on `at` (centre of the underside). `bevel` rounds the edges. */
  box(name: SurfaceName, size: Vec3, at: Vec3, options: PlaceOptions & { bevel?: number } = {}) {
    const [w, h, d] = size;
    const bevel = Math.min(options.bevel ?? 0, w / 2.01, h / 2.01, d / 2.01);
    const geometry =
      bevel > 0
        ? new RoundedBoxGeometry(w, h, d, bevel > 0.0025 ? 2 : 1, bevel)
        : new THREE.BoxGeometry(w, h, d);
    geometry.translate(0, h / 2, 0);
    this.add(name, geometry, this.place(at, options), options);
  }

  /** Upright cylinder or cone standing on `at`. */
  cylinder(
    name: SurfaceName,
    [bottom, top, height]: Vec3,
    at: Vec3,
    options: PlaceOptions & { segments?: number; open?: boolean } = {}
  ) {
    const geometry = new THREE.CylinderGeometry(
      top,
      bottom,
      height,
      options.segments ?? 24,
      1,
      options.open ?? false
    );
    geometry.translate(0, height / 2, 0);
    this.add(name, geometry, this.place(at, options), options);
  }

  /** Turned shape: pairs of radius and height from bottom to top. */
  lathe(
    name: SurfaceName,
    profile: [number, number][],
    at: Vec3,
    options: PlaceOptions & { segments?: number } = {}
  ) {
    const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
    this.add(
      name,
      new THREE.LatheGeometry(points, options.segments ?? 28),
      this.place(at, options),
      options
    );
  }

  /** Tube through points, for handles and cables. */
  tube(
    name: SurfaceName,
    points: Vec3[],
    radius: number,
    options: PlaceOptions & { closed?: boolean; steps?: number } = {}
  ) {
    const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
      options.closed ?? false
    );
    this.add(
      name,
      new THREE.TubeGeometry(
        curve,
        options.steps ?? points.length * 6,
        radius,
        8,
        options.closed ?? false
      ),
      this.place([0, 0, 0], options),
      options
    );
  }

  /** Flat outline (x, y) pulled out along z by `depth`; the underside of the outline is y = 0. */
  extrude(
    name: SurfaceName,
    outline: [number, number][],
    depth: number,
    at: Vec3,
    options: PlaceOptions & { bevel?: number; holes?: [number, number][][] } = {}
  ) {
    const path = (points: [number, number][]) => points.map(([x, y]) => new THREE.Vector2(x, y));
    const shape = new THREE.Shape(path(outline));
    for (const hole of options.holes ?? []) shape.holes.push(new THREE.Path(path(hole)));
    const bevel = options.bevel ?? 0;
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelOffset: -bevel,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geometry.translate(0, 0, -depth / 2 + bevel);
    this.add(name, geometry, this.place(at, options), options);
  }

  /** Picture-like rectangle facing south, `at` is its centre. */
  panel(name: SurfaceName, [w, h]: [number, number], at: Vec3, options: PlaceOptions = {}) {
    this.add(name, new THREE.PlaneGeometry(w, h), this.place(at, options), {
      keepUv: true,
      ...options,
    });
  }

  /** Flat rectangle from corner `p` spanned by `u` and `v`; visible from the side u x v. */
  quad(name: SurfaceName, p: Vec3, u: Vec3, v: Vec3, options: PartOptions = {}) {
    const a = new THREE.Vector3(...p);
    const b = a.clone().add(new THREE.Vector3(...u));
    const d = a.clone().add(new THREE.Vector3(...v));
    const c = b.clone().add(new THREE.Vector3(...v));
    const n = new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).normalize();
    const geometry = new THREE.BufferGeometry();
    const corners = [a, b, c, a, c, d];
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        corners.flatMap((q) => q.toArray()),
        3
      )
    );
    geometry.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        corners.flatMap(() => n.toArray()),
        3
      )
    );
    geometry.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)
    );
    if (options.keepUv) {
      this.add(name, geometry, new THREE.Matrix4(), options);
      return;
    }
    // World coordinates, so neighbouring pieces of a wall continue the same texture.
    const tile = surface(name).tile ?? 1;
    const uv = geometry.attributes.uv;
    corners.forEach((q, i) => {
      const [s, t] =
        Math.abs(n.y) > 0.5 ? [q.x, q.z] : Math.abs(n.x) > 0.5 ? [q.z, q.y] : [q.x, q.y];
      uv.setXY(i, (options.across ? t : s) / tile, (options.across ? s : t) / tile);
    });
    this.add(name, geometry, new THREE.Matrix4(), { ...options, keepUv: true });
  }

  /** Area light; `strength` is its radiance. The glowing surface itself is a separate part. */
  light(color: string, strength: number, centre: Vec3, u: Vec3, v: Vec3, focus = 0) {
    const m = this.frame;
    this.lights.push({
      centre: new THREE.Vector3(...centre).applyMatrix4(m),
      u: new THREE.Vector3(...u).transformDirection(m).multiplyScalar(Math.hypot(...u)),
      v: new THREE.Vector3(...v).transformDirection(m).multiplyScalar(Math.hypot(...v)),
      color: new THREE.Color(color).multiplyScalar(strength),
      focus,
    });
  }

  /** Keep visitors out of a rectangle on the floor (world coordinates). */
  block(x: [number, number], z: [number, number]) {
    this.obstacles.push({ x, z });
  }
}

/**
 * Turned and extruded shapes contain triangles without an area where points coincide. They have no
 * normal, and a single one of them would spread "not a number" through the light of a whole room.
 */
function withoutSlivers(position: ArrayLike<number>, normal: ArrayLike<number>, uv: Float32Array) {
  const out = { position: [] as number[], normal: [] as number[], uv: [] as number[] };
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.length; i += 9) {
    a.fromArray(position, i);
    b.fromArray(position, i + 3).sub(a);
    c.fromArray(position, i + 6).sub(a);
    const face = b.cross(c);
    if (!(face.length() > 1e-12)) continue;
    face.normalize();
    for (let k = 0; k < 3; k++) {
      const at = i + k * 3;
      const n = [normal[at], normal[at + 1], normal[at + 2]];
      const usable = Math.hypot(...n) > 0.5;
      out.position.push(position[at], position[at + 1], position[at + 2]);
      out.normal.push(...(usable ? n : face.toArray()));
      out.uv.push(uv[(at / 3) * 2], uv[(at / 3) * 2 + 1]);
    }
  }
  return {
    position: Float32Array.from(out.position),
    normal: Float32Array.from(out.normal),
    uv: Float32Array.from(out.uv),
  };
}

/** Puts parts into another kit at a smaller scale, for models of large things. */
export class KitScale extends Kit {
  private readonly target: Kit;
  private readonly matrix: THREE.Matrix4;

  constructor(target: Kit, scale: number, at: Vec3) {
    super();
    this.target = target;
    this.matrix = new THREE.Matrix4().makeScale(scale, scale, scale).setPosition(...at);
  }

  override add(
    name: SurfaceName,
    source: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    options: PartOptions = {}
  ): void {
    const small = source.clone().applyMatrix4(this.matrix.clone().multiply(matrix));
    this.target.add(name, small, new THREE.Matrix4(), options);
  }
}

/** Texture coordinates in metres, projected along the main axis of every triangle. */
function metricUv(
  geometry: THREE.BufferGeometry,
  tile: number,
  seed: number,
  across: boolean
): Float32Array {
  const p = geometry.attributes.position;
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new THREE.Vector3()).toArray();
  const out = new Float32Array(p.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const shiftU = (seed * 0.6180339) % 1;
  const shiftV = (seed * 0.7548777) % 1;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const n = b.sub(a).cross(c.sub(a)).toArray().map(Math.abs);
    const axis = n.indexOf(Math.max(...n));
    let [s, t] = [0, 1, 2].filter((k) => k !== axis);
    if (size[t] > size[s] !== across) [s, t] = [t, s];
    for (let k = i; k < i + 3; k++) {
      out[k * 2] = p.getComponent(k, s) / tile + shiftU;
      out[k * 2 + 1] = p.getComponent(k, t) / tile + shiftV;
    }
  }
  return out;
}
