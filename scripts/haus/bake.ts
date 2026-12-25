/**
 * Bakes the light of the house in the browser: every texel of a room gathers direct light from the
 * lamps and light bounced off the other surfaces by casting rays on the GPU. The website only shows
 * the result. Started by scripts/haus/bake.mjs.
 */
import * as THREE from 'three';
import {
  BVHShaderGLSL,
  FloatVertexAttributeTexture,
  MeshBVH,
  MeshBVHUniformStruct,
  SAH,
} from 'three-mesh-bvh';
import type { AmbientCube, HouseHeader } from '../../src/haus/house-file';
import { surface } from '../../src/haus/materials';
import { COMPARTMENTS, SHELF } from '../../src/haus/shelf';
import { SLOTS } from '../../src/haus/slots';
import { buildBibliothek } from './bibliothek';
import { buildEingang } from './eingang';
import { buildFlur } from './flur';
import { Kit, type AreaLight, type Part, type Vec3 } from './kit';
import { OBJECTS } from './objekte';
import { layoutLightmap, packHouse, type Atlas } from './pack';
import { buildServerraum } from './serverraum';
import { buildWerkstatt } from './werkstatt';
import { buildWohnzimmer } from './wohnzimmer';

export interface BakeOptions {
  size: number;
  /** Rays per texel for direct light and for every round of bounced light. */
  direct: number;
  bounce: number;
  final: number;
  /** Rooms to bake, together with the hall; all of them when empty. */
  rooms: string[];
  objects: boolean;
}

export interface BakeResult {
  geometry: Record<string, string>;
  light: Record<string, string>;
  log: string[];
}

const ROOM_BUILDERS = {
  flur: buildFlur,
  werkstatt: buildWerkstatt,
  serverraum: buildServerraum,
  bibliothek: buildBibliothek,
  wohnzimmer: buildWohnzimmer,
  briefkasten: buildEingang,
} as const;
/** Places where things stand that are only known at runtime; their light is measured per direction. */
const PROBES: Partial<Record<keyof typeof ROOM_BUILDERS, { id: string; at: Vec3 }[]>> = {
  werkstatt: SLOTS.map(({ id, x, y, z }) => ({ id, at: [x, y + 0.2, z] })),
  bibliothek: COMPARTMENTS.map(({ id, y, z, width }) => ({
    id,
    at: [SHELF.x - 0.03, y + 0.17, z + width / 2],
  })),
};
/** Brings the lamps to the level the tone mapping of the website expects. */
const GAIN = 5;
const AXES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;

export async function bakeHouse(options: BakeOptions): Promise<BakeResult> {
  const log: string[] = [];
  const started = performance.now();
  const say = (text: string) => {
    log.push(`${((performance.now() - started) / 1000).toFixed(1)}s ${text}`);
    document.title = text;
  };
  const { size } = options;
  const wanted = ([id]: [string, unknown]) =>
    !options.rooms.length || id === 'flur' || options.rooms.includes(id);
  const rooms = Object.entries(ROOM_BUILDERS)
    .filter(wanted)
    .map(([id, build], index) => {
      const kit = new Kit();
      build(kit);
      const atlas = layoutLightmap(kit.parts, size, 1);
      say(
        `${id}: ${kit.parts.length} parts, ${kit.parts.reduce((n, p) => n + p.position.length / 9, 0)} triangles, ${atlas.density.toFixed(0)} texels per metre`
      );
      return { id, kit, atlas, index, probes: PROBES[id as keyof typeof PROBES] ?? [] };
    });
  const tracer = new Tracer(rooms, size);
  const irradiance = await tracer.run(options, say);
  const geometry: Record<string, string> = {};
  const light: Record<string, string> = {};
  for (const { id, kit, atlas, index } of rooms) {
    const { image, scale } = encodeLight(irradiance, index * size, size, rooms.length * size);
    light[id] = image;
    const ambient = tracer.ambient(irradiance, index);
    const header: Omit<HouseHeader, 'groups'> = {
      kind: 'room',
      lightScale: scale,
      obstacles: kit.obstacles,
      ambient,
      sizes: {},
    };
    geometry[id] = toBase64(
      packHouse(
        kit.parts,
        atlas.coords.map((c) => c.map((v) => v / size)),
        header
      )
    );
  }
  if (options.objects) geometry.objekte = toBase64(packObjects(say));
  say('done');
  return { geometry, light, log };
}

