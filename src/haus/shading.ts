/**
 * Materials of the 3D view. All light is baked: rooms read it from a lightmap, objects carry it per
 * corner. The surroundings add reflections only, corrected for the shape of the room.
 */
import {
  Box3,
  Color,
  type CubeTexture,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  ShaderChunk,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from 'three';
import { surface, TEXTURE_MEAN, type SurfaceName, type TextureName } from './materials';

/** Values shared by all materials of a room. */
export interface RoomLight {
  boxMin: { value: Vector3 };
  boxMax: { value: Vector3 };
  /** Where the reflections were taken. */
  eye: { value: Vector3 };
  /** Slot that is pointed at, -1 for none. */
  hot: { value: number };
}

export function roomLight(bounds: Box3): RoomLight {
  return {
    boxMin: { value: bounds.min.clone() },
    boxMax: { value: bounds.max.clone() },
    eye: { value: bounds.getCenter(new Vector3()).setY(1.45) },
    hot: { value: -1 },
  };
}

const swap = (source: string, from: string, to: string): string => {
  if (!source.includes(from)) throw new Error(`three.js shader changed, not found: ${from}`);
  return source.replace(from, to);
};

function patch(material: MeshStandardMaterial, light: RoomLight, lit: 'map' | 'corners'): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      boxMin: light.boxMin,
      boxMax: light.boxMax,
      boxEye: light.eye,
      hot: light.hot,
    });
    const corners = lit === 'corners';
    shader.vertexShader = swap(
      `varying vec3 vPlace;\n${corners ? 'attribute vec4 lit;\nvarying vec3 vLit;\nvarying float vSlot;\n' : ''}${shader.vertexShader}`,
      '#include <project_vertex>',
      `#include <project_vertex>
      vPlace = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
      ${corners ? 'vLit = lit.rgb; vSlot = lit.a;' : ''}`
    );
    const reflections = swap(
      ShaderChunk.envmap_physical_pars_fragment,
      'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );',
      `vec3 way = normalize( reflectVec );
      vec3 reach = max( ( boxMax - vPlace ) / way, ( boxMin - vPlace ) / way );
      reflectVec = vPlace + way * min( min( reach.x, reach.y ), reach.z ) - boxEye;
      vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );`
    );
    let maps = swap(
      ShaderChunk.lights_fragment_maps,
      'irradiance += getIBLIrradiance( geometryNormal );',
      ''
    );
    maps = corners
      ? swap(
          maps,
          '#if defined( RE_IndirectDiffuse )',
          `irradiance += vLit * ( abs( vSlot - hot ) < 0.5 ? 1.7 : 1.0 );
          #if defined( RE_IndirectDiffuse )`
        )
      : swap(
          maps,
          'lightMapTexel.rgb * lightMapIntensity',
          'lightMapTexel.rgb * lightMapTexel.rgb * lightMapIntensity'
        );
    // dark corners do not mirror the bright room
    maps = swap(
      maps,
      'radiance += iblRadiance;',
      'radiance += iblRadiance * clamp( dot( irradiance, vec3( 0.3, 0.6, 0.1 ) ) * 1.6, 0.12, 1.0 );'
    );
    let fragment = `uniform vec3 boxMin, boxMax, boxEye;\nuniform float hot;\nvarying vec3 vPlace;\n${corners ? 'varying vec3 vLit;\nvarying float vSlot;\n' : ''}${shader.fragmentShader}`;
    fragment = swap(fragment, '#include <envmap_physical_pars_fragment>', reflections);
    fragment = swap(fragment, '#include <lights_fragment_maps>', maps);
    if (material.normalMap) {
      // normal x and y in red and green, roughness in blue: one texture less to load
      const line = 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;';
      fragment = swap(
        fragment,
        '#include <normal_fragment_maps>',
        swap(
          ShaderChunk.normal_fragment_maps,
          line,
          `${line}\n\tmapN.z = sqrt( max( 0.0, 1.0 - dot( mapN.xy, mapN.xy ) ) );`
        )
      );
      fragment = swap(
        fragment,
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = clamp( roughness * ( 0.6 + 0.7 * texture2D( normalMap, vNormalMapUv ).b ), 0.05, 1.0 );'
      );
    }
    shader.fragmentShader = fragment;
  };
  material.customProgramCacheKey = () => `haus-${lit}`;
}

export class Surfaces {
  private readonly loader = new TextureLoader();
  private readonly images = new Map<string, Promise<Texture>>();
  private readonly anisotropy: number;
  readonly pending: Promise<unknown>[] = [];

  constructor(anisotropy: number) {
    this.anisotropy = Math.min(8, anisotropy);
  }

  load(url: string): Promise<Texture> {
    const known = this.images.get(url);
    if (known) return known;
    const loading = this.loader.loadAsync(url);
    this.images.set(url, loading);
    this.pending.push(loading);
    return loading;
  }

  /** Load without holding up the room. */
  loadLate(url: string): Promise<Texture> {
    return this.loader.loadAsync(url);
  }

  private texture(name: TextureName, kind: 'c' | 'n'): Promise<Texture> {
    return this.load(`/haus/tex/${name}-${kind}.webp`).then((texture) => {
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = this.anisotropy;
      if (kind === 'c') texture.colorSpace = SRGBColorSpace;
      return texture;
    });
  }

  /** Material for a surface; textures follow as soon as they are loaded. */
  create(
    name: SurfaceName,
    light: RoomLight,
    lit: 'map' | 'corners'
  ): MeshBasicMaterial | MeshStandardMaterial {
    const s = surface(name);
    const color = new Color(s.color);
    if (s.glow !== undefined)
      return new MeshBasicMaterial({ color: color.multiplyScalar(s.glow), name });
    const material = new MeshStandardMaterial({
      name,
      color,
      roughness: s.rough,
      metalness: s.metal ?? 0,
      dithering: true,
    });
    if (s.texture) {
      const scale = 0.9 / TEXTURE_MEAN;
      this.pending.push(
        Promise.all([this.texture(s.texture, 'c'), this.texture(s.texture, 'n')]).then(
          ([map, relief]) => {
            material.map = map;
            material.normalMap = relief;
            material.normalScale = new Vector2(s.relief ?? 1, s.relief ?? 1);
            material.color.copy(color).multiplyScalar(scale);
            material.needsUpdate = true;
          }
        )
      );
    } else material.color.multiplyScalar(0.9);
    patch(material, light, lit);
    return material;
  }

  text(
    texture: Texture,
    light: RoomLight,
    lit: 'map' | 'corners',
    glow: number
  ): MeshStandardMaterial {
    const material = new MeshStandardMaterial({
      name: 'label',
      map: texture,
      transparent: true,
      depthWrite: false,
      roughness: 0.8,
      emissive: '#ffffff',
      emissiveMap: texture,
      emissiveIntensity: glow,
    });
    patch(material, light, lit);
    return material;
  }

  screen(texture: Texture, light: RoomLight): MeshStandardMaterial {
    const material = new MeshStandardMaterial({
      name: 'screen',
      color: '#050607',
      roughness: 0.16,
      emissive: '#ffffff',
      emissiveMap: texture,
      emissiveIntensity: 1.15,
    });
    patch(material, light, 'map');
    return material;
  }
}

export function reflect(
  materials: Iterable<{ envMap?: Texture | null; needsUpdate?: boolean }>,
  map: CubeTexture | Texture
) {
  for (const material of materials)
    if (material instanceof MeshStandardMaterial) {
      material.envMap = map;
      material.needsUpdate = true;
    }
}
