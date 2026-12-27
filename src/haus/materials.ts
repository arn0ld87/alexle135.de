/**
 * Surfaces of the house. Colours are the colour one sees: every texture is normalised to a mean of
 * 0.72 (sRGB), the engine and the bake divide that out again.
 * Texture sources: Poly Haven, CC0 (granular_concrete, oak_veneer_01, herringbone_parquet).
 */

export type TextureName = 'concrete' | 'veneer' | 'herringbone';

export interface Surface {
  color: string;
  rough: number;
  metal?: number;
  texture?: TextureName;
  /** Metres covered by one tile of the texture. */
  tile?: number;
  /** Strength of the normal map. */
  relief?: number;
  /** Shines by itself; radiance factor on the colour. */
  glow?: number;
  /** Filled at runtime: painted text, the logo video or the picture of a project. */
  content?: 'label' | 'screen' | 'picture';
}

const define = <T extends Record<string, Surface>>(surfaces: T) => surfaces;

export const SURFACES = define({
  // shell
  concrete: { color: '#85888a', rough: 0.9, texture: 'concrete', tile: 2.2, relief: 0.7 },
  concreteDark: { color: '#4b4e51', rough: 0.9, texture: 'concrete', tile: 2.6, relief: 0.7 },
  screed: { color: '#5d6063', rough: 0.42, texture: 'concrete', tile: 3.1, relief: 0.18 },
  plaster: { color: '#9a9c9d', rough: 0.95 },
  ceiling: { color: '#3a3d40', rough: 0.95 },
  parquet: { color: '#6a5140', rough: 0.62, texture: 'herringbone', tile: 1.9, relief: 0.5 },
  oak: { color: '#9a7350', rough: 0.55, texture: 'veneer', tile: 1.3, relief: 0.5 },
  oakDark: { color: '#4a382b', rough: 0.6, texture: 'veneer', tile: 1.3, relief: 0.5 },
  steel: { color: '#1c1f22', rough: 0.45, metal: 0.6 },
  steelLight: { color: '#9ba1a6', rough: 0.36, metal: 0.55 },
  glass: { color: '#0b1016', rough: 0.06 },
  sky: { color: '#20324c', rough: 1, glow: 1 },
  night: { color: '#030507', rough: 1, glow: 0.4 },
  lamp: { color: '#ffe6c8', rough: 1, glow: 5 },
  lampCool: { color: '#dcecff', rough: 1, glow: 4 },
  accent: { color: '#b9dcee', rough: 1, glow: 1.5 },
  // furniture and objects
  black: { color: '#121416', rough: 0.55 },
  rubber: { color: '#1b1d1f', rough: 0.85 },
  grey: { color: '#5b6064', rough: 0.6 },
  greyLight: { color: '#a9b0b6', rough: 0.6 },
  white: { color: '#dcdfe0', rough: 0.6 },
  paper: { color: '#d8d5cb', rough: 0.9 },
  card: { color: '#a5845c', rough: 0.9 },
  putty: { color: '#b3ab98', rough: 0.65 },
  linen: { color: '#77706a', rough: 0.95 },
  zinc: { color: '#929a9f', rough: 0.4, metal: 0.68 },
  brass: { color: '#a98a52', rough: 0.35, metal: 0.9 },
  pcb: { color: '#1b3a30', rough: 0.5 },
  gold: { color: '#c2a35a', rough: 0.35, metal: 0.9 },
  petrol: { color: '#28444f', rough: 0.6 },
  slate: { color: '#39454e', rough: 0.6 },
  rust: { color: '#6d4434', rough: 0.7 },
  fabric: { color: '#5e666c', rough: 0.95 },
  tile: { color: '#6c7175', rough: 0.45 },
  orange: { color: '#a8552f', rough: 0.55 },
  /** Lamp shade with the light on behind it. */
  shade: { color: '#e2b98a', rough: 1, glow: 0.62 },
  leaf: { color: '#3f5a3c', rough: 0.7 },
  // filled at runtime
  label: { color: '#ffffff', rough: 0.7, content: 'label' },
  screen: { color: '#ffffff', rough: 0.12, content: 'screen' },
  picture: { color: '#ffffff', rough: 0.35, content: 'picture' },
});

export type SurfaceName = keyof typeof SURFACES;

export const surface = (name: SurfaceName): Surface => SURFACES[name];

/** Mean of every normalised texture in linear light. */
export const TEXTURE_MEAN = 0.72 ** 2.2;