interface RoomBake {
  id: string;
  kit: Kit;
  atlas: Atlas;
  index: number;
  probes: { id: string; at: Vec3 }[];
}

class Tracer {
  private readonly renderer = new THREE.WebGLRenderer({ antialias: false });
  private readonly width: number;
  private readonly height: number;
  private readonly rooms: RoomBake[];
  private readonly lights: AreaLight[];
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(rooms: RoomBake[], size: number) {
    this.rooms = rooms;
    this.width = size * rooms.length;
    this.height = size;
    this.lights = rooms.flatMap((room) => room.kit.lights);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.autoClear = false;
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  async run(options: BakeOptions, say: (text: string) => void): Promise<Float32Array> {
    const { width, height, renderer } = this;
    const all = this.rooms.flatMap((room) =>
      room.kit.parts.map((part, i) => ({
        part,
        coords: room.atlas.coords[i],
        shift: room.index * height,
      }))
    );
    // lettering floats in front of its wall and must not throw a shadow on it
    const solid = ({ part }: { part: Part }) => part.surface !== 'label';
    all.sort((a, b) => Number(solid(b)) - Number(solid(a)));
    const blocking = all.filter(solid).reduce((n, { part }) => n + part.position.length, 0);
    const total = all.reduce((n, { part }) => n + part.position.length / 3, 0);
    const position = new Float32Array(total * 3);
    const normal = new Float32Array(total * 3);
    const coord = new Float32Array(total * 2);
    const albedo = new Float32Array(total * 4);
    let at = 0;
    for (const { part, coords, shift } of all) {
      const count = part.position.length / 3;
      position.set(part.position, at * 3);
      normal.set(part.normal, at * 3);
      const s = surface(part.surface);
      const c =
        s.glow || s.content === 'screen' ? new THREE.Color(0, 0, 0) : new THREE.Color(s.color);
      const k = s.content === 'label' ? 0.03 : 0.9 * (1 - 0.6 * (s.metal ?? 0));
      for (let i = 0; i < count; i++) {
        coord[(at + i) * 2] = coords[i * 2] + shift;
        coord[(at + i) * 2 + 1] = coords[i * 2 + 1];
        albedo.set([c.r * k, c.g * k, c.b * k, 1], (at + i) * 4);
      }
      at += count;
    }
    const surfels = this.surfels(position, normal, coord);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position.subarray(0, blocking), 3));
    const bvh = new MeshBVH(geometry, { strategy: SAH });
    const struct = new MeshBVHUniformStruct();
    struct.updateFrom(bvh);
    const coordTexture = new FloatVertexAttributeTexture();
    coordTexture.updateFrom(new THREE.BufferAttribute(coord, 2));
    const albedoTexture = new FloatVertexAttributeTexture();
    albedoTexture.updateFrom(new THREE.BufferAttribute(albedo, 4));
    say(`${total / 3} triangles in the tree, ${this.lights.length} lights`);

    const target = () =>
      new THREE.WebGLRenderTarget(width, height, {
        count: 2,
        type: THREE.FloatType,
        format: THREE.RGBAFormat,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: false,
      });
    let read = target();
    let write = target();
    const known = new THREE.DataTexture(
      new Float32Array(width * height * 4),
      width,
      height,
      THREE.RGBAFormat,
      THREE.FloatType
    );
    known.needsUpdate = true;
    const material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        bvh: { value: struct },
        coordTexture: { value: coordTexture },
        albedoTexture: { value: albedoTexture },
        lightRoom: {
          value: this.rooms.flatMap(({ kit, index }) => kit.lights.map(() => index)),
        },
        surfelPosition: { value: surfels.position },
        surfelNormal: { value: surfels.normal },
        known: { value: known },
        sumDirect: { value: null },
        sumBounce: { value: null },
        frame: { value: 0 },
        withDirect: { value: true },
        withBounce: { value: true },
        lightCentre: { value: this.lights.map((l) => l.centre) },
        lightU: { value: this.lights.map((l) => l.u) },
        lightV: { value: this.lights.map((l) => l.v) },
        lightColor: {
          value: this.lights.map(
            (l) => new THREE.Vector4(l.color.r * GAIN, l.color.g * GAIN, l.color.b * GAIN, l.focus)
          ),
        },
      },
      vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: gatherShader(this.lights.length, height),
    });
    this.quad.material = material;
    const pass = async (frame: number, direct: boolean, bounce: boolean) => {
      const u = material.uniforms;
      u.sumDirect.value = read.textures[0];
      u.sumBounce.value = read.textures[1];
      u.frame.value = frame;
      u.withDirect.value = direct;
      u.withBounce.value = bounce;
      const tiles = this.rooms.length * 2;
      write.scissorTest = true;
      for (let i = 0; i < tiles; i++) {
        write.scissor.set((i * width) / tiles, 0, width / tiles, height);
        renderer.setRenderTarget(write);
        renderer.render(this.scene, this.camera);
      }
      renderer.setRenderTarget(null);
      [read, write] = [write, read];
      if (frame % 8 === 7) {
        // wait for the graphics card, so that no single task runs too long
        const pixel = new Float32Array(4);
        renderer.readRenderTargetPixels(read, 0, 0, 1, 1, pixel);
        await new Promise((resolve) => setTimeout(resolve));
      }
    };
    const direct = new Float32Array(width * height * 4);
    const bounced = new Float32Array(width * height * 4);
    const collect = (): Float32Array => {
      renderer.readRenderTargetPixels(read, 0, 0, width, height, direct, undefined, 0);
      renderer.readRenderTargetPixels(read, 0, 0, width, height, bounced, undefined, 1);
      const out = new Float32Array(width * height * 4);
      const valid = surfels.valid;
      for (let i = 0; i < width * height; i++) {
        if (!valid[i]) continue;
        const nd = direct[i * 4 + 3];
        const nb = bounced[i * 4 + 3];
        const rays = this.bounceRays;
        // more than half of the rays end on back faces: the texel sits inside something
        if (rays > 0 && nb < rays * 0.45) continue;
        for (let c = 0; c < 3; c++)
          out[i * 4 + c] =
            direct[i * 4 + c] / Math.max(1, nd) + bounced[i * 4 + c] / Math.max(1, nb);
        out[i * 4 + 3] = 1;
      }
      return out;
    };
    const clearBounce = () => {
      // the direct sum stays, the bounced one starts over with better knowledge
      renderer.setRenderTarget(null);
      material.uniforms.frame.value = 0;
      this.bounceRays = 0;
    };
    let frame = 0;
    for (; frame < options.direct; frame++) await pass(frame, true, false);
    say('direct light');
    const learn = () => {
      const now = collect();
      grow(now, width, height, 3);
      (known.image.data as Float32Array).set(now);
      known.needsUpdate = true;
    };
    learn();
    const rounds = [options.bounce, options.bounce, options.bounce, options.final];
    for (const [i, rays] of rounds.entries()) {
      clearBounce();
      this.resetBounce(read, write, material);
      [read, write] = [write, read];
      for (let k = 0; k < rays; k++, frame++) await pass(frame, false, true);
      this.bounceRays = rays;
      say(`bounce ${i + 1}, ${rays} rays`);
      if (i < rounds.length - 1) learn();
    }
    const result = collect();
    smooth(
      result,
      surfels.position.image.data as Float32Array,
      surfels.normal.image.data as Float32Array,
      width,
      height
    );
    grow(result, width, height, 6);
    return result;
  }

  private bounceRays = 0;

  /** Copy the direct sum, drop the bounced one. */
  private resetBounce(
    from: THREE.WebGLRenderTarget,
    to: THREE.WebGLRenderTarget,
    back: THREE.Material
  ) {
    const copy = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      uniforms: { t: { value: from.textures[0] } },
      vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader:
        'precision highp float; uniform sampler2D t; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main() { a = texelFetch( t, ivec2( gl_FragCoord.xy ), 0 ); b = vec4( 0.0 ); }',
    });
    this.quad.material = copy;
    to.scissorTest = false;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.quad.material = back;
    copy.dispose();
  }

  /** Position and normal of every texel, found by drawing the unfolded house into the lightmap. */
  private surfels(position: Float32Array, normal: Float32Array, coord: Float32Array) {
    const { width, height, renderer } = this;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('coord', new THREE.BufferAttribute(coord, 2));
    const material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        size: { value: new THREE.Vector2(width, height) },
        shift: { value: new THREE.Vector2() },
      },
      vertexShader:
        'in vec2 coord; uniform vec2 size, shift; out vec3 p, n; void main() { p = position; n = normal; gl_Position = vec4( ( coord + shift ) / size * 2.0 - 1.0, 0.0, 1.0 ); }',
      fragmentShader:
        'precision highp float; in vec3 p, n; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main() { a = vec4( p, 1.0 ); b = vec4( normalize( n ), 1.0 ); }',
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    const target = new THREE.WebGLRenderTarget(width, height, {
      count: 2,
      type: THREE.FloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    // Outer texel centres lie on the border of a chart: nudge the drawing around so none is missed.
    const steps = [0.49, 0.25, 0.02];
    for (const s of steps)
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ]) {
        material.uniforms.shift.value.set(x * s, y * s);
        renderer.render(scene, this.camera);
      }
    material.uniforms.shift.value.set(0, 0);
    renderer.render(scene, this.camera);
    const p = new Float32Array(width * height * 4);
    const n = new Float32Array(width * height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, p, undefined, 0);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, n, undefined, 1);
    renderer.setRenderTarget(null);
    this.collapsed(coord, position, normal, p, n);
    for (const room of this.rooms)
      room.probes.forEach(({ at }, s) =>
        AXES.forEach((axis, a) => {
          const i = this.probeTexel(room.index, s, a) * 4;
          p.set([...at, 1], i);
          n.set([...axis, 1], i);
        })
      );
    const valid = new Uint8Array(width * height);
    for (let i = 0; i < valid.length; i++) valid[i] = p[i * 4 + 3] > 0 ? 1 : 0;
    const texture = (data: Float32Array) => {
      const t = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
      t.needsUpdate = true;
      return t;
    };
    return { position: texture(p), normal: texture(n), valid };
  }

  /** Charts thinner than a texel draw nothing; give their texel the middle of the triangle. */
  private collapsed(
    coord: Float32Array,
    position: Float32Array,
    normal: Float32Array,
    p: Float32Array,
    n: Float32Array
  ) {
    for (let v = 0; v < coord.length / 2; v += 3) {
      const area =
        (coord[v * 2 + 2] - coord[v * 2]) * (coord[v * 2 + 5] - coord[v * 2 + 1]) -
        (coord[v * 2 + 4] - coord[v * 2]) * (coord[v * 2 + 3] - coord[v * 2 + 1]);
      if (Math.abs(area) > 1e-6) continue;
      const steps = Math.ceil(
        Math.max(
          Math.abs(coord[v * 2 + 2] - coord[v * 2]) + Math.abs(coord[v * 2 + 3] - coord[v * 2 + 1]),
          Math.abs(coord[v * 2 + 4] - coord[v * 2]) + Math.abs(coord[v * 2 + 5] - coord[v * 2 + 1])
        )
      );
      for (let k = 0; k <= steps; k++) {
        const t = steps ? k / steps : 0;
        for (const other of [1, 2]) {
          const mix = (data: Float32Array, stride: number, c: number) =>
            data[v * stride + c] * (1 - t) + data[(v + other) * stride + c] * t;
          const i = (Math.floor(mix(coord, 2, 0)) + this.width * Math.floor(mix(coord, 2, 1))) * 4;
          if (p[i + 3] > 0) continue;
          const third = 3 - other;
          for (let c = 0; c < 3; c++) {
            p[i + c] = mix(position, 3, c) * 0.9 + position[(v + third) * 3 + c] * 0.1;
            n[i + c] = normal[v * 3 + c];
          }
          p[i + 3] = 1;
          n[i + 3] = 1;
        }
      }
    }
  }

  private probeTexel(room: number, slot: number, axis: number): number {
    return (this.height - 1) * this.width + room * this.height + slot * 6 + axis;
  }

  ambient(irradiance: Float32Array, index: number): Record<string, AmbientCube> {
    const room = this.rooms[index];
    return Object.fromEntries(
      room.probes.map(({ id }, s) => [
        id,
        AXES.map((_, a) => {
          const i = this.probeTexel(room.index, s, a) * 4;
          return [0, 1, 2].map((c) => Number(irradiance[i + c].toFixed(3))) as [
            number,
            number,
            number,
          ];
        }),
      ])
    );
  }
}

const gatherShader = (lights: number, size: number) => /* glsl */ `
precision highp float;
precision highp int;
precision highp isampler2D;
precision highp usampler2D;
${BVHShaderGLSL.common_functions}
${BVHShaderGLSL.bvh_struct_definitions}
${BVHShaderGLSL.bvh_ray_functions}
uniform BVH bvh;
uniform sampler2D coordTexture, albedoTexture, surfelPosition, surfelNormal, known, sumDirect, sumBounce;
uniform int frame;
uniform bool withDirect, withBounce;
uniform vec3 lightCentre[ ${lights} ], lightU[ ${lights} ], lightV[ ${lights} ];
uniform vec4 lightColor[ ${lights} ];
uniform int lightRoom[ ${lights} ];
layout(location = 0) out vec4 outDirect;
layout(location = 1) out vec4 outBounce;

uint hash( uint x ) { x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
float unit( uint x ) { return float( hash( x ) >> 8u ) / 16777216.0; }
// evenly spread samples over the frames, shifted differently in every texel
vec2 pair( uint seed ) {
  vec2 start = vec2( unit( seed ), unit( seed + 7919u ) );
  return fract( start + float( frame + 1 ) * vec2( 0.7548776662, 0.5698402910 ) );
}

void main() {
  ivec2 texel = ivec2( gl_FragCoord.xy );
  outDirect = texelFetch( sumDirect, texel, 0 );
  outBounce = texelFetch( sumBounce, texel, 0 );
  if ( frame == 0 ) { outDirect = vec4( 0.0 ); outBounce = vec4( 0.0 ); }
  vec4 p = texelFetch( surfelPosition, texel, 0 );
  if ( p.w < 0.5 ) return;
  vec3 n = normalize( texelFetch( surfelNormal, texel, 0 ).xyz );
  vec3 origin = p.xyz + n * 0.0015;
  uint seed = hash( uint( texel.x ) + 8192u * uint( texel.y ) );
  uvec4 face = uvec4( 0u ); vec3 faceNormal = vec3( 0.0 ), bary = vec3( 0.0 ); float side = 1.0, dist = 0.0;

  if ( withDirect ) {
    int room = texel.x / ${size};
    for ( int i = 0; i < ${lights}; i ++ ) {
      // rooms meet only in the hall, which is the first one
      if ( lightRoom[ i ] != room && lightRoom[ i ] != 0 && room != 0 ) continue;
      vec2 r = pair( seed + uint( i ) * 101u ) - 0.5;
      vec3 way = lightCentre[ i ] + lightU[ i ] * r.x + lightV[ i ] * r.y - origin;
      float d2 = max( dot( way, way ), 1e-4 );
      float d = sqrt( d2 );
      vec3 dir = way / d;
      vec3 facing = cross( lightU[ i ], lightV[ i ] );
      float area = length( facing );
      float here = dot( n, dir ), there = - dot( facing / area, dir );
      if ( here <= 0.0 || there <= 0.0 ) continue;
      float strength = here * there * area / ( d2 + 0.002 ) * pow( there, lightColor[ i ].w );
      // too little to be seen, so not worth a ray
      if ( strength * max( lightColor[ i ].r, max( lightColor[ i ].g, lightColor[ i ].b ) ) < 0.002 ) continue;
      if ( bvhIntersectFirstHit( bvh, origin, dir, face, faceNormal, bary, side, dist ) && dist < d - 0.004 ) continue;
      outDirect.rgb += lightColor[ i ].rgb * strength;
    }
    outDirect.a += 1.0;
  }

  if ( withBounce ) {
    vec2 r = pair( seed + 50021u );
    float a = 6.2831853 * r.x, s = sqrt( r.y );
    vec3 t = normalize( abs( n.y ) < 0.9 ? cross( n, vec3( 0.0, 1.0, 0.0 ) ) : cross( n, vec3( 1.0, 0.0, 0.0 ) ) );
    vec3 dir = normalize( t * cos( a ) * s + cross( n, t ) * sin( a ) * s + n * sqrt( max( 0.0, 1.0 - r.y ) ) );
    if ( bvhIntersectFirstHit( bvh, origin, dir, face, faceNormal, bary, side, dist ) ) {
      if ( side > 0.0 ) {
        vec2 uv = textureSampleBarycoord( coordTexture, bary, face.xyz ).xy;
        vec3 albedo = textureSampleBarycoord( albedoTexture, bary, face.xyz ).rgb;
        outBounce += vec4( albedo * texelFetch( known, ivec2( uv ), 0 ).rgb, 1.0 );
      }
    } else outBounce.a += 1.0;
  }
}
`;

/** Fill empty texels from their neighbours, so filtering at the border of a chart finds light. */
function grow(data: Float32Array, width: number, height: number, rounds: number) {
  for (let round = 0; round < rounds; round++) {
    const before = data.slice();
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const i = (x + y * width) * 4;
        if (before[i + 3] > 0) continue;
        let count = 0;
        const sum = [0, 0, 0];
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const [u, v] = [x + dx, y + dy];
            if (u < 0 || v < 0 || u >= width || v >= height) continue;
            const k = (u + v * width) * 4;
            if (before[k + 3] <= 0) continue;
            for (let c = 0; c < 3; c++) sum[c] += before[k + c];
            count++;
          }
        if (!count) continue;
        for (let c = 0; c < 3; c++) data[i + c] = sum[c] / count;
        data[i + 3] = 1;
      }
  }
}

/** Soften leftover noise, but only between texels that lie next to each other in the room. */
function smooth(
  data: Float32Array,
  position: Float32Array,
  normal: Float32Array,
  width: number,
  height: number
) {
  const before = data.slice();
  for (let y = 0; y < height - 1; y++)
    for (let x = 0; x < width; x++) {
      const i = (x + y * width) * 4;
      if (before[i + 3] <= 0) continue;
      let weight = 0;
      const sum = [0, 0, 0];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const [u, v] = [x + dx, y + dy];
          if (u < 0 || v < 0 || u >= width || v >= height - 1) continue;
          const k = (u + v * width) * 4;
          if (before[k + 3] <= 0) continue;
          const far = Math.hypot(
            position[k] - position[i],
            position[k + 1] - position[i + 1],
            position[k + 2] - position[i + 2]
          );
          const same =
            normal[k] * normal[i] + normal[k + 1] * normal[i + 1] + normal[k + 2] * normal[i + 2];
          if (far > 0.09 || same < 0.9) continue;
          const w = dx === 0 && dy === 0 ? 2 : 1;
          for (let c = 0; c < 3; c++) sum[c] += before[k + c] * w;
          weight += w;
        }
      for (let c = 0; c < 3; c++) data[i + c] = sum[c] / weight;
    }
}

/** Square root encoding keeps the dark tones smooth in 8 bits; a little noise hides the steps. */
function encodeLight(data: Float32Array, left: number, size: number, width: number) {
  if (!data.every(Number.isFinite)) throw new Error('Light contains values that are not numbers');
  const values: number[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x += 3) {
      const i = (x + left + y * width) * 4;
      values.push(Math.max(data[i], data[i + 1], data[i + 2]));
    }
  values.sort((a, b) => a - b);
  const scale = Math.max(0.5, values[Math.floor(values.length * 0.9992)]);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const from = (x + left + y * width) * 4;
      const to = (x + (size - 1 - y) * size) * 4;
      for (let c = 0; c < 3; c++) {
        const v = Math.sqrt(Math.min(1, Math.max(0, data[from + c]) / scale)) * 255;
        image.data[to + c] = v + Math.random() - 0.5;
      }
      image.data[to + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  return { image: canvas.toDataURL('image/png'), scale };
}

/** Object models carry their own shading: how much of the surroundings every corner sees. */
function packObjects(say: (text: string) => void): Uint8Array {
  const parts: Part[] = [];
  const light: Float32Array[] = [];
  const sizes: Record<string, [number, number, number]> = {};
  for (const [name, build] of Object.entries(OBJECTS)) {
    const kit = new Kit();
    build(kit);
    const total = kit.parts.reduce((n, p) => n + p.position.length, 0);
    const merged = new Float32Array(total);
    let at = 0;
    for (const part of kit.parts) {
      merged.set(part.position, at);
      at += part.position.length;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(merged, 3));
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    sizes[name] = [
      Math.max(Math.abs(box.min.x), Math.abs(box.max.x)) * 2,
      box.max.y,
      Math.max(Math.abs(box.min.z), Math.abs(box.max.z)) * 2,
    ].map((v) => Number(v.toFixed(3))) as [number, number, number];
    const bvh = new MeshBVH(geometry);
    const known = new Map<string, number>();
    for (const part of kit.parts) {
      const seen = new Float32Array((part.position.length / 3) * 2);
      for (let i = 0; i < part.position.length / 3; i++) {
        const p = part.position.subarray(i * 3, i * 3 + 3);
        const n = part.normal.subarray(i * 3, i * 3 + 3);
        const key = [...p].map((v) => v.toFixed(4)).join() + [...n].map((v) => v.toFixed(2)).join();
        if (!known.has(key)) known.set(key, openness(bvh, p, n));
        seen[i * 2] = known.get(key)!;
      }
      parts.push({ ...part, tag: name });
      light.push(seen);
    }
  }
  say(`${Object.keys(OBJECTS).length} objects`);
  return packHouse(parts, light, {
    kind: 'objects',
    lightScale: 1,
    obstacles: [],
    ambient: {},
    sizes,
  });
}

const RAYS = 40;
function openness(bvh: MeshBVH, p: Float32Array, n: Float32Array): number {
  const normal = new THREE.Vector3(...n).normalize();
  const tangent = new THREE.Vector3(
    Math.abs(normal.y) < 0.9 ? 0 : 1,
    Math.abs(normal.y) < 0.9 ? 1 : 0,
    0
  )
    .cross(normal)
    .normalize();
  const other = normal.clone().cross(tangent);
  const ray = new THREE.Ray(new THREE.Vector3(...p).addScaledVector(normal, 0.0012));
  let open = 0;
  for (let i = 0; i < RAYS; i++) {
    const a = i * 2.3999632;
    const r = Math.sqrt((i + 0.5) / RAYS);
    ray.direction
      .copy(normal)
      .multiplyScalar(Math.sqrt(1 - r * r))
      .addScaledVector(tangent, Math.cos(a) * r)
      .addScaledVector(other, Math.sin(a) * r);
    const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
    const ground = ray.direction.y < -1e-3 ? -ray.origin.y / ray.direction.y : Infinity;
    const far = Math.min(hit?.distance ?? Infinity, Math.max(0, ground));
    // near blockers darken, distant ones hardly
    open += Math.min(1, far / 0.16) ** 0.7;
  }
  return Math.min(1, 0.06 + 0.94 * (open / RAYS));
}

function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768)
    text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}

declare global {
  interface Window {
    bakeHouse: typeof bakeHouse;
  }
}
window.bakeHouse = bakeHouse;
